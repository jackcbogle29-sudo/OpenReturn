/* The 2024 documents behind last year's return: its payers, sales and totals. */

import {
  basisOf,
  getDividendFacts,
  getInterestFacts,
  getRetirementDistributionFacts,
  getSocialSecurityFacts,
  getTradeFacts,
  getW2Facts,
  type RetirementDistributionFactValue,
  type TradeFact,
  type TradeFactValue,
  type W2FactValue,
} from "../../../src/facts/index.js";
import { roundDollars, sum } from "../../../src/money.js";
import { makeFactsView } from "../../../src/types.js";

/* A fact of a 2024 document, keyed as the engine keys this year's. */
export type DocumentFact = readonly [category: string, key: string, value: unknown];

/* A payer as the return prints it. The amount is in whole dollars. */
export interface Payer2024 {
  name: string;
  amount: number;
  ein?: string;
}

/* A box of Form 8949, or the Schedule D line for sales that need no Form 8949. */
export type SaleBox = "A" | "B" | "C" | "D" | "E" | "F" | "1a" | "8a";

/* Form 8949 columns (d), (e), (g) and (h), in whole dollars. */
export interface Sale2024 {
  trade: TradeFactValue;
  proceeds: number;
  cost: number;
  adjustment: number;
  gain: number;
}

export interface Documents2024 {
  w2s: W2FactValue[];
  retirement: RetirementDistributionFactValue[];
  interest: Payer2024[];
  dividends: Payer2024[];
  trades: TradeFact[];
  /* "form.line" → the amount that the documents make. */
  totals: Map<string, number>;
}

export type Sales2024 = Map<SaleBox, Sale2024[]>;

/* The author names each sale's box by trade id, as a preparer decides it. */
export function groupSales(
  trades: TradeFact[],
  saleBoxes: Partial<Record<string, SaleBox>>,
): Sales2024 {
  const sales: Sales2024 = new Map();
  for (const fact of trades) {
    const { trade, tradeId } = fact;
    const box = saleBoxes[tradeId];
    if (box === undefined) throw new Error(`2024 sale ${tradeId} has no box in saleBoxes`);
    if (box.endsWith("a") && trade.adjustmentCode !== undefined) {
      throw new Error(`2024 sale ${tradeId} is adjusted: it goes on Form 8949, not on line ${box}`);
    }
    const proceeds = roundDollars(trade.proceeds);
    const cost = roundDollars(basisOf(fact) ?? 0);
    const adjustment = roundDollars(trade.adjustmentAmount ?? 0);
    const sale = { trade, proceeds, cost, adjustment, gain: proceeds - cost + adjustment };
    sales.set(box, [...(sales.get(box) ?? []), sale]);
  }
  return sales;
}

const total = (...amounts: unknown[]): number => roundDollars(sum(...amounts));

export function readDocuments(documents: readonly DocumentFact[]): Documents2024 {
  const facts = makeFactsView(
    documents.map(([category, key, value]) => {
      const unused = { id: key, userId: "", sourceNote: null, createdAt: "" };
      return { ...unused, taxYear: 2024, category, key, value };
    }),
  );
  const w2s = getW2Facts(facts).map((fact) => fact.w2);
  const retirement = getRetirementDistributionFacts(facts).map((fact) => fact.distribution);
  const interest = getInterestFacts(facts).map((fact) => fact.interest);
  const dividends = getDividendFacts(facts).map((fact) => fact.dividends);
  const benefits = getSocialSecurityFacts(facts);
  const paid = (payers: Payer2024[]) => payers.filter((payer) => payer.amount > 0);
  return {
    w2s,
    retirement,
    interest: paid(
      interest.map((row) => ({ name: row.payerName, amount: total(row.box1, row.box3) })),
    ),
    dividends: paid(dividends.map((row) => ({ name: row.payerName, amount: total(row.box1a) }))),
    trades: getTradeFacts(facts),
    totals: new Map([
      ["form1040.line1a", total(...w2s.map((row) => row.box1))],
      [
        "form1040.line2a",
        total(...interest.map((row) => row.box8), ...dividends.map((row) => row.box12)),
      ],
      ["form1040.line3a", total(...dividends.map((row) => row.box1b))],
      ["form1040.line6a", total(...benefits.map((row) => row.box5))],
      ["form1040.line25a", total(...w2s.map((row) => row.box2))],
      [
        "form1040.line25b",
        total(
          ...[...interest, ...dividends, ...retirement].map((row) => row.box4),
          ...benefits.map((row) => row.box6),
        ),
      ],
      ["scheduleD.line13", total(...dividends.map((row) => row.box2a))],
      ["form8959.line1", total(...w2s.map((row) => row.box5))],
      ["form8959.line19", total(...w2s.map((row) => row.box6))],
    ]),
  };
}

export const sumOf = (payers: ReadonlyArray<{ amount: number }>): number =>
  sum(...payers.map((payer) => payer.amount));

/* Schedule B is filed when interest or dividends are over $1,500, and then lists both. */
export const filesScheduleB = (documents: Documents2024): boolean =>
  [documents.interest, documents.dividends].some((payers) => sumOf(payers) > 1500);

/*
 * The payers that the packet prints, in the order it prints them: the
 * PriorYearRecurringSources rows. Employers and pension payers are printed only
 * on a preparer's summary page.
 */
export function payers2024(documents: Documents2024, preparerPacket: boolean) {
  const listed = filesScheduleB(documents);
  return {
    interestPayers: listed ? documents.interest : [],
    dividendPayers: listed ? documents.dividends : [],
    w2Employers: (preparerPacket ? documents.w2s : []).map((row): Payer2024 => ({
      name: row.employerName,
      ein: row.employerEin,
      amount: roundDollars(row.box1),
    })),
    retirementPayers: (preparerPacket ? documents.retirement : []).map((row): Payer2024 => ({
      name: row.payerName,
      ein: row.payerTin,
      amount: roundDollars(row.box1),
    })),
  };
}
