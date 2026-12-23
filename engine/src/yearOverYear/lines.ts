/*
 * The lines of last year's return that should come back: one row for each rule.
 * A rule asks about a fall, never about a rise: a rise is on a document already.
 * Gains, unemployment and one-time credits have no rule, because nothing says
 * they come back.
 */

import {
  getEducationCreditStudentFacts,
  getEstimatedTaxPaymentFacts,
  hsaKeysFor,
  isForm1098TFactKey,
  isStudentLoanInterestFactKey,
  makeTraditionalIraFactKey,
  MORTGAGE_KEYS,
  type TraditionalIraFactValue,
} from "../facts/index.js";
import { sum, sumOrBlank } from "../money.js";
import {
  changeOf,
  dollars,
  TAX_ON_A_DOLLAR,
  type Change,
  type ExpectedSource,
  type PayerList,
  type SourceFamily,
  type YearOverYear,
} from "./types.js";
import { dropped, namedIncome, type Drop, type LastYear, type ThisYear } from "./views.js";

interface LineRule {
  title: string;
  /* The question, after both years' amounts. */
  asks: string;
  prior: (last: LastYear) => number | undefined;
  current: (now: ThisYear) => number | undefined;
  /* How far the line must fall to be asked: GONE unless stated. */
  drop?: Drop;
  /* Dollars of tax for a dollar of the line: 1 for a payment or a credit. */
  weight?: number;
  /* What this year should show, when that is not last year's amount. */
  expected?: (last: LastYear, now: ThisYear) => number | undefined;
  /* The taxpayer settled it: a 0 is stated, or the document is on file. */
  settledBy?: (now: ThisYear) => boolean;
  /* A source that is gone, or another change, explains the fall and has its own question. */
  coveredBy?: readonly string[];
  /*
   * Who pays the line. When last year's return names them, sources.ts asks by payer
   * and the rule does not run, unless a payer that is in can have a second form missing.
   */
  payers?: { list: PayerList; family: SourceFamily; asksWhenNamed?: true };
}

/* The whole amount is gone, and it was worth asking about: $500 is $165 to $230 of tax. */
const GONE: Drop = { share: 1, floor: 500 };
/* Short-term interest rates fell about a fifth from 2024 to 2025: half is a missing account. */
export const HALVED: Drop = { share: 0.5, floor: 300 };

const REAL_ESTATE_TAX = "state_local_tax.real_estate";
const WAGES_AND_PENSIONS = ["form-1040.line.1z", "form-1040.line.4b", "form-1040.line.5b"];

/* This year's wages and pensions at last year's rate, so a lower wage is not a fall. */
function withheldAtLastYearsRate({ lines }: LastYear, now: ThisYear): number | undefined {
  const paidLastYear = sum(lines.line1z, lines.line4b, lines.line5b);
  if (!lines.line25d || paidLastYear <= 0) return undefined;
  return (lines.line25d / paidLastYear) * sum(...WAGES_AND_PENSIONS.map(now.line));
}

const statesIraContribution = (now: ThisYear): boolean =>
  (["taxpayer", "spouse"] as const).some((owner) => {
    const ira = now.fact(makeTraditionalIraFactKey(owner)) as TraditionalIraFactValue | undefined;
    return ira?.contributions !== undefined;
  });

export const LINE_RULES: Readonly<Record<`line.${string}`, LineRule>> = {
  "line.wages": {
    title: "Wages",
    asks: "Is a W-2 still missing, did a job end, or did the pay fall?",
    /* Pay with stock vests moves 10% to 20% a year. A second earner is more. */
    drop: { share: 0.2, floor: 5000 },
    prior: ({ lines }) => lines.line1z,
    current: (now) => now.line("form-1040.line.1z"),
    coveredBy: ["wages"],
    payers: { list: "w2Employers", family: "wages" },
  },
  "line.interest": {
    title: "Taxable interest",
    asks: "Is a Form 1099-INT still missing, or was an account closed?",
    drop: HALVED,
    prior: ({ lines }) => lines.line2b,
    current: (now) => now.line("form-1040.line.2b"),
    coveredBy: ["investment", "k1"],
    payers: { list: "interestPayers", family: "investment" },
  },
  "line.dividends": {
    title: "Dividends",
    asks: "Is a Form 1099-DIV still missing, or was an account closed or sold?",
    drop: HALVED,
    prior: ({ lines }) => lines.line3b,
    current: (now) => now.line("form-1040.line.3b"),
    coveredBy: ["investment", "k1"],
    payers: { list: "dividendPayers", family: "investment" },
  },
  "line.tax_exempt_interest": {
    title: "Tax-exempt interest",
    asks: "Do you still own the bonds or the fund that paid it?",
    prior: ({ lines }) => lines.line2a,
    current: (now) => now.line("form-1040.line.2a"),
    /* One form reports both kinds. */
    coveredBy: ["investment", "k1", "line.interest", "line.dividends"],
  },
  "line.ira": {
    title: "Money taken out of IRAs",
    asks: "Did you take less out (some is required each year from age 73), or is a Form 1099-R still missing?",
    /* A withdrawal is a choice, so less is ordinary. Half may be a second form from the same custodian. */
    drop: { share: 0.5, floor: 500 },
    prior: ({ lines }) => lines.line4b,
    current: (now) => now.line("form-1040.line.4a") ?? now.line("form-1040.line.4b"),
    coveredBy: ["retirement"],
    payers: { list: "retirementPayers", family: "retirement", asksWhenNamed: true },
  },
  "line.pension": {
    title: "Pensions and annuities",
    asks: "Is a Form 1099-R still missing, or did the payments end?",
    drop: { share: 0.25, floor: 1000 },
    prior: ({ lines }) => lines.line5b,
    current: (now) => now.line("form-1040.line.5a") ?? now.line("form-1040.line.5b"),
    coveredBy: ["retirement"],
    payers: { list: "retirementPayers", family: "retirement", asksWhenNamed: true },
  },
  "line.social_security": {
    title: "Social Security benefits",
    asks: "Is a Form SSA-1099 still missing?",
    /* Benefits rise each year. */
    drop: { share: 0.1, floor: 1000 },
    /* A copy that shows only the taxable part still gives a floor. */
    prior: ({ lines }) => lines.line6a ?? lines.line6b,
    current: (now) => now.line("form-1040.line.6a"),
  },
  "line.alimony_received": {
    title: "Alimony received",
    asks: "Did it end?",
    prior: ({ schedule1 }) => schedule1.line2a,
    current: (now) => now.line("schedule-1.0.line.2a"),
  },
  "line.other_income": {
    title: "Other income",
    asks: "Did you have any income like it again?",
    prior: ({ schedule1 }) => schedule1.line8z,
    current: (now) => now.line("schedule-1.0.line.9"),
  },
  "line.farm": {
    title: "Farm income or loss",
    asks: "Did you still farm in 2025?",
    prior: ({ schedule1 }) => schedule1.line6,
    current: (now) => now.line("schedule-1.0.line.6"),
  },
  "line.hsa": {
    title: "Health savings account deduction",
    asks: "Did you put money in outside of payroll, or will you by April 15?",
    prior: ({ schedule1 }) => schedule1.line13,
    current: (now) => now.line("schedule-1.1.line.13"),
    settledBy: (now) =>
      now.stated(hsaKeysFor("taxpayer").ownContributions, hsaKeysFor("spouse").ownContributions),
  },
  "line.ira_deduction": {
    title: "IRA deduction",
    asks: "Did you put money in an IRA, or will you by April 15?",
    prior: ({ schedule1 }) => schedule1.line20,
    current: (now) => now.line("schedule-1.1.line.20"),
    settledBy: statesIraContribution,
  },
  "line.se_plan": {
    title: "SEP, SIMPLE or solo 401(k) deduction",
    asks: "Did you put money in, or will you before the return is due?",
    prior: ({ schedule1 }) => schedule1.line16,
    current: (now) => now.line("schedule-1.1.line.16"),
    coveredBy: ["business", "k1"],
  },
  "line.se_health": {
    title: "Self-employed health insurance",
    asks: "Did you pay for your own health insurance?",
    prior: ({ schedule1 }) => schedule1.line17,
    current: (now) => now.line("schedule-1.1.line.17"),
    coveredBy: ["business", "k1"],
  },
  "line.student_loan": {
    title: "Student loan interest",
    asks: "Did you pay any?",
    prior: ({ schedule1 }) => schedule1.line21,
    current: (now) => now.line("schedule-1.1.line.21"),
    /* Income alone can end the deduction. */
    settledBy: ({ scenario }) =>
      scenario.facts.some(({ key }) => isStudentLoanInterestFactKey(key)),
  },
  "line.alimony_paid": {
    title: "Alimony paid",
    asks: "Did it end?",
    prior: ({ schedule1 }) => schedule1.line19a,
    current: (now) => now.line("schedule-1.1.line.19a"),
  },
  "line.mortgage_interest": {
    title: "Home mortgage interest",
    asks: "Was the loan sold or refinanced, so that a second Form 1098 is missing?",
    /* An ordinary payoff lowers it 2% to 5% a year. */
    drop: { share: 0.25, floor: 1000 },
    prior: ({ scheduleA }) => scheduleA.line8a,
    current: ({ amount }) =>
      sumOrBlank(amount(MORTGAGE_KEYS.interestForm1098), amount(MORTGAGE_KEYS.interestNotForm1098)),
    settledBy: ({ amount }) => amount(MORTGAGE_KEYS.interestForm1098) === 0,
  },
  "line.real_estate_tax": {
    title: "Property tax",
    asks: "Is one of the two installments missing?",
    drop: { share: 0.25, floor: 1000 },
    prior: ({ scheduleA }) => scheduleA.line5b,
    current: ({ amount }) => amount(REAL_ESTATE_TAX),
    settledBy: ({ amount }) => amount(REAL_ESTATE_TAX) === 0,
  },
  "line.gifts_cash": {
    title: "Gifts to charity by cash, check or card",
    asks: "Did you give any?",
    prior: ({ scheduleA }) => scheduleA.line11,
    current: ({ amount }) => amount("charitable.cash"),
    settledBy: ({ stated }) => stated("charitable.cash", "charitable.cash_to_other_organizations"),
  },
  "line.gifts_property": {
    title: "Gifts of property to charity",
    asks: "Did you give any clothes, household goods or stock?",
    prior: ({ scheduleA }) => scheduleA.line12,
    current: ({ amount }) => amount("charitable.noncash"),
    settledBy: ({ stated }) => stated("charitable.noncash", "charitable.noncash_gift."),
  },
  "line.education_credit": {
    title: "Education credits",
    asks: "Did anyone on the return go to college?",
    drop: { share: 1, floor: 100 },
    weight: 1,
    prior: ({ schedule3, lines }) => sumOrBlank(schedule3.line3, lines.line29),
    current: (now) => sumOrBlank(now.line("schedule-3.0.line.3"), now.line("form-1040.line.29")),
    settledBy: ({ scenario: { facts } }) =>
      getEducationCreditStudentFacts(facts).length > 0 ||
      facts.some(({ key }) => isForm1098TFactKey(key)),
  },
  "line.estimated_tax": {
    title: "Estimated tax payments",
    asks: "Did you make any payments that are not here yet?",
    /* Line 26 also holds the refund applied from the year before: that part alone varies. */
    drop: { share: 0.5, floor: 500 },
    weight: 1,
    prior: ({ lines }) => lines.line26,
    current: (now) => now.line("form-1040.line.26"),
    settledBy: ({ scenario }) => getEstimatedTaxPaymentFacts(scenario.facts).length > 0,
  },
  "line.withholding": {
    title: "Federal tax withheld",
    asks: "Is box 2 of each W-2 right, or did you have less withheld?",
    drop: { share: 1 / 3, floor: 2000 },
    weight: 1,
    prior: ({ lines }) => lines.line25d,
    expected: withheldAtLastYearsRate,
    current: (now) => now.line("form-1040.line.25d"),
    coveredBy: ["wages", "retirement", "line.wages", "line.ira", "line.pension"],
  },
};

export interface ComparedLines {
  changes: Change[];
  /* Income whose payer last year's return does not name, for the checklist. */
  unnamed: ExpectedSource[];
  table: YearOverYear["lines"];
}

/* The payers named pay nearly all of the line. Form 1040 names no employer, and Schedule B only above $1,500. */
function isNamed(last: LastYear, list: PayerList): boolean {
  const { named, whole } = namedIncome(last, list);
  return named > 0 && named >= 0.8 * whole;
}

/* covered: the kinds of source that are gone, and the changes already found, which explain a fall. */
export function compareLines(
  last: LastYear,
  now: ThisYear,
  covered: Iterable<string>,
): ComparedLines {
  const out: ComparedLines = { changes: [], unnamed: [], table: [] };
  const found = new Set(covered);
  const paid = (amount: number | null | undefined) => (amount ? dollars(amount) : "nothing");
  for (const [id, rule] of Object.entries(LINE_RULES)) {
    const { title, asks, drop = GONE, weight = TAX_ON_A_DOLLAR } = rule;
    const [prior, current] = [rule.prior(last) ?? null, rule.current(now) ?? null];
    const expected = rule.expected ? rule.expected(last, now) : prior;
    if (prior || current) out.table.push({ title, prior, current });
    const { payers } = rule;
    const named = payers !== undefined && isNamed(last, payers.list);
    if (!prior || !expected || (named && !payers.asksWhenNamed)) continue;

    const fell = dropped(expected, current ?? 0, drop);
    const isExplained = rule.settledBy?.(now) || rule.coveredBy?.some((cause) => found.has(cause));
    if (fell && isExplained) continue;
    if (payers && !named && Math.abs(prior) >= drop.floor) {
      const nobody = { name: null, matchedTo: null, why: null };
      const status = fell ? "waiting" : "in";
      out.unnamed.push({ id, family: payers.family, amount: prior, status, ...nobody });
    }
    if (!fell) continue;
    found.add(id);
    const [before, after] = [last.year, last.year + 1];
    const amounts = rule.expected
      ? `${paid(current)} in ${after}, where the ${before} rate gives ${paid(expected)}`
      : `${paid(prior)} in ${before}, ${paid(current)} in ${after}`;
    const stake = (Math.abs(expected) - Math.abs(current ?? 0)) * weight;
    out.changes.push(changeOf(id, `${title}: ${amounts}. ${asks}`, { prior, current, stake }));
  }
  return out;
}
