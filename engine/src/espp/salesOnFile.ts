/*
 * The year's Form 1099-B sales as the purchase plan rules read them, and what
 * shows that a sale is of the shares of one Form 3922.
 */

import {
  isTradeFact,
  printsShareCount,
  type EsppPurchase,
  type TaxFactRow,
  type TradeFactValue,
} from "../facts/index.js";
import { fullMonthsHeld } from "../federal/4797/dates.js";
import { daysBetween } from "../federal/8824/lines.js";
import { printedDateIso, saleDates } from "../federal/8949/term.js";

export type FactRow = Pick<TaxFactRow, "key" | "value" | "category">;
export type ValueOf = (key: string) => unknown;

export interface SaleOnFile {
  key: string;
  trade: TradeFactValue;
  /* YYYY-MM-DD; undefined for "VARIOUS", a blank, or no date. */
  acquired: string | undefined;
  sold: string | undefined;
  /* Undefined when neither the statement nor the taxpayer gives a count: Form 8949 then asks. */
  shares: number | undefined;
  /* Box 1e, else the basis the taxpayer states for a blank one. */
  basis: number | undefined;
}

export const near = (left: number, right: number, tolerance: number) =>
  Math.abs(left - right) <= tolerance;

/* "91.207 sh SAMPLE INC": box 1a can print the count itself, and Form 8949 then asks for none. */
const printedCount = (description: string): number | undefined =>
  printsShareCount(description) ? parseFloat(description.replaceAll(",", "")) : undefined;

export function salesOnFile(facts: readonly FactRow[], valueOf: ValueOf): Map<string, SaleOnFile> {
  const stated = (key: string) => {
    const value = valueOf(key);
    return typeof value === "number" ? value : undefined;
  };
  const sales = facts
    .filter((fact) => isTradeFact(fact as TaxFactRow))
    .map(({ key, value }): SaleOnFile => {
      const trade = value as TradeFactValue;
      return {
        key,
        trade,
        ...saleDates(trade.dateAcquired, trade.dateSold),
        shares: trade.quantity ?? stated(`${key}.quantity`) ?? printedCount(trade.description),
        basis: trade.costBasis ?? stated(`${key}.reported_basis`),
      };
    });
  return new Map(sales.map((sale) => [sale.key, sale]));
}

/*
 * The broker's date acquired is the purchase, a day or so before it, or the day
 * the shares reached the account. A date a month later or a week earlier is
 * another purchase: two purchases of one offering can have the same price, so the
 * cost alone does not show that the wrong form is named. "VARIOUS" or a blank
 * date shows nothing.
 */
const MOST_DAYS_EARLY = 5;

export function fitsDates(exercised: string, sold: string, acquired: string | undefined): boolean {
  if (acquired === undefined) return sold >= exercised;
  return (
    daysBetween(acquired, exercised) <= MOST_DAYS_EARLY && fullMonthsHeld(exercised, acquired) <= 0
  );
}

/* A company's name as brokers print it: capitals, no punctuation, the short form of its last word. */
const SHORT_FORMS: Record<string, string> = {
  COMPANY: "CO",
  CORPORATION: "CORP",
  INCORPORATED: "INC",
  LIMITED: "LTD",
};
const nameWords = (name: string): string => {
  const words = name
    .toUpperCase()
    .replace(/[.,']/g, "")
    .split(/[^A-Z0-9&]+/)
    .filter((word) => word !== "")
    .map((word) => SHORT_FORMS[word] ?? word);
  return ` ${words.join(" ")} `;
};

/* Whether box 1a names the company of a Form 3922: "BRIGHTWATER INSTRUMENTS INC COM". */
const isStockOf = (employerName: string, { trade }: SaleOnFile): boolean =>
  nameWords(trade.description).includes(nameWords(employerName));

/*
 * A sale that no answer names, bought at the purchase's price a share on its
 * date, or on a date that fits it when box 1a names the company: a "none were
 * sold" is then wrong. The next price step is a cent.
 */
const PRICE_TOLERANCE = 0.015;

export function isUnnamedSaleOf({ form }: EsppPurchase, sale: SaleOnFile): boolean {
  const { acquired, sold, shares, basis } = sale;
  const exercised = printedDateIso(form.box2);
  if (acquired === undefined || sold === undefined || exercised === undefined) return false;
  if (!shares || basis === undefined || !near(basis / shares, form.box5, PRICE_TOLERANCE)) {
    return false;
  }
  return (
    acquired === exercised ||
    (fitsDates(exercised, sold, acquired) && isStockOf(form.employerName, sale))
  );
}
