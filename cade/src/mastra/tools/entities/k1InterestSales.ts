import { sum, termOfDates } from "@openreturn/engine";
import {
  INHERITED,
  isPartnerK1,
  K1_INTEREST_ACCOUNT,
  makeForm8949BoxDecisionKey,
  makeTradeFactKey,
  type Form8949Box,
  type K1FactValue,
  type TradeFactValue,
} from "@openreturn/engine/facts";
import { listDecisions, recordDecision } from "../../db/aiDecisions";
import type { TaxFactRow } from "../../db/taxFacts";
import { added } from "../core/amounts";
import type { IngestCtx } from "../ingest/ingestShared";
import type { BrokerSale, InterestSale } from "./k1BasisSchema";

/*
 * The sale of a K-1's interest. With no Form 1099-B: one Form 8949 row for each
 * purchase, in box C (held for one year or less) or box F; the dates settle the
 * box, since no broker did. With one (correctedSalesOf): the broker's rows, with
 * the owner's tax basis.
 */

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
  makeTradeFactKey(K1_INTEREST_ACCOUNT, tradeIdOf(entityId, index));

/* Every key this tool can have given a sale of the interest. */
export const saleKeysOf = (entityId: string): string[] =>
  Array.from({ length: MOST_SALES }, (_, index) => saleKeyOf(entityId, index));

/* "2025-11-14" from "11/14/2025", so that two dates compare. */
const isoOf = (date: string) => {
  const [month, day, year] = date.split("/");
  return [year, month.padStart(2, "0"), day.padStart(2, "0")].join("-");
};

/* A purchase and a sale of it in the year. */
const isSaleIn = (year: number, { dateAcquired, dateSold }: InterestSale) =>
  termOfDates(dateAcquired, dateSold) !== undefined &&
  dateSold.endsWith(`/${year}`) &&
  (dateAcquired === INHERITED || isoOf(dateAcquired) <= isoOf(dateSold));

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
    if (!isSaleIn(year, sale)) {
      throw new Error(
        `interestSales: ${sale.dateAcquired} to ${sale.dateSold} is not a purchase and a sale in ${year}. Nothing was recorded. Ask the user for the dates.`,
      );
    }
    const tradeId = tradeIdOf(entityId, index);
    return {
      key: saleKeyOf(entityId, index),
      tradeId,
      box: termOfDates(sale.dateAcquired, sale.dateSold) === "long" ? "partII.boxF" : "partI.boxC",
      value: {
        tradeId,
        description: `${isPartnerK1(k1) ? "Interest in" : "Stock of"} ${k1.entityName}`,
        dateAcquired: sale.dateAcquired,
        dateSold: sale.dateSold,
        proceeds: added(sale.proceeds),
        costBasis: added(sale.costBasis),
        ...(sale.shares === undefined ? { noShareCount: true } : { quantity: sale.shares }),
      },
    };
  });
}

export const gainOf = (rows: ReadonlyArray<SaleRow>): number =>
  sum(...rows.map(({ value }) => sum(value.proceeds, -(value.costBasis ?? 0))));

/*
 * The facts to write: the sales, and a null in another category over each
 * earlier entry that a correction no longer has or names. A fact has no delete, and an
 * entry left behind would stay on Form 8949.
 */
export function saleFactsOf(
  rows: ReadonlyArray<SaleRow>,
  recorded: ReadonlyArray<TaxFactRow>,
  named: ReadonlyArray<string>,
): Array<{ category: string; key: string; value: unknown }> {
  const kept = new Set([...rows.map(({ key }) => key), ...named]);
  const dropped = recorded.filter(
    ({ key, category }) =>
      key.startsWith(makeTradeFactKey(K1_INTEREST_ACCOUNT, "")) &&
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

/* The boxes of a sale whose basis the broker reports to the IRS. */
const BASIS_REPORTED: ReadonlyArray<unknown> = [
  "partI.boxA",
  "partI.boxG",
  "partII.boxD",
  "partII.boxJ",
] satisfies Form8949Box[];

/*
 * The broker's sale with the owner's tax basis. A broker's basis is what the
 * interest cost, and a partner's falls with distributions and losses and rises
 * with income (usc-26-2025::sec::s705::a). Code B: with the basis reported to
 * the IRS, the form's basis stays in column (e) and the difference goes in
 * column (g); otherwise the correct basis goes in column (e), with -0- in (g)
 * (irs-8949-inst-2025::sec::part-ii::b31).
 */
function withTaxBasis(sale: TradeFactValue, taxBasis: number, reported: boolean): TradeFactValue {
  const { adjustmentCode: _code, adjustmentAmount: _amount, ...plain } = sale;
  const shown = sale.costBasis;
  if (shown === undefined) return { ...plain, costBasis: taxBasis };
  if (reported) {
    return shown === taxBasis
      ? plain
      : { ...plain, adjustmentCode: "B", adjustmentAmount: sum(shown, -taxBasis) };
  }
  return shown === taxBasis && sale.adjustmentCode === undefined
    ? plain
    : { ...plain, costBasis: taxBasis, adjustmentCode: "B", adjustmentAmount: 0 };
}

/* The recorded Form 1099-B sales the call names, each with the basis it gives. */
export const correctedSalesOf = (
  { scope, year }: Pick<IngestCtx, "scope" | "year">,
  sales: ReadonlyArray<BrokerSale>,
  rows: ReadonlyArray<TaxFactRow>,
): Promise<TaxFactRow[]> =>
  Promise.all(
    sales.map(async ({ saleKey, taxBasis }) => {
      const row = rows.find(({ key, category }) => key === saleKey && category === TRADE_CATEGORY);
      if (row === undefined) {
        throw new Error(
          `${saleKey}: no sale is recorded under this key. Nothing was recorded. Ingest the Form 1099-B first and copy its fact keys.`,
        );
      }
      const sale = row.value as TradeFactValue;
      const others = sale.adjustmentCode?.replace(/[^A-Z]|B/gi, "") ?? "";
      if (others !== "") {
        throw new Error(
          `${saleKey}: the sale has another adjustment (code ${others}), and the return cannot combine it with a corrected basis. Nothing was recorded. Say that a CPA must figure this sale.`,
        );
      }
      const decisionKey = makeForm8949BoxDecisionKey(sale.tradeId);
      const [box] = await listDecisions(scope, { taxYear: year, decisionKey });
      const reported = BASIS_REPORTED.includes(box?.decision);
      return { ...row, value: withTaxBasis(sale, taxBasis, reported) };
    }),
  );
