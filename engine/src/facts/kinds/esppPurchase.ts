/*
 * Form 3922, Transfer of Stock Acquired Through an Employee Stock Purchase Plan
 * Under Section 423(c): one form for each purchase. The purchase is not taxed;
 * the sale is (engine/src/espp/). The buyer's answers sit under their own
 * "espp." keys, since the form does not say what happened to the shares.
 */

import type { TaxFactRow } from "../rows.js";

export interface EsppPurchaseFactValue {
  /* The corporation whose stock was bought. */
  employerName: string;
  employerTin?: string;
  box1: string; // Date option granted, MM/DD/YYYY
  box2: string; // Date option exercised, MM/DD/YYYY
  box3: number; // Fair market value per share on grant date
  box4: number; // Fair market value per share on exercise date
  box5: number; // Exercise price paid per share
  box6: number; // No. of shares transferred
  box7?: string; // Date legal title transferred, MM/DD/YYYY: recorded, not read (espp-1)
  /* Exercise price per share as if exercised on the box 1 date; blank when that price was fixed then. */
  box8?: number;
}

const ESPP_CATEGORY = "other";
const ESPP_KEY_RE = /^employer\.([^.]+)\.espp_purchase\.[^.]+$/;

/*
 * One key for each purchase: the employer, then the box 2 and box 1 dates as
 * YYYY-MM-DD. Two offerings can end on one day, so box 2 alone is not enough.
 */
export function makeEsppPurchaseFactKey(
  employerSlug: string,
  exerciseDate: string,
  grantDate: string,
): string {
  return `employer.${employerSlug}.espp_purchase.${exerciseDate}-granted-${grantDate}`;
}

export interface EsppPurchase {
  key: string;
  employerSlug: string;
  form: EsppPurchaseFactValue;
}

export function isEsppPurchaseFact(fact: Pick<TaxFactRow, "key" | "category">): boolean {
  return fact.category === ESPP_CATEGORY && ESPP_KEY_RE.test(fact.key);
}

/* A null takes back a form recorded by mistake: a fact is replaced, never deleted. */
export function getEsppPurchases(
  facts: ReadonlyArray<Pick<TaxFactRow, "key" | "category" | "value">>,
): EsppPurchase[] {
  return facts
    .filter((fact) => isEsppPurchaseFact(fact) && fact.value !== null)
    .map((fact) => ({
      key: fact.key,
      employerSlug: ESPP_KEY_RE.exec(fact.key)![1]!,
      form: fact.value as EsppPurchaseFactValue,
    }));
}

/* What happened in the tax year to the shares of one Form 3922. */
export interface EsppSalesFactValue {
  /* Each sale of these shares, by its Form 1099-B fact key; empty when none were sold. */
  sales: Array<{
    tradeKey: string;
    /* The shares of this purchase in the sale, as the broker counts them. */
    shares: number;
    /* 10 when a 10-for-1 split came between the purchase and the sale; absent: no split. */
    splitRatio?: number;
  }>;
  /* A gift, a transfer to someone other than the spouse, or the buyer's death while owning shares. */
  otherDisposition: boolean;
}

const SALES_KEY_START = "espp.sales.";
const INCOME_IN_W2_KEY_START = "espp.income_in_w2.";
export const ESPP_SALES_CATEGORY = "capital_gains";

export const makeEsppSalesFactKey = (purchaseKey: string): string =>
  `${SALES_KEY_START}${purchaseKey}`;

/* How much of the W-2 box 1 wages from this employer is income from selling plan shares (a number). */
export const makeEsppIncomeInW2FactKey = (employerSlug: string): string =>
  `${INCOME_IN_W2_KEY_START}${employerSlug}`;

export const isEsppIncomeInW2Key = (key: string): boolean => key.startsWith(INCOME_IN_W2_KEY_START);

export const isEsppAnswerKey = (key: string): boolean =>
  key.startsWith(SALES_KEY_START) || isEsppIncomeInW2Key(key);

const isAbove0 = (value: unknown): boolean => typeof value === "number" && value > 0;

/* The recorded answer, or undefined when it is missing or not in this shape: the engine then asks. */
export function readEsppSales(value: unknown): EsppSalesFactValue | undefined {
  const answer = value as Partial<EsppSalesFactValue> | null | undefined;
  if (typeof answer?.otherDisposition !== "boolean" || !Array.isArray(answer.sales)) {
    return undefined;
  }
  const readable = answer.sales.every(
    (sale) =>
      typeof sale?.tradeKey === "string" &&
      isAbove0(sale.shares) &&
      (sale.splitRatio === undefined || isAbove0(sale.splitRatio)),
  );
  return readable ? (answer as EsppSalesFactValue) : undefined;
}
