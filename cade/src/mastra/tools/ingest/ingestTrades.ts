import {
  makeForm8949BoxDecisionKey,
  makeTradeFactKey,
  type Form8949Box,
  type TradeFactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { recordDecision } from "../../db/aiDecisions";
import { recordFacts } from "../../db/taxFacts";
import type { IngestCtx } from "./ingestShared";
import {
  baseTradeId,
  matchSales,
  recordedSales,
  repeatedSalesNote,
  salesOnReturn,
  type Sale,
} from "./recordedSales";

export const TradeInputSchema = z.object({
  description: z.string().describe("Security or digital asset description, e.g. 'APPLE INC'"),
  cusip: z.string().optional(),
  symbol: z.string().optional().describe("Ticker or token symbol"),
  quantity: z
    .number()
    .optional()
    .describe(
      "Number of shares or units. Omit when box 1a prints none; the engine then asks for it.",
    ),
  dateAcquired: z
    .string()
    .optional()
    .describe("MM/DD/YY as printed, or 'VARIOUS' when the form prints VARIOUS. Omit when blank."),
  dateSold: z.string().describe("MM/DD/YY as printed"),
  proceeds: z.number(),
  costBasis: z
    .number()
    .optional()
    .describe(
      "The Basis column as printed, including supplemental basis on a noncovered sale. Omit only when the column is blank. Never pass 0 for a blank.",
    ),
  notStock: z
    .boolean()
    .optional()
    .describe(
      "True when the property sold is not stock or a fund share (a bond, an option, other property). Form 8949 then prints the description with no share count. Omit for stock.",
    ),
  adjustmentCode: z.string().optional().describe("Form 8949 column (f) code, if present"),
  adjustmentAmount: z.number().optional(),
  contingentPaymentDebt: z
    .boolean()
    .optional()
    .describe(
      "True when Form 1099-B box 2 (or 1099-DA box 6) Ordinary is checked for a taxable contingent payment debt instrument subject to the noncontingent bond method (code O moves to interest income or ordinary loss). Omit otherwise.",
    ),
  washSaleLossDisallowed: z.number().optional(),
  federalIncomeTaxWithheld: z.number().optional(),
  term: z
    .enum(["short_term", "long_term", "unknown"])
    .describe(
      "Holding period. Read this from the section header or term checkbox on the PDF: 'Long Term' / 'Short Term' / 'Unknown Term'. Don't compute it from dates — trust what the broker reported.",
    ),
  basisReported: z
    .boolean()
    .describe(
      "True for 'Covered Securities' (basis reported to IRS), false for 'Noncovered Securities'. Read from the section header.",
    ),
  corrects: z
    .string()
    .optional()
    .describe(
      "Only when this sale corrects a recorded one: the trade id of that sale, as an earlier call returned it. This sale then replaces it.",
    ),
});
export type TradeInput = z.infer<typeof TradeInputSchema>;

interface IngestTradesOptions {
  digitalAsset: boolean;
  /* The statement lists the call's sales besides recorded ones they look like (recordedSales.ts). */
  additionalLots?: boolean;
}

interface IngestedTrades {
  /* One for each sale of the call, in its order. */
  tradeIds: string[];
  factsWritten: number;
  decisionsWritten: number;
  /* What the call did not record again. */
  note?: string;
}

/*
 * Two lots of the same security sold the same day in the same quantity share a
 * base id; the second and later ones take a -2, -3 suffix so each lot keeps its
 * own fact. `used` holds the ids of every account on the return: the Form 8949
 * box decision has the trade id in its key, and no account.
 */
export const uniqueTradeId = (base: string, used: ReadonlySet<string>): string => {
  if (!used.has(base)) return base;
  let suffix = 2;
  while (used.has(`${base}-${suffix}`)) suffix += 1;
  return `${base}-${suffix}`;
};

/* Unknown term falls back to the short-term boxes (the conservative rate). */
const boxFor = (
  term: TradeInput["term"],
  basisReported: boolean,
  digitalAsset: boolean,
): Form8949Box => {
  const longTerm = term === "long_term";
  if (digitalAsset) {
    if (longTerm) return basisReported ? "partII.boxJ" : "partII.boxK";
    return basisReported ? "partI.boxG" : "partI.boxH";
  }
  if (longTerm) return basisReported ? "partII.boxD" : "partII.boxE";
  return basisReported ? "partI.boxA" : "partI.boxB";
};

const termLabel = (term: TradeInput["term"]): string =>
  term === "long_term" ? "long-term" : term === "short_term" ? "short-term" : "unknown-term";

/* The sale as the return keeps it, with its base id. */
function saleOf(input: TradeInput, digitalAsset: boolean): Sale {
  const trade: TradeFactValue = {
    tradeId: baseTradeId(input),
    description: input.description,
    cusip: input.cusip,
    symbol: input.symbol,
    quantity: input.quantity,
    dateAcquired: input.dateAcquired,
    dateSold: input.dateSold,
    proceeds: input.proceeds,
    costBasis: input.costBasis,
    adjustmentCode: input.adjustmentCode,
    adjustmentAmount: input.adjustmentAmount,
    ...(input.notStock === true && { noShareCount: true }),
    ...(input.contingentPaymentDebt === true && { contingentPaymentDebt: true }),
  };
  const box = boxFor(input.term, input.basisReported, digitalAsset);
  return { trade, box, corrects: input.corrects || undefined };
}

interface PlacedSale {
  input: TradeInput;
  factKey: string;
  trade: TradeFactValue;
  box: Form8949Box;
  /* The return already has it with the same figures: nothing to write. */
  repeated: boolean;
}

/* The box decision skips the grounding review: the broker classified the sale, not Cade. */
async function recordBoxDecision(
  ctx: IngestCtx,
  { input, factKey, trade, box }: PlacedSale,
  form: string,
): Promise<void> {
  await recordDecision(ctx.scope, {
    id: crypto.randomUUID(),
    userId: ctx.userId,
    filingId: ctx.filingId,
    taxYear: ctx.year,
    decisionKey: makeForm8949BoxDecisionKey(trade.tradeId),
    decision: box,
    rationale:
      `${form} reports a ${termLabel(input.term)} ` +
      `${input.basisReported ? "covered" : "noncovered"} sale → Form 8949 ${box}.`,
    supportingFactKeys: [factKey],
    confidence: "high",
    sourceNote: `Auto-classified during ${form} ingest (broker-reported section)`,
  });
}

async function recordScopeDecision(
  ctx: IngestCtx,
  decisionKey: string,
  rationale: string,
  supportingFactKeys: string[],
): Promise<void> {
  await recordDecision(ctx.scope, {
    id: crypto.randomUUID(),
    userId: ctx.userId,
    filingId: ctx.filingId,
    taxYear: ctx.year,
    decisionKey,
    decision: true,
    rationale,
    supportingFactKeys,
    confidence: "high",
    sourceNote: "Auto-recorded during 1099 ingest",
  });
}

/* Gives each sale of the call its fact: the recorded one it is or corrects, else a new one. */
async function placeSales(
  ctx: IngestCtx,
  slug: string,
  trades: TradeInput[],
  { digitalAsset, additionalLots }: IngestTradesOptions,
): Promise<PlacedSale[]> {
  const sales = trades.map((trade) => saleOf(trade, digitalAsset));
  const onReturn = await salesOnReturn(ctx.scope);
  const recorded = await recordedSales(ctx.scope, onReturn, slug, sales);
  const matches = matchSales(sales, recorded, additionalLots === true);
  const used = new Set(onReturn.map((sale) => sale.tradeId));
  return sales.map(({ trade, box, corrects }, i) => {
    const match = matches[i];
    const tradeId = match?.tradeId ?? uniqueTradeId(trade.tradeId, used);
    used.add(tradeId);
    return {
      input: trades[i],
      factKey: match?.sourceFact.key ?? makeTradeFactKey(slug, tradeId),
      trade: { ...trade, tradeId },
      box,
      repeated: match !== undefined && corrects === undefined,
    };
  });
}

async function ingestInTurn(
  ctx: IngestCtx,
  slug: string,
  trades: TradeInput[],
  payerName: string,
  opts: IngestTradesOptions,
): Promise<IngestedTrades> {
  const placed = await placeSales(ctx, slug, trades, opts);
  const tradeIds = placed.map((sale) => sale.trade.tradeId);
  const repeatedIds = tradeIds.filter((_, i) => placed[i].repeated);
  const note = repeatedIds.length > 0 ? repeatedSalesNote(repeatedIds) : undefined;
  const written = placed.filter((sale) => !sale.repeated);
  if (written.length === 0) return { tradeIds, factsWritten: 0, decisionsWritten: 0, note };

  const form = opts.digitalAsset ? "1099-DA" : "1099-B";
  for (const sale of written) await recordBoxDecision(ctx, sale, form);
  const factKeys = written.map((sale) => sale.factKey);
  await recordScopeDecision(
    ctx,
    "decisions.scope.has_reportable_sales",
    `${form} from ${payerName} reports ${written.length} sale(s).`,
    factKeys,
  );
  let decisionsWritten = written.length + 1;
  if (opts.digitalAsset) {
    await recordScopeDecision(
      ctx,
      "decisions.scope.has_digital_assets",
      `1099-DA from ${payerName} reports ${written.length} digital asset sale(s), so the 1040 digital asset question is Yes.`,
      factKeys,
    );
    decisionsWritten++;
  }
  /* Last, and in one transaction: a call that fails has recorded no sale, so it can be sent again as it is. */
  await recordFacts(
    ctx.scope,
    written.map(({ factKey, trade }) => ({
      id: crypto.randomUUID(),
      userId: ctx.userId,
      filingId: ctx.filingId,
      taxYear: ctx.year,
      category: "investment_income",
      key: factKey,
      value: trade,
      sourceNote: ctx.sourceNote,
    })),
  );
  return { tradeIds, factsWritten: written.length, decisionsWritten, note };
}

/* One call at a time: Cade can send two in one turn, and the second must see the sales of the first. */
let queue: Promise<unknown> = Promise.resolve();

export function ingestTrades(
  ...call: Parameters<typeof ingestInTurn>
): ReturnType<typeof ingestInTurn> {
  const run = queue.then(() => ingestInTurn(...call));
  queue = run.catch(() => undefined);
  return run;
}
