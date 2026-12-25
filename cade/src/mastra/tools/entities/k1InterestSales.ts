import { sum, termOfDates } from "@openreturn/engine";
import {
  correctBasisKeyOf,
  INHERITED,
  isOwnersSaleKey,
  isPartnerK1,
  isTradeFact,
  K1_INTEREST_ACCOUNT,
  makeForm8949BoxDecisionKey,
  makeK1HoldingFactKey,
  makeTradeFactKey,
  readK1HoldingFacts,
  type Form8949Box,
  type K1FactValue,
  type TradeFactValue,
} from "@openreturn/engine/facts";
import { recordDecision } from "../../db/aiDecisions";
import type { TaxFactRow } from "../../db/taxFacts";
import { added } from "../core/amounts";
import type { IngestCtx } from "../ingest/ingestShared";
import type { BrokerSale, InterestSale } from "./k1BasisSchema";

/*
 * The sale of a K-1's interest. With no Form 1099-B: one Form 8949 row for each
 * purchase, in box C (held for one year or less) or box F; the dates settle the
 * box, since no broker did. With one: the broker's rows, with the owner's tax
 * basis (correctBasesOf).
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

/*
 * The same sale can be split into different lots. Check the sum before dropping
 * any rows. Form 8949 column (d) normally uses the broker's proceeds, unless the
 * owner received more (irs-8949-inst-2025::sec::part-ii::b18). Ask which it is.
 */
export function checkProceeds(
  told: string[],
  broker: string[],
  rows: ReadonlyArray<TaxFactRow>,
): void {
  const total = (keys: string[]) =>
    sum(
      ...keys.map((key) => {
        const sale = rows.find((row) => row.key === key && isTradeFact(row))?.value as
          TradeFactValue | undefined;
        if (typeof sale?.proceeds !== "number") {
          throw new Error(`No proceeds recorded for ${key}. Check the sale. Nothing was recorded.`);
        }
        return sale.proceeds;
      }),
    );
  const earlier = total(told);
  const printed = total(broker);
  const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
  if (Math.abs(earlier - printed) < 0.005) return;
  throw new Error(
    `The selected broker rows total ${dollars.format(printed)}. The owner reported ${dollars.format(earlier)}. Nothing was recorded. Ask if any lots are missing, the owner sold part without a broker, or the earlier price included debts or was rounded. Give all the brokerSales together and any separate interestSales. Only if the owner confirms the broker rows give the complete sale and correct cash proceeds, withdraw the earlier account with interestSales: [] in the same call. If more was received, have a CPA check the proceeds.`,
  );
}

/*
 * The facts to write: the sales, and a null in another category over each
 * earlier entry that a correction no longer has or names. A fact has no delete, and an
 * entry left behind would stay on Form 8949.
 */
export function saleFactsOf(
  rows: ReadonlyArray<SaleRow>,
  recorded: ReadonlyArray<TaxFactRow>,
  entityId: string,
): Array<{ category: string; key: string; value: unknown }> {
  const own = new Set(saleKeysOf(entityId));
  const kept = new Set(rows.map(({ key }) => key));
  const dropped = recorded.filter(
    ({ key, category }) => own.has(key) && category === TRADE_CATEGORY && !kept.has(key),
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

/*
 * The owner's tax basis of each recorded Form 1099-B sale that the call names, as
 * the sale's correct basis: Form 8949 takes it with code B
 * (engine/src/federal/8949/correctBasis.ts), and the sale stays as the form prints
 * it. A broker's basis is what the interest cost, and a partner's falls with
 * distributions and losses and rises with income (usc-26-2025::sec::s705::a).
 */
export function correctBasesOf(
  sales: ReadonlyArray<BrokerSale>,
  rows: ReadonlyArray<TaxFactRow>,
  entityId: string,
): Array<{ category: string; key: string; value: unknown }> {
  const claimed = new Set<string>();
  for (const [key, holding] of readK1HoldingFacts(rows).holdings) {
    if (key === makeK1HoldingFactKey(entityId)) continue;
    for (const saleKey of holding.dispositionSaleKeys ?? []) claimed.add(saleKey);
  }
  return sales.map(({ saleKey, taxBasis }) => {
    const row = rows.find((fact) => fact.key === saleKey && isTradeFact(fact));
    if (row === undefined || isOwnersSaleKey(saleKey)) {
      throw new Error(
        `${saleKey}: no sale is recorded under this key. Nothing was recorded. Ingest the Form 1099-B first and copy its fact keys.`,
      );
    }
    if (claimed.has(saleKey)) {
      throw new Error(
        `${saleKey}: this sale is already named in this call or on another K-1. Name each sale only once. Nothing was recorded.`,
      );
    }
    claimed.add(saleKey);
    const others = (row.value as TradeFactValue).adjustmentCode?.replace(/[^A-Z]|B/gi, "") ?? "";
    if (others !== "") {
      throw new Error(
        `${saleKey}: the sale has another adjustment (code ${others}), and the return cannot combine it with a corrected basis. Nothing was recorded. Say that a CPA must figure this sale.`,
      );
    }
    return { category: "capital_gains", key: correctBasisKeyOf(saleKey), value: taxBasis };
  });
}
