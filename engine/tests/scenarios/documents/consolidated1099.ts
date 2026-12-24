/*
 * What a broker's consolidated Form 1099 holds: one value, printed by two
 * layouts (consolidatedColumns.ts, consolidatedLedger.ts). The box captions
 * are those of the 2025 Forms 1099-DIV, 1099-INT and 1099-B. A composite
 * statement keeps them (IRS Publication 1179, "Composite substitute
 * statements"), and lists the sales in four groups by term and by basis
 * reported, each with its own total.
 */

import type { DividendFactValue, InterestFactValue } from "../../../src/facts/index.js";
import { sum } from "../../../src/money.js";
import type { Part } from "./brokerPages.js";
import type { BrokerSale, Printed } from "./brokerSales.js";

export type BrokerBox = "partI.boxA" | "partI.boxB" | "partII.boxD" | "partII.boxE";

/* A payment on the detail pages. The payments of a form add up to its boxes. */
export interface Payment<Kind> {
  date: string;
  description: string;
  cusip?: string;
  kind: Kind;
  amount: number;
}

type FormBoxes<Form> = Omit<Form, "payerName" | "payerTin" | "foreignCurrency">;

export interface ConsolidatedValue {
  payerName: string;
  payerTin: string;
  accountNumber: string;
  corrected?: boolean;
  dividends?: FormBoxes<DividendFactValue>;
  /* Box 8 of Form 1099-DIV, which the dividend fact does not hold. */
  dividendForeignCountry?: string;
  dividendPayments?: Array<Payment<DividendKind>>;
  interest?: FormBoxes<InterestFactValue>;
  interestPayments?: Array<Payment<InterestKind>>;
  sales?: Array<BrokerSale<BrokerBox>>;
}

type DividendBox = keyof FormBoxes<DividendFactValue>;
type InterestBox = keyof FormBoxes<InterestFactValue>;

/* The name of each kind of payment, and the boxes that it counts in. */
export const DIVIDEND_KINDS = {
  qualified: ["Qualified dividend", ["box1a", "box1b"]],
  nonqualified: ["Nonqualified dividend", ["box1a"]],
  section199A: ["Section 199A dividend", ["box1a", "box5"]],
  capitalGain: ["Long-term gain distribution", ["box2a"]],
  nondividend: ["Nondividend distribution", ["box3"]],
  exemptInterest: ["Exempt-interest dividend", ["box12"]],
  foreignTax: ["Foreign tax paid", ["box7"]],
} as const satisfies Record<string, readonly [string, readonly DividendBox[]]>;

export const INTEREST_KINDS = {
  interest: ["Interest", ["box1"]],
  treasury: ["U.S. Treasury interest", ["box3"]],
  taxExempt: ["Tax-exempt interest", ["box8"]],
  foreignTax: ["Foreign tax paid", ["box6"]],
} as const satisfies Record<string, readonly [string, readonly InterestBox[]]>;

export type DividendKind = keyof typeof DIVIDEND_KINDS;
export type InterestKind = keyof typeof INTEREST_KINDS;

/* A box of the summary. No key: the fact kinds do not hold the box. */
type BoxCaption<Box> = [number: string, caption: string, key?: Box, text?: "text"];

const DIVIDEND_CAPTIONS: Array<BoxCaption<DividendBox>> = [
  ["1a", "Total ordinary dividends", "box1a"],
  ["1b", "Qualified dividends", "box1b"],
  ["2a", "Total capital gain distributions", "box2a"],
  ["2b", "Unrecaptured Section 1250 gain", "box2b"],
  ["2c", "Section 1202 gain"],
  ["2d", "Collectibles (28%) gain", "box2d"],
  ["2e", "Section 897 ordinary dividends"],
  ["2f", "Section 897 capital gain"],
  ["3", "Nondividend distributions", "box3"],
  ["4", "Federal income tax withheld", "box4"],
  ["5", "Section 199A dividends", "box5"],
  ["6", "Investment expenses", "box6"],
  ["7", "Foreign tax paid", "box7"],
  ["8", "Foreign country or U.S. possession", undefined, "text"],
  ["9", "Cash liquidation distributions", "box9"],
  ["10", "Noncash liquidation distributions", "box10"],
  ["12", "Exempt-interest dividends", "box12"],
  ["13", "Specified private activity bond interest dividends", "box13"],
  ["14", "State", "box14", "text"],
  ["15", "State identification no.", "box15", "text"],
  ["16", "State tax withheld", "box16"],
];

const INTEREST_CAPTIONS: Array<BoxCaption<InterestBox>> = [
  ["1", "Interest income", "box1"],
  ["2", "Early withdrawal penalty", "box2"],
  ["3", "Interest on U.S. Savings Bonds and Treasury obligations", "box3"],
  ["4", "Federal income tax withheld", "box4"],
  ["5", "Investment expenses", "box5"],
  ["6", "Foreign tax paid", "box6"],
  ["7", "Foreign country or U.S. territory", "box7", "text"],
  ["8", "Tax-exempt interest", "box8"],
  ["9", "Specified private activity bond interest", "box9"],
  ["10", "Market discount", "box10"],
  ["11", "Bond premium", "box11"],
  ["12", "Bond premium on Treasury obligations", "box12"],
  ["13", "Bond premium on tax-exempt bond", "box13"],
  ["15", "State", "box15", "text"],
  ["16", "State identification no.", "box16", "text"],
  ["17", "State tax withheld", "box17"],
];

export interface BoxLine {
  number: string;
  caption: string;
  /** Undefined when the value has nothing for the box. */
  value?: Printed | Exclude<Part, string>;
  isText: boolean;
}

function boxLines<Box extends string>(
  captions: Array<BoxCaption<Box>>,
  form: Partial<Record<Box, unknown>> | undefined,
  path: string,
): BoxLine[] {
  return captions.map(([number, caption, key, text]) => {
    const held = key === undefined ? undefined : form?.[key];
    const field = `${path}.${key}`;
    return {
      number,
      caption,
      isText: text === "text",
      ...(typeof held === "number" && { value: { amount: held, field } }),
      ...(typeof held === "string" && { value: { text: held, field } }),
    };
  });
}

export function dividendLines(value: ConsolidatedValue): BoxLine[] {
  const country = value.dividendForeignCountry;
  return boxLines(DIVIDEND_CAPTIONS, value.dividends, "dividends").map((line) =>
    line.number === "8" && country !== undefined
      ? { ...line, value: { text: country, field: "dividendForeignCountry" } }
      : line,
  );
}

export const interestLines = (value: ConsolidatedValue): BoxLine[] =>
  boxLines(INTEREST_CAPTIONS, value.interest, "interest");

export interface PaymentRow {
  payment: Payment<string>;
  path: string;
  label: string;
}

type Kinds = Record<string, readonly [label: string, boxes: readonly string[]]>;

/* The payments of one form with their names and paths. Stops when they do not add up to the boxes. */
function paymentRows(
  payments: Array<Payment<string>> | undefined,
  kinds: Kinds,
  form: object | undefined,
  path: string,
): PaymentRow[] {
  if (payments === undefined) return [];
  const held = new Map<string, unknown>(Object.entries(form ?? {}));
  for (const box of new Set(Object.values(kinds).flatMap(([, boxes]) => boxes))) {
    const counted = payments.filter(({ kind }) => kinds[kind]![1].includes(box));
    const paid = sum(...counted.map(({ amount }) => amount));
    if (Math.abs(paid - sum(held.get(box))) > 0.005) {
      throw new Error(`${path} add up to ${paid.toFixed(2)} for ${box}, not ${held.get(box) ?? 0}`);
    }
  }
  return payments.map((payment, index) => ({
    payment,
    path: `${path}.${index}`,
    label: kinds[payment.kind]![0],
  }));
}

export const dividendPaymentRows = (value: ConsolidatedValue) =>
  paymentRows(value.dividendPayments, DIVIDEND_KINDS, value.dividends, "dividendPayments");

export const interestPaymentRows = (value: ConsolidatedValue) =>
  paymentRows(value.interestPayments, INTEREST_KINDS, value.interest, "interestPayments");

/* "Total qualified dividends": one for each kind that was paid. */
export function paymentTotals(
  rows: PaymentRow[],
  path: string,
): Array<Printed & { label: string }> {
  return [...new Set(rows.map((row) => row.payment.kind))].map((kind) => {
    const paid = rows.filter((row) => row.payment.kind === kind);
    return {
      label: `Total: ${paid[0]!.label}`,
      amount: Number(sum(...paid.map((row) => row.payment.amount)).toFixed(2)),
      field: `printed.${path}.${kind}`,
    };
  });
}

/* The day the statement was made. A corrected one comes a month later. */
export const statementDate = (value: ConsolidatedValue, taxYear: number): Part => ({
  text: `${value.corrected ? "03" : "02"}/17/${taxYear + 1}`,
  field: "printed.statementDate",
});

export const FURNISHED =
  "This is important tax information and is being furnished to the Internal Revenue Service. If you are required to file a return, a negligence penalty or other sanction may be imposed on you if this income is taxable and the IRS determines that it has not been reported.";

export const NOT_FURNISHED =
  "Gains, losses, totals, payment details and the stock plan supplement are not reported to the IRS. They are for your information.";
