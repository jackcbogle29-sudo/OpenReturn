import { createTool } from "@mastra/core/tools";
import {
  K1_CATEGORY,
  makeAtRiskFactKey,
  makeK1HoldingFactKey,
  makeStockBasisFactKey,
  recordedSaleGain,
  type AtRiskAmounts,
  type K1FactValue,
  type K1HoldingFactValue,
  type StockBasisAnswers,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listFactsByKeys, recordFacts, type TaxFactRow } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { added, type Amounts } from "../core/amounts";
import { k1ProgressFields, k1ProgressOf } from "../core/k1Questions";
import { requireUserContext } from "../core/userContext";
import { idFor } from "../ingest/ingestShared";
import { recordedK1 } from "../ingest/recordedK1";
import type { AtRiskInput, StockBasisInput } from "./k1BasisSchema";
import {
  correctedSalesOf,
  gainOf,
  recordSaleBoxes,
  saleFactsOf,
  saleKeysOf,
  saleRowsOf,
  type SaleRow,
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
  const merged = { ...previous, ...definedOnly(given) };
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

/* The recorded Form 1099-B sales that the call names. */
const brokerKeysOf = ({ brokerSales = [] }: Pick<RecordK1HoldingInput, "brokerSales">) =>
  brokerSales.map(({ saleKey }) => saleKey);

/*
 * The sales the tool writes: this call's; none, when a Form 1099-B takes their
 * place or the owner takes "I sold it" back; undefined leaves them as they are.
 */
function salesOf(
  { entityId, year, interestSales, brokerSales = [] }: RecordK1HoldingInput,
  k1: K1FactValue,
  given: K1HoldingFactValue,
  before: K1HoldingFactValue | undefined,
): SaleRow[] | undefined {
  if (interestSales !== undefined) return saleRowsOf(entityId, k1, interestSales, year);
  const notSold = before?.disposedOfEntirely === true && given.disposedOfEntirely === false;
  return notSold || brokerSales.length > 0 ? [] : undefined;
}

/* The gain on the interest, or on the part of the stock that was sold, from the sales this call records or names. */
function gainFieldsOf(
  given: K1HoldingFactValue,
  holding: K1HoldingFactValue,
  sales: SaleRow[] | undefined,
  corrected: ReadonlyArray<TaxFactRow>,
): Pick<K1HoldingFactValue, "gainOnDisposition" | "dispositionSaleKeys"> {
  if (sales !== undefined && sales.length > 0) {
    if (holding.disposedOfEntirely === true || holding.partialDisposal !== undefined) {
      return { gainOnDisposition: gainOf(sales), dispositionSaleKeys: sales.map(({ key }) => key) };
    }
    throw notRecorded(
      "interestSales needs disposedOfEntirely true (the whole interest) or partialDisposal (a part of the stock).",
    );
  }
  if (corrected.length > 0) {
    const keys = corrected.map(({ key }) => key);
    const gain = recordedSaleGain(corrected, keys);
    if (gain !== undefined) return { gainOnDisposition: gain, dispositionSaleKeys: keys };
    throw notRecorded(`${keys.join(", ")}: a sale in a foreign currency is not handled.`);
  }
  return sales === undefined
    ? {}
    : { gainOnDisposition: given.gainOnDisposition, dispositionSaleKeys: undefined };
}

/* The facts one call writes, from what is recorded already. */
function factsOf(
  input: RecordK1HoldingInput,
  k1: { key: string; value: K1FactValue },
  rows: ReadonlyArray<TaxFactRow>,
  corrected: ReadonlyArray<TaxFactRow>,
) {
  const { year: _year, entityId, sourceNote: _note, ...answered } = input;
  const { interestSales: _sales, brokerSales: _brokerSales, ...parts } = answered;
  const { stockBasis, atRisk, ...rest } = parts;
  const given = withTotals(rest);
  const holdingKey = makeK1HoldingFactKey(entityId);
  const before = valueOf<K1HoldingFactValue>(rows, holdingKey);
  const answers = mergeHolding(before, given);
  const sales = salesOf(input, k1.value, given, before);
  const holding = { ...answers, ...gainFieldsOf(given, answers, sales, corrected) };
  const basisKey = makeStockBasisFactKey(k1.key);
  const atRiskKey = makeAtRiskFactKey(k1.key);
  const answersHolding = Object.keys(definedOnly(given)).length > 0 || sales !== undefined;
  const facts = [
    ...(sales === undefined ? [] : saleFactsOf(sales, rows, brokerKeysOf(input))),
    ...corrected.map(({ key, category, value }) => ({ key, category, value })),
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

export const recordK1Holding = createTool({
  id: "record-k1-holding",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Record the owner's answers about one Schedule K-1 that no K-1 prints: whose it is, participation, basis, loans, amounts at risk, losses from earlier years, a sale of the interest, and the California amounts. Pass the entityId that ingest-schedule-k1 returned. Pass only the answers the user gave: a field you leave out keeps its earlier answer. A no, a 0 and an empty object are answers too: record them. Do no arithmetic. Returns the questions still open (openQuestions) what the return cannot take (notHandled), and the lines of other forms it leaves blank (partsNotHandled).",
  inputSchema: recordK1HoldingInput,
  outputSchema: z.object({
    factKey: z.string(),
    holding: z.record(z.string(), z.unknown()),
    ...k1ProgressFields,
  }),
  execute: async (given, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    /* As ingest-schedule-k1 spells the id, so the answers stay with their K-1. */
    const input = { ...given, entityId: idFor(given.entityId) };
    const { year, sourceNote, entityId } = input;
    const k1 = await recordedK1(scope, year, entityId);
    if (k1 === undefined) {
      throw notRecorded(
        `No K-1 is recorded under the entityId '${entityId}'. Use the entityId that ingest-schedule-k1 returned, or ingest the K-1 first.`,
      );
    }
    const rows = await listFactsByKeys(scope, year, [
      makeK1HoldingFactKey(entityId),
      makeStockBasisFactKey(k1.key),
      makeAtRiskFactKey(k1.key),
      ...saleKeysOf(entityId),
      ...brokerKeysOf(input),
    ]);
    const ctx = { scope, userId, filingId, year, sourceNote };
    const corrected = await correctedSalesOf(ctx, input.brokerSales ?? [], rows);
    const { facts, sales, holding } = factsOf(input, k1, rows, corrected);
    if (facts.length > 0) {
      await recordFacts(
        scope,
        facts.map((fact) => ({
          id: crypto.randomUUID(),
          userId,
          filingId,
          taxYear: year,
          sourceNote,
          ...fact,
        })),
      );
    }
    await recordSaleBoxes(ctx, sales ?? []);
    const progress = await k1ProgressOf(scope, { id: filingId, taxYear: year }, entityId);
    return { factKey: makeK1HoldingFactKey(entityId), holding: { ...holding }, ...progress };
  },
});
