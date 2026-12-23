import { sum, termOfDates } from "@openreturn/engine";
import {
  isPartnerK1,
  makeForm8949BoxDecisionKey,
  makeTradeFactKey,
  type Form8949Box,
  type K1FactValue,
  type TradeFactValue,
} from "@openreturn/engine/facts";
import { recordDecision } from "../../db/aiDecisions";
import type { TaxFactRow } from "../../db/taxFacts";
import type { IngestCtx } from "../ingest/ingestShared";
import type { InterestSale } from "./k1BasisSchema";

/*
 * The sale of a K-1's interest that no Form 1099-B reported: one Form 8949 row
 * for each purchase, in box C (held for one year or less) or box F. The dates
 * settle the box, since no broker did.
 */

const ACCOUNT = "k1-interests";
const TRADE_CATEGORY = "investment_income";
/* More purchases of one interest than any real sale has. */
const MOST_SALES = 40;

export interface SaleRow {
  key: string;
  tradeId: string;
  value: TradeFactValue;
  box: Form8949Box;
}

const tradeIdOf = (entityId: string, index: number) => `k1-${entityId}-${index + 1}`;
const saleKeyOf = (entityId: string, index: number) =>
  makeTradeFactKey(ACCOUNT, tradeIdOf(entityId, index));

/* Every key this tool can have given a sale of the interest. */
export const saleKeysOf = (entityId: string): string[] =>
  Array.from({ length: MOST_SALES }, (_, index) => saleKeyOf(entityId, index));

export function saleRowsOf(
  entityId: string,
  k1: K1FactValue,
  sales: ReadonlyArray<InterestSale>,
  year: number,
): SaleRow[] {
  if (sales.length > MOST_SALES) {
    throw new Error(`interestSales takes ${MOST_SALES} entries at most. Nothing was recorded.`);
  }
  return sales.map((sale, index) => {
    const term = termOfDates(sale.dateAcquired, sale.dateSold);
    if (term === undefined || !sale.dateSold.endsWith(`/${year}`)) {
      throw new Error(
        `interestSales: ${sale.dateAcquired} to ${sale.dateSold} is not a purchase and a sale in ${year}. Nothing was recorded. Ask the user for the dates.`,
      );
    }
    const tradeId = tradeIdOf(entityId, index);
    return {
      key: saleKeyOf(entityId, index),
      tradeId,
      box: term === "long" ? "partII.boxF" : "partI.boxC",
      value: {
        tradeId,
        description: `${isPartnerK1(k1) ? "Interest in" : "Stock of"} ${k1.entityName}`,
        dateAcquired: sale.dateAcquired,
        dateSold: sale.dateSold,
        proceeds: sale.proceeds,
        costBasis: sale.costBasis,
        ...(sale.shares === undefined ? { noShareCount: true } : { quantity: sale.shares }),
      },
    };
  });
}

export const gainOf = (rows: ReadonlyArray<SaleRow>): number =>
  sum(...rows.map(({ value }) => sum(value.proceeds, -(value.costBasis ?? 0))));

/*
 * The facts to write: the sales, and a null in another category over each
 * earlier entry that a correction no longer has. A fact has no delete, and an
 * entry left behind would stay on Form 8949.
 */
export function saleFactsOf(
  rows: ReadonlyArray<SaleRow>,
  recorded: ReadonlyArray<TaxFactRow>,
): Array<{ category: string; key: string; value: unknown }> {
  const kept = new Set(rows.map(({ key }) => key));
  const dropped = recorded.filter(
    ({ key, category }) =>
      key.startsWith(makeTradeFactKey(ACCOUNT, "")) &&
      category === TRADE_CATEGORY &&
      !kept.has(key),
  );
  return [
    ...rows.map(({ key, value }) => ({ category: TRADE_CATEGORY, key, value })),
    ...dropped.map(({ key }) => ({ category: "other", key, value: null })),
  ];
}

/* The Form 8949 box of each sale. The sale itself files the form: no scope decision, which a sale taken back would leave behind. */
export async function recordSaleBoxes(ctx: IngestCtx, rows: ReadonlyArray<SaleRow>) {
  for (const { tradeId, key, value, box } of rows) {
    await recordDecision(ctx.scope, {
      id: crypto.randomUUID(),
      userId: ctx.userId,
      filingId: ctx.filingId,
      taxYear: ctx.year,
      decisionKey: makeForm8949BoxDecisionKey(tradeId),
      decision: box,
      rationale: `No Form 1099-B; acquired ${value.dateAcquired}, sold ${value.dateSold} → Form 8949 ${box}.`,
      supportingFactKeys: [key],
      confidence: "high",
      sourceNote: "Recorded with the sale of a K-1's interest",
    });
  }
}
