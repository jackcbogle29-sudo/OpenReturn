/*
 * One sale on the statement of a broker or a crypto exchange, and the amounts
 * a statement works out from it. The trade fact is printed as it is; only what
 * a real statement computes (a gain, an adjusted basis, a total) is computed.
 */

import { isLongTermBox, type Form8949Box, type TradeFactValue } from "../../../src/facts/index.js";
import { sum } from "../../../src/money.js";
import type { Cell, Part } from "./brokerPages.js";

/* The trade fact without the fields that no U.S. broker's statement prints. */
export type BrokerTrade = Omit<
  TradeFactValue,
  "foreignCurrency" | "basisColumnBlank" | "contingentPaymentDebt" | "adjustmentGap"
>;

export interface BrokerSale<Box extends Form8949Box = Form8949Box> {
  trade: BrokerTrade;
  /* The broker's section: the term, and whether the IRS got the basis. Also the sale's box decision. */
  box: Box;
  /* Box 1f (box 1h of Form 1099-DA), as printed. The fact holds only its effect, code D. */
  marketDiscount?: number;
  /* Box 1g. Only for a trade with more codes than W: its amount is then the net of them all. */
  washSale?: number;
  /*
   * Prints the sale on the stock-plan supplement too. A sale with its basis
   * reported has code B there: the adjusted basis is box 1e less the fact's
   * adjustment. Any other sale prints a blank box 1e, and the fact's basis is
   * the adjusted basis of the supplement.
   */
  stockPlan?: "RSU" | "ESPP";
}

/* An amount to print: a value of the object, or a "subtotal." the statement works out. */
export interface Printed {
  amount: number;
  field: string;
}

const cents = (amount: number) => Math.round(amount * 100) / 100;

export const boxLetter = (box: Form8949Box) => box.slice(-1);
export const isBasisReported = (box: Form8949Box) => "ADGJ".includes(boxLetter(box));
export const form8949Part = (box: Form8949Box) =>
  `Form 8949, Part ${isLongTermBox(box) ? "II" : "I"}`;

/* Box 1g: the fact's own amount when W is its only code. */
export function washSaleOf(sale: BrokerSale, path: string): Printed | undefined {
  const { adjustmentCode = "", adjustmentAmount } = sale.trade;
  if (sale.washSale !== undefined) return { amount: sale.washSale, field: `${path}.washSale` };
  if (!adjustmentCode.includes("W") || adjustmentAmount === undefined) return undefined;
  if (adjustmentCode !== "W") {
    throw new Error(`${sale.trade.tradeId}: code ${adjustmentCode} needs washSale for box 1g`);
  }
  return { amount: adjustmentAmount, field: `${path}.trade.adjustmentAmount` };
}

export interface SaleAmounts {
  proceeds: Printed;
  /* Undefined when the statement leaves box 1e blank; the gain is then blank too. */
  basis?: Printed;
  marketDiscount?: Printed;
  washSale?: Printed;
  gain?: Printed;
}

export function saleAmounts(sale: BrokerSale, index: number): SaleAmounts {
  const path = `sales.${index}`;
  const { proceeds, costBasis } = sale.trade;
  const washSale = washSaleOf(sale, path);
  const onSupplementOnly = sale.stockPlan !== undefined && !isBasisReported(sale.box);
  const basis = onSupplementOnly ? undefined : costBasis;
  return {
    proceeds: { amount: proceeds, field: `${path}.trade.proceeds` },
    ...(basis !== undefined && {
      basis: { amount: basis, field: `${path}.trade.costBasis` },
      gain: {
        amount: cents(proceeds - basis + (washSale?.amount ?? 0) - (sale.marketDiscount ?? 0)),
        field: `subtotal.${path}.gain`,
      },
    }),
    ...(sale.marketDiscount !== undefined && {
      marketDiscount: { amount: sale.marketDiscount, field: `${path}.marketDiscount` },
    }),
    ...(washSale !== undefined && { washSale }),
  };
}

export interface PlanAmounts {
  /* The pay that the lot was taxed on. An RSU costs nothing, so it is the whole basis. */
  income?: Printed;
  adjustedBasis?: Printed;
  gain?: Printed;
}

export function planAmounts(sale: BrokerSale, index: number): PlanAmounts {
  const path = `sales.${index}`;
  const { proceeds, costBasis, adjustmentCode = "", adjustmentAmount = 0 } = sale.trade;
  if (costBasis === undefined) return {};
  const isReported = isBasisReported(sale.box);
  const wash = washSaleOf(sale, path)?.amount ?? 0;
  const missing = isReported && adjustmentCode.includes("B") ? cents(wash - adjustmentAmount) : 0;
  const basis = cents(costBasis + missing);
  const adjustedBasis =
    missing === 0
      ? { amount: costBasis, field: `${path}.trade.costBasis` }
      : { amount: basis, field: `subtotal.${path}.adjustedBasis` };
  const income =
    sale.stockPlan === "RSU"
      ? adjustedBasis
      : { amount: missing, field: `subtotal.${path}.ordinaryIncome` };
  return {
    ...((isReported || sale.stockPlan === "RSU") && { income }),
    adjustedBasis,
    gain: { amount: cents(proceeds - basis + wash), field: `subtotal.${path}.adjustedGain` },
  };
}

const AMOUNTS = ["proceeds", "basis", "marketDiscount", "washSale", "gain"] as const;

/* A basis or a gain has a total only when every sale has one. No sales add up to 0. */
export function totalsOf(rows: SaleAmounts[], name: string): SaleAmounts {
  const total = (key: (typeof AMOUNTS)[number]): Printed => ({
    amount: cents(sum(...rows.map((row) => row[key]?.amount))),
    field: `subtotal.sales.${name}.${key}`,
  });
  const complete = rows.every((row) => row.basis !== undefined);
  return {
    proceeds: total("proceeds"),
    marketDiscount: total("marketDiscount"),
    washSale: total("washSale"),
    ...(complete && { basis: total("basis"), gain: total("gain") }),
  };
}

/* Units as a statement prints them: at least `decimals` places, and never rounded. */
export const fmtUnits = (units: number, decimals: number) =>
  units.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: 12 });

/* A text of the trade fact as a cell; blank when the fact has none. */
export function tradeText(sale: BrokerSale, index: number, key: keyof BrokerTrade): Part {
  const text = sale.trade[key];
  return typeof text === "string" ? { text, field: `sales.${index}.trade.${key}` } : "";
}

export function unitsCell(sale: BrokerSale, index: number, decimals: number): Cell {
  const { quantity } = sale.trade;
  if (quantity === undefined) return "";
  return { text: fmtUnits(quantity, decimals), field: `sales.${index}.trade.quantity` };
}

export interface SaleRow {
  sale: BrokerSale;
  /** Place in the value's list, for the field names. */
  index: number;
  amounts: SaleAmounts;
}

export const saleRows = (sales: readonly BrokerSale[]): SaleRow[] =>
  sales.map((sale, index) => ({ sale, index, amounts: saleAmounts(sale, index) }));

export const rowsOfBox = (rows: SaleRow[], ...boxes: Form8949Box[]) =>
  rows.filter((row) => boxes.includes(row.sale.box));

export const totalsOfRows = (rows: SaleRow[], name: string) =>
  totalsOf(
    rows.map((row) => row.amounts),
    name,
  );
