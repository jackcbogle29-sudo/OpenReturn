/* What last year's return takes from its documents: the payers, the sales and the totals. */

import {
  basisOf,
  getDependentCareProviderFacts,
  getDividendFacts,
  getGamblingWinningsFacts,
  getGovernmentPaymentsFacts,
  getInterestFacts,
  getMiscIncomeFacts,
  getNonemployeeCompensationFacts,
  getPaymentTransactionsFacts,
  getRetirementDistributionFacts,
  getSocialSecurityFacts,
  getTradeFacts,
  getW2Facts,
  isEmployerPlanDistribution,
  readK1Facts,
  type K1FactValue,
  type RetirementDistributionFactValue,
  type TradeFact,
  type TradeFactValue,
  type W2FactValue,
} from "../../../src/facts/index.js";
import { roundDollars, sum } from "../../../src/money.js";
import { makeFactsView } from "../../../src/types.js";
import { maskTin } from "../documents/printing.js";

/* A fact of a 2024 document, keyed as the engine keys this year's. */
export type DocumentFact = readonly [category: string, key: string, value: unknown];

/* A payer and what it paid: with cents in a document, in whole dollars on the return. */
export interface Payer2024 {
  name: string;
  amount: number;
  ein?: string;
}

/* A box of Form 8949, or the Schedule D line for sales that need no Form 8949. */
export type SaleBox = "A" | "B" | "C" | "D" | "E" | "F" | "1a" | "8a";

/* A sale, with the cents of its document. */
export interface Sale2024 {
  trade: TradeFactValue;
  cost: number;
}

export interface Documents2024 {
  w2s: W2FactValue[];
  retirement: RetirementDistributionFactValue[];
  interest: Payer2024[];
  dividends: Payer2024[];
  childcare: Payer2024[];
  trades: TradeFact[];
  /* "form.line" → the amount that the documents make, for a line that prints it as it is. */
  totals: Map<string, number>;
  /* The same for the lines of the prior-year facts, where an amount may also have no document. */
  sums: Record<DocumentLine, number>;
}

/* Form 1040 lines that add up documents, and Form 540 line 71. */
export type DocumentLine =
  | "line1z"
  | "line2a"
  | "line2b"
  | "line3a"
  | "line3b"
  | "line4b"
  | "line5b"
  | "line6a"
  | "line25d"
  | "caLine71";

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
    const sale = { trade, cost: basisOf(fact) ?? 0 };
    sales.set(box, [...(sales.get(box) ?? []), sale]);
  }
  return sales;
}

/*
 * "Include cents when adding the amounts and round off only the total" (Form 1040
 * instructions, Rounding Off to Whole Dollars): a total can be a dollar off its printed rows.
 */
const total = (...amounts: unknown[]): number => roundDollars(sum(...amounts));

/* Form 8949 columns (d), (e), (g) and (h) of one sale, or of several added up. */
export function columnsOf(sales: Sale2024[]) {
  const proceeds = total(...sales.map(({ trade }) => trade.proceeds));
  const cost = total(...sales.map((sale) => sale.cost));
  const adjustment = total(...sales.map(({ trade }) => trade.adjustmentAmount));
  return { proceeds, cost, adjustment, gain: proceeds - cost + adjustment };
}

/* The boxes of a Schedule K-1 for interest, ordinary dividends and qualified dividends. */
const K1_BOXES: Partial<Record<K1FactValue["form"], [string, string, string]>> = {
  "1065": ["5", "6a", "6b"],
  "1120-S": ["4", "5a", "5b"],
  "1041": ["1", "2a", "2b"],
};

/* Schedule B lists a K-1's interest and dividends in rows of their own. */
function k1Rows({ form, entityName, boxes }: K1FactValue) {
  const [interest, dividends, qualified] = (K1_BOXES[form] ?? []).map((box) =>
    sum(...boxes.filter((entry) => entry.box === box).map(({ amount }) => amount)),
  );
  return { payerName: `From K-1: ${entityName}`, interest, dividends, qualified };
}

const inCalifornia = (state: string | undefined, amount: number | undefined) =>
  state?.startsWith("CA") ? amount : undefined;

export function readDocuments(documents: readonly DocumentFact[]): Documents2024 {
  const rows = documents.map(([category, key, value]) => {
    const unused = { id: key, userId: "", sourceNote: null, createdAt: "" };
    return { ...unused, taxYear: 2024, category, key, value };
  });
  const facts = makeFactsView(rows);
  const w2s = getW2Facts(facts).map((fact) => fact.w2);
  const retirement = getRetirementDistributionFacts(facts).map((fact) => fact.distribution);
  const interest = getInterestFacts(facts).map((fact) => fact.interest);
  const dividends = getDividendFacts(facts).map((fact) => fact.dividends);
  const benefits = getSocialSecurityFacts(facts);
  const k1s = readK1Facts(rows).k1s.map(({ value }) => k1Rows(value));
  const misc = getMiscIncomeFacts(facts).map((fact) => fact.misc);
  const nonemployee = getNonemployeeCompensationFacts(rows).map(({ value }) => value);
  const government = getGovernmentPaymentsFacts(rows);
  const cards = getPaymentTransactionsFacts(rows).map(({ value }) => value);
  const winnings = getGamblingWinningsFacts(rows);

  const paid = (payers: Payer2024[]) => payers.filter((payer) => payer.amount > 0);
  const interestRows = paid([
    ...interest.map((row) => ({ name: row.payerName, amount: sum(row.box1, row.box3) })),
    ...k1s.map((row) => ({ name: row.payerName, amount: row.interest ?? 0 })),
  ]);
  const dividendRows = paid([
    ...dividends.map((row) => ({ name: row.payerName, amount: row.box1a ?? 0 })),
    ...k1s.map((row) => ({ name: row.payerName, amount: row.dividends ?? 0 })),
  ]);
  const taxable = (isPlan: boolean) =>
    total(
      ...retirement
        .filter((row) => isEmployerPlanDistribution(row) === isPlan)
        .map((row) => row.box2a ?? row.box1),
    );
  const forms1099 = [
    ...[...interest, ...dividends, ...retirement, ...misc],
    ...[...nonemployee, ...government, ...cards],
  ];
  const totals = {
    "form1040.line1a": total(...w2s.map((row) => row.box1)),
    "form1040.line2a": total(
      ...interest.map((row) => row.box8),
      ...dividends.map((row) => row.box12),
    ),
    "form1040.line3a": total(
      ...dividends.map((row) => row.box1b),
      ...k1s.map((row) => row.qualified),
    ),
    "form1040.line6a": total(...benefits.map((row) => row.box5)),
    "form1040.line25a": total(...w2s.map((row) => row.box2)),
    "form1040.line25b": total(
      ...forms1099.map((row) => row.box4),
      ...benefits.map((row) => row.box6),
    ),
    "scheduleD.line13": total(...dividends.map((row) => row.box2a)),
    "form8959.line1": total(...w2s.map((row) => row.box5)),
    "form8959.line19": total(...w2s.map((row) => row.box6)),
  };
  return {
    w2s,
    retirement,
    interest: interestRows,
    dividends: dividendRows,
    childcare: paid(
      getDependentCareProviderFacts(rows).map(({ provider: { name, amountPaid } }) => ({
        name,
        amount: amountPaid ?? 0,
      })),
    ),
    trades: getTradeFacts(facts),
    totals: new Map(Object.entries(totals)),
    sums: {
      line1z: totals["form1040.line1a"],
      line2a: totals["form1040.line2a"],
      line2b: sumOf(interestRows),
      line3a: totals["form1040.line3a"],
      line3b: sumOf(dividendRows),
      line4b: taxable(false),
      line5b: taxable(true),
      line6a: totals["form1040.line6a"],
      line25d: total(
        totals["form1040.line25a"],
        totals["form1040.line25b"],
        ...winnings.map((row) => row.box4),
      ),
      caLine71: total(
        ...w2s.map((row) => inCalifornia(row.box15, row.box17)),
        ...interest.map((row) => inCalifornia(row.box15, row.box17)),
        ...dividends.map((row) => inCalifornia(row.box14, row.box16)),
        ...retirement.map((row) => inCalifornia(row.box15, row.box14)),
        ...misc.map((row) => inCalifornia(row.box17, row.box16)),
        ...nonemployee.map((row) => inCalifornia(row.box6, row.box5)),
        ...government.map((row) => inCalifornia(row.box10a, row.box11)),
        ...winnings.map((row) => inCalifornia(row.box13, row.box15)),
      ),
    },
  };
}

export const sumOf = (payers: ReadonlyArray<{ amount: number }>): number =>
  total(...payers.map((payer) => payer.amount));

/*
 * Schedule B is filed for interest or dividends of more than $1,500, or for a
 * foreign account. It then lists both.
 */
export const filesScheduleB = (documents: Documents2024, foreignAccount?: string): boolean =>
  foreignAccount !== undefined ||
  [documents.interest, documents.dividends].some((payers) => sumOf(payers) > 1500);

/*
 * The payers that the return names, in the order it prints them: the lists of
 * PriorYearRecurringSources. It names employers and pension payers only where
 * the packet holds copies of their forms, and a preparer's copies mask the numbers.
 */
export function payers2024(
  documents: Documents2024,
  { foreignAccount, copies }: { foreignAccount?: string; copies?: "plain" | "masked" } = {},
) {
  const listed = filesScheduleB(documents, foreignAccount);
  const printed = (payers: Payer2024[]) =>
    payers.map((payer) => ({ ...payer, amount: roundDollars(payer.amount) }));
  const number = (tin?: string) => (tin && copies === "masked" ? maskTin(tin) : tin);
  return {
    interestPayers: listed ? printed(documents.interest) : [],
    dividendPayers: listed ? printed(documents.dividends) : [],
    childcareProviders: printed(documents.childcare),
    w2Employers: (copies ? documents.w2s : []).map((row): Payer2024 => ({
      name: row.employerName,
      ein: number(row.employerEin),
      amount: roundDollars(row.box1),
    })),
    retirementPayers: (copies ? documents.retirement : []).map((row): Payer2024 => ({
      name: row.payerName,
      ein: number(row.payerTin),
      amount: roundDollars(row.box1),
    })),
  };
}
