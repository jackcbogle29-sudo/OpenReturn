import { createTool } from "@mastra/core/tools";
import {
  isOwnersSaleKey,
  isTradeFact,
  K1_CATEGORY,
  makeAtRiskFactKey,
  makeK1HoldingFactKey,
  makeStockBasisFactKey,
  printedSaleDetails,
  recordedSaleGain,
  type AtRiskAmounts,
  type K1FactValue,
  type K1HoldingFactValue,
  type StockBasisAnswers,
  type TradeFactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import {
  listFacts,
  listFactsByKeys,
  newestFacts,
  recordPlannedFacts,
  type TaxFactRow,
} from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { added, type Amounts } from "../core/amounts";
import { k1ProgressFields, k1ProgressOf } from "../core/k1Questions";
import { requireUserContext } from "../core/userContext";
import { factRow, idFor, type FactInput, type IngestCtx } from "../ingest/ingestShared";
import { askAgainField } from "../ingest/recordDocument";
import { isJoint, k1AnswersTakenBack, recordedK1 } from "../ingest/recordedK1";
import type { AtRiskInput, StockBasisInput } from "./k1BasisSchema";
import {
  checkProceeds,
  correctBasesOf,
  recordSaleBoxes,
  saleFactsOf,
  saleKeysOf,
  saleRowsOf,
} from "./k1InterestSales";
import {
  ADDED_FIELDS,
  recordK1HoldingInput,
  type HoldingAnswers,
  type RecordK1HoldingInput,
} from "./recordK1HoldingSchema";

const definedOnly = <T extends object>(value: T): Partial<T> =>
  Object.fromEntries(
    Object.entries(value).filter(([, field]) => field !== undefined),
  ) as Partial<T>;

/* The answers recorded so far with this call's on top; a field this call leaves out keeps its answer. */
export function mergeHolding(
  previous: K1HoldingFactValue | undefined,
  given: K1HoldingFactValue,
): K1HoldingFactValue {
  const unrelated = [previous, given].flatMap((answers) => answers?.unrelatedSaleKeys ?? []);
  const merged = {
    ...previous,
    ...definedOnly(given),
    ...(unrelated.length > 0 && { unrelatedSaleKeys: [...new Set(unrelated)] }),
  };
  // The Form 8990 answers merge one level down, so a later answer keeps the earlier ones.
  if (previous?.section163j === undefined || given.section163j === undefined) return merged;
  return { ...merged, section163j: { ...previous.section163j, ...definedOnly(given.section163j) } };
}

/* A list of printed amounts is their total. */
function withTotals(given: HoldingAnswers): K1HoldingFactValue {
  const totals = ADDED_FIELDS.filter((field) => given[field] !== undefined).map((field) => [
    field,
    added(given[field] as Amounts),
  ]);
  return { ...given, ...Object.fromEntries(totals) };
}

const mergeStockBasis = (
  previous: StockBasisAnswers | undefined,
  given: StockBasisInput,
): StockBasisAnswers => ({
  ...previous,
  ...definedOnly(given),
  ...(given.adjustments && {
    adjustments: { ...previous?.adjustments, ...definedOnly(given.adjustments) },
  }),
});

const mergeAtRisk = (
  previous: AtRiskAmounts | undefined,
  { adjustedBasisAtStart, increases, decreases }: AtRiskInput,
): AtRiskAmounts => ({
  ...previous,
  simplified: {
    adjustedBasisAtStart,
    increases: added(increases),
    decreases: added(decreases),
  },
});

const valueOf = <T>(rows: ReadonlyArray<TaxFactRow>, key: string): T | undefined => {
  const value = rows.find((row) => row.key === key)?.value;
  return typeof value === "object" && value !== null ? (value as T) : undefined;
};

const notRecorded = (why: string) => new Error(`${why} Nothing was recorded.`);

/* The recorded Form 1099-B sales of the interest that the call names. */
const brokerKeysOf = ({ brokerSales = [] }: Pick<RecordK1HoldingInput, "brokerSales">) =>
  brokerSales.map(({ saleKey }) => saleKey);

/* Only a fresh answer about this row can rule out the figures on a corrected 1099-B. */
function checkedSales(
  holding: K1HoldingFactValue,
  input: RecordK1HoldingInput,
  rows: ReadonlyArray<TaxFactRow>,
): K1HoldingFactValue {
  if (!holding.unrelatedSaleKeys?.length) return holding;
  const details = { ...holding.unrelatedSaleDetails };
  for (const key of input.unrelatedSaleKeys ?? []) {
    const trade = rows.find((row) => row.key === key && isTradeFact(row));
    if (!trade?.value) throw notRecorded(`unrelatedSaleKeys: no sale is recorded under ${key}.`);
    details[key] = printedSaleDetails(trade.value as TradeFactValue);
  }
  /* Linking the sale takes back an earlier answer that it was unrelated. */
  const linked = new Set(brokerKeysOf(input));
  for (const key of linked) delete details[key];
  const unrelatedSaleKeys = holding.unrelatedSaleKeys.filter((key) => !linked.has(key));
  return { ...holding, unrelatedSaleKeys, unrelatedSaleDetails: details };
}

/*
 * A broker's printed row stays when the owner withdraws the link. outdatedK1Answers
 * takes its basis correction back. A correction of one lot cannot silently unlink
 * another. Ask for all the lots, or which sales belong to another investment.
 */
function brokerPartOf(
  input: RecordK1HoldingInput,
  earlier: string[],
  withdrawn: boolean,
  rows: ReadonlyArray<TaxFactRow>,
) {
  const { brokerSales, entityId, unrelatedSaleKeys } = input;
  const linked = earlier.filter((key) => !isOwnersSaleKey(key));
  if (
    brokerSales === undefined &&
    input.interestSales?.length &&
    linked.length > 0 &&
    linked.length === earlier.length
  ) {
    throw notRecorded(
      "A broker sale is already linked. If the owner sold another part privately, confirm both with interestSales and brokerSales together. For the same sale, correct only brokerSales.",
    );
  }
  const keys = brokerSales === undefined ? (withdrawn ? [] : linked) : brokerKeysOf(input);
  const bases = correctBasesOf(brokerSales ?? [], rows, entityId);
  if (keys.some((key) => unrelatedSaleKeys?.includes(key))) {
    throw notRecorded("The same sale cannot be both a sale of this interest and unrelated to it.");
  }
  const unlinked = linked.filter((key) => !keys.includes(key));
  const omitted = unlinked.filter(
    (key) => !unrelatedSaleKeys?.includes(key) && valueOf(rows, key) !== undefined,
  );
  if (keys.length > 0 && omitted.length > 0) {
    throw notRecorded(
      `Include every lot in brokerSales. Check these earlier rows with the owner: ${omitted.join(", ")}. If they were sales of something else, give their keys in unrelatedSaleKeys.`,
    );
  }
  return { keys, bases };
}

/* Every named row contributes its gain on Form 8949 exactly once. */
function saleGain(
  keys: string[],
  holding: K1HoldingFactValue,
  rows: Parameters<typeof recordedSaleGain>[0],
) {
  if (keys.length === 0) return undefined;
  if (holding.disposedOfEntirely !== true && holding.partialDisposal === undefined) {
    throw notRecorded(
      "interestSales or brokerSales needs disposedOfEntirely true (the whole interest) or partialDisposal (a part of the stock).",
    );
  }
  const gain = recordedSaleGain(rows, keys);
  if (gain === undefined) {
    throw notRecorded(
      "Check every sale and its basis. A missing row or a sale in a foreign currency is not handled.",
    );
  }
  return gain;
}

/*
 * A correction of either part of a mixed sale leaves the other part and its
 * basis in place. Only the first broker statement can replace a sale told by
 * the owner alone, and only when it accounts for the whole price.
 */
function saleChanges(
  input: RecordK1HoldingInput,
  k1: K1FactValue,
  before: K1HoldingFactValue | undefined,
  holding: K1HoldingFactValue,
  rows: ReadonlyArray<TaxFactRow>,
) {
  const { entityId, year, interestSales, brokerSales } = input;
  const withdrawn = before?.disposedOfEntirely === true && holding.disposedOfEntirely === false;
  if (!withdrawn && interestSales === undefined && brokerSales === undefined) {
    return { sales: undefined, facts: [], holding };
  }
  const earlier = before?.dispositionSaleKeys ?? [];
  const told = earlier.filter(isOwnersSaleKey);
  const broker = brokerPartOf(input, earlier, withdrawn, rows);
  const replacing =
    interestSales === undefined &&
    told.length > 0 &&
    told.length === earlier.length &&
    broker.keys.length > 0;
  if (replacing) checkProceeds(told, broker.keys, rows);

  const sales =
    interestSales !== undefined
      ? saleRowsOf(entityId, k1, interestSales, year)
      : withdrawn || replacing
        ? []
        : undefined;
  const own = sales?.map(({ key }) => key) ?? told;
  const keys = [...own, ...broker.keys];
  const facts = [
    ...(sales === undefined ? [] : saleFactsOf(sales, rows, entityId)),
    ...broker.bases,
  ];
  const gain = saleGain(keys, holding, [...facts, ...rows]);
  return {
    sales,
    facts,
    holding: {
      ...holding,
      gainOnDisposition: gain ?? input.gainOnDisposition,
      dispositionSaleKeys: keys.length > 0 ? keys : undefined,
      priceLeavesOutDebts:
        sales === undefined ? holding.priceLeavesOutDebts : input.priceLeavesOutDebts,
    },
  };
}

/* The facts one call writes, from what is recorded already. */
function factsOf(
  input: RecordK1HoldingInput,
  k1: { key: string; value: K1FactValue },
  rows: ReadonlyArray<TaxFactRow>,
) {
  const { year: _year, entityId, sourceNote: _note, ...answered } = input;
  const {
    interestSales: _sales,
    brokerSales: _brokerSales,
    notOnReturn: _off,
    ...parts
  } = answered;
  const { stockBasis, atRisk, ...rest } = parts;
  const given = withTotals(rest);
  const holdingKey = makeK1HoldingFactKey(entityId);
  const before = valueOf<K1HoldingFactValue>(rows, holdingKey);
  const answers = checkedSales(mergeHolding(before, given), input, rows);
  const { sales, facts: saleFacts, holding } = saleChanges(input, k1.value, before, answers, rows);
  const basisKey = makeStockBasisFactKey(k1.key);
  const atRiskKey = makeAtRiskFactKey(k1.key);
  const answersHolding =
    Object.keys(definedOnly(given)).length > 0 ||
    sales !== undefined ||
    input.brokerSales !== undefined;
  const facts = [
    ...saleFacts,
    ...(answersHolding ? [{ category: K1_CATEGORY, key: holdingKey, value: holding }] : []),
    ...(stockBasis === undefined
      ? []
      : [
          {
            category: K1_CATEGORY,
            key: basisKey,
            value: mergeStockBasis(valueOf(rows, basisKey), stockBasis),
          },
        ]),
    ...(atRisk === undefined
      ? []
      : [
          {
            category: "other",
            key: atRiskKey,
            value: mergeAtRisk(valueOf(rows, atRiskKey), atRisk),
          },
        ]),
  ];
  return { facts, sales, holding };
}

type RecordedK1 = { key: string; value: K1FactValue };

/* The facts that the tool writes about one K-1, as they are on file. */
const rowsOf = (ctx: IngestCtx, { key }: RecordedK1, entityId: string, more: string[]) =>
  listFactsByKeys(ctx.scope, ctx.year, [
    makeK1HoldingFactKey(entityId),
    makeStockBasisFactKey(key),
    makeAtRiskFactKey(key),
    ...saleKeysOf(entityId),
    ...more,
  ]);

/*
 * A 1099-B has no owner field. Removing a spouse's K-1 from a separate return
 * would leave those sales on Form 8949 at the broker's basis.
 */
async function checkSpouseSales(
  ctx: IngestCtx,
  holding: K1HoldingFactValue | undefined,
  change: "link" | "remove",
): Promise<void> {
  if (holding?.owner !== "spouse") return;
  const linked = holding.dispositionSaleKeys?.filter((key) => !isOwnersSaleKey(key)) ?? [];
  if (!linked.length || (await isJoint(ctx))) return;
  if (change === "link") {
    throw notRecorded(
      "This K-1 is your spouse's and you do not file jointly. Check whose Form 1099-B it is. If the K-1 is yours, correct its owner first.",
    );
  }
  const rows = await listFactsByKeys(ctx.scope, ctx.year, linked);
  const sales = rows.filter((row) => isTradeFact(row) && row.value != null);
  if (!sales.length) return;
  throw notRecorded(
    `Taking your spouse's K-1 off this return would leave these Form 1099-B sales on it: ${sales.map(({ key }) => key).join(", ")}. Ask whose sales they are. Remove any that belong on your spouse's return first. Only if the owner confirms the rest belong on this return and were linked by mistake, use record-k1-holding with brokerSales: [] to unlink them. Then use notOnReturn alone.`,
  );
}

/* The K-1 and everything its owner said about it off the return: a fact has no delete, so each is a null. */
async function offReturn(ctx: IngestCtx, k1: RecordedK1, entityId: string): Promise<FactInput[]> {
  const rows = await rowsOf(ctx, k1, entityId, []);
  await checkSpouseSales(ctx, valueOf(rows, makeK1HoldingFactKey(entityId)), "remove");
  const recorded = rows.filter(({ value }) => value !== null).map(({ key }) => key);
  return [k1.key, ...recorded].map((key) => ({ category: "other", key, value: null }));
}

export const recordK1Holding = createTool({
  id: "record-k1-holding",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Record the owner's answers about one Schedule K-1 that no K-1 prints: whose it is, participation, basis, loans, amounts at risk, losses from earlier years, a sale of the interest, and the California amounts; or that the K-1 is not on this return (notOnReturn). Pass the entityId that ingest-schedule-k1 returned. Pass only the answers the user gave: a field you leave out keeps its earlier answer. A no, a 0 and an empty object are answers too: record them. Do no arithmetic. Returns the questions still open (openQuestions) what the return cannot take (notHandled), and the lines of other forms it leaves blank (partsNotHandled).",
  inputSchema: recordK1HoldingInput,
  outputSchema: z.object({
    factKey: z.string(),
    holding: z.record(z.string(), z.unknown()),
    askAgain: askAgainField,
    ...k1ProgressFields,
  }),
  execute: async (given, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    /* As ingest-schedule-k1 spells the id, so the answers stay with their K-1. */
    const input = { ...given, entityId: idFor(given.entityId) };
    const { year, entityId, notOnReturn } = input;
    const k1 = await recordedK1(scope, year, entityId);
    if (k1 === undefined) {
      throw notRecorded(
        `No K-1 is recorded under the entityId '${entityId}'. Use the entityId that ingest-schedule-k1 returned, or ingest the K-1 first.`,
      );
    }
    const sourceNote = notOnReturn ?? input.sourceNote;
    const ctx = { scope, userId, filingId, year, sourceNote };
    const { sales, holding, askAgain } = await recordPlannedFacts(scope, async () => {
      const planned = notOnReturn
        ? { facts: await offReturn(ctx, k1, entityId), sales: [], holding: {} }
        : factsOf(
            input,
            k1,
            /* A mixed sale also needs the other part's recorded trades and corrected bases. */
            input.interestSales || input.brokerSales
              ? newestFacts(await listFacts(scope, { taxYear: year, limit: null }))
              : await rowsOf(ctx, k1, entityId, input.unrelatedSaleKeys ?? []),
          );
      if (input.brokerSales?.length) await checkSpouseSales(ctx, planned.holding, "link");
      const { facts: outdated, askAgain } = await k1AnswersTakenBack(
        ctx,
        planned.facts,
        notOnReturn ?? `the owner's answers about ${k1.value.entityName} changed after it`,
      );
      const facts = [...planned.facts, ...outdated].map((fact) => factRow(ctx, fact));
      return { ...planned, facts, askAgain };
    });
    await recordSaleBoxes(ctx, sales ?? []);
    const progress = await k1ProgressOf(scope, { id: filingId, taxYear: year }, entityId);
    const { unrelatedSaleDetails: _details, ...answers } = holding as K1HoldingFactValue;
    return {
      factKey: notOnReturn ? k1.key : makeK1HoldingFactKey(entityId),
      holding: answers,
      ...(askAgain.length > 0 && { askAgain }),
      ...progress,
    };
  },
});
