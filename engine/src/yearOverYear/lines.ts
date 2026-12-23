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
import { formatDollars, sum, sumOrBlank } from "../money.js";
import {
  TAX_ON_A_DOLLAR,
  type Change,
  type ExpectedSource,
  type PayerList,
  type SourceFamily,
  type YearOverYear,
} from "./types.js";
import { dropped, payersNamed, type Drop, type LastYear, type ThisYear } from "./views.js";

interface LineRule {
  id: string;
  title: string;
  /* What the taxpayer is asked after the two amounts. */
  asks: string;
  /* How far the line must fall to be asked. */
  drop: Drop;
  /* Dollars of tax for a dollar of the line: 1 for a payment or a credit. */
  weight?: number;
  prior: (last: LastYear) => number | undefined;
  current: (now: ThisYear) => number | undefined;
  /* What this year should show, when that is not last year's amount. */
  expected?: (last: LastYear, now: ThisYear) => number | undefined;
  /* The taxpayer settled it: a 0 is stated, or the document is on file. */
  settledBy?: (now: ThisYear) => boolean;
  /* A source that is gone, or another change, explains the fall and has its own question. */
  coveredBy?: readonly string[];
  /* Runs only when last year's return does not name who paid: with names, sources.ts asks. */
  unnamed?: { list: PayerList; family: SourceFamily };
}

/* The whole amount is gone, and it was worth asking about: $500 is $165 to $230 of tax. */
const GONE: Drop = { share: 1, floor: 500 };

const REAL_ESTATE_TAX = "state_local_tax.real_estate";

/* This year's wages and pensions at last year's rate, so a lower wage is not a fall. */
function withheldAtLastYearsRate(last: LastYear, now: ThisYear): number | undefined {
  const { line1z, line4b, line5b, line25d } = last.form1040?.lines ?? {};
  const paidLastYear = sum(line1z, line4b, line5b);
  if (!line25d || paidLastYear <= 0) return undefined;
  const paid = sum(
    now.line("form-1040.line.1z"),
    now.line("form-1040.line.4b"),
    now.line("form-1040.line.5b"),
  );
  return (line25d / paidLastYear) * paid;
}

export const LINE_RULES: readonly LineRule[] = [
  {
    id: "line.wages",
    title: "Wages",
    asks: "Is a W-2 still missing, or did a job end or the pay fall?",
    /* Pay with stock vests moves 10% to 20% a year. A second earner is more. */
    drop: { share: 0.2, floor: 5000 },
    prior: (last) => last.form1040?.lines.line1z,
    current: (now) => now.line("form-1040.line.1z"),
    coveredBy: ["wages"],
    unnamed: { list: "w2Employers", family: "wages" },
  },
  {
    id: "line.interest",
    title: "Taxable interest",
    asks: "Is a Form 1099-INT missing, or was an account closed?",
    drop: { share: 0.5, floor: 300 },
    prior: (last) => last.form1040?.lines.line2b,
    current: (now) => now.line("form-1040.line.2b"),
    coveredBy: ["investment", "k1"],
    unnamed: { list: "interestPayers", family: "investment" },
  },
  {
    id: "line.dividends",
    title: "Ordinary dividends",
    asks: "Is a Form 1099-DIV missing, or was an account closed or sold?",
    drop: { share: 0.5, floor: 300 },
    prior: (last) => last.form1040?.lines.line3b,
    current: (now) => now.line("form-1040.line.3b"),
    coveredBy: ["investment", "k1"],
    unnamed: { list: "dividendPayers", family: "investment" },
  },
  {
    id: "line.tax_exempt_interest",
    title: "Tax-exempt interest",
    asks: "Do you still own the bonds or the fund? California taxes other states' bonds.",
    drop: GONE,
    prior: (last) => last.form1040?.lines.line2a,
    current: (now) => now.line("form-1040.line.2a"),
    /* One form reports both kinds. */
    coveredBy: ["investment", "k1", "line.interest", "line.dividends"],
  },
  {
    id: "line.ira",
    title: "IRA distributions",
    asks: "Did you take money out of an IRA? From age 73 a yearly withdrawal is required.",
    drop: GONE,
    prior: (last) => last.form1040?.lines.line4b,
    current: (now) => sumOrBlank(now.line("form-1040.line.4a"), now.line("form-1040.line.4b")),
    coveredBy: ["retirement"],
    unnamed: { list: "retirementPayers", family: "retirement" },
  },
  {
    id: "line.pension",
    title: "Pensions and annuities",
    asks: "Is a Form 1099-R missing, or did the payments end?",
    drop: { share: 0.25, floor: 1000 },
    prior: (last) => last.form1040?.lines.line5b,
    current: (now) => now.line("form-1040.line.5a") ?? now.line("form-1040.line.5b"),
    coveredBy: ["retirement"],
    unnamed: { list: "retirementPayers", family: "retirement" },
  },
  {
    id: "line.social_security",
    title: "Social Security benefits",
    asks: "Is a Form SSA-1099 missing? Benefits rise each year.",
    drop: { share: 0.1, floor: 1000 },
    /* A copy that shows only the taxable part still gives a floor. */
    prior: (last) => last.form1040?.lines.line6a ?? last.form1040?.lines.line6b,
    current: (now) => now.line("form-1040.line.6a"),
  },
  {
    id: "line.alimony_received",
    title: "Alimony received",
    asks: "Did it end?",
    drop: GONE,
    prior: (last) => last.schedule1?.line2a,
    current: (now) => now.line("schedule-1.0.line.2a"),
  },
  {
    id: "line.other_income",
    title: "Other income",
    asks: "Did you have any like it in 2025?",
    drop: GONE,
    prior: (last) => last.schedule1?.line8z,
    current: (now) => now.line("schedule-1.0.line.9"),
  },
  {
    id: "line.farm",
    title: "Farm income or loss",
    asks: "Did the farm go on in 2025?",
    drop: GONE,
    prior: (last) => last.schedule1?.line6,
    current: (now) => now.line("schedule-1.0.line.6"),
  },
  {
    id: "line.hsa",
    title: "Health savings account deduction",
    asks: "Did you put money in, outside of payroll? You can until April 15.",
    drop: GONE,
    prior: (last) => last.schedule1?.line13,
    current: (now) => now.line("schedule-1.1.line.13"),
    settledBy: (now) =>
      now.stated(hsaKeysFor("taxpayer").ownContributions, hsaKeysFor("spouse").ownContributions),
  },
  {
    id: "line.ira_deduction",
    title: "IRA deduction",
    asks: "Did you put money in an IRA for 2025? You can until April 15.",
    drop: GONE,
    prior: (last) => last.schedule1?.line20,
    current: (now) => now.line("schedule-1.1.line.20"),
    settledBy: (now) =>
      (["taxpayer", "spouse"] as const).some((owner) => {
        const ira = now.fact(makeTraditionalIraFactKey(owner)) as
          TraditionalIraFactValue | undefined;
        return ira?.contributions !== undefined;
      }),
  },
  {
    id: "line.se_plan",
    title: "SEP, SIMPLE or solo 401(k) deduction",
    asks: "Did you put money in for 2025? You can until the return is due.",
    drop: GONE,
    prior: (last) => last.schedule1?.line16,
    current: (now) => now.line("schedule-1.1.line.16"),
    coveredBy: ["business", "k1"],
  },
  {
    id: "line.se_health",
    title: "Self-employed health insurance",
    asks: "Did you pay for your own health insurance in 2025?",
    drop: GONE,
    prior: (last) => last.schedule1?.line17,
    current: (now) => now.line("schedule-1.1.line.17"),
    coveredBy: ["business", "k1"],
  },
  {
    id: "line.student_loan",
    title: "Student loan interest",
    asks: "Did you pay any in 2025?",
    drop: GONE,
    prior: (last) => last.schedule1?.line21,
    current: (now) => now.line("schedule-1.1.line.21"),
    /* Income alone can end the deduction. */
    settledBy: ({ scenario }) =>
      scenario.facts.some(({ key }) => isStudentLoanInterestFactKey(key)),
  },
  {
    id: "line.alimony_paid",
    title: "Alimony paid",
    asks: "Did it end?",
    drop: GONE,
    prior: (last) => last.schedule1?.line19a,
    current: (now) => now.line("schedule-1.1.line.19a"),
  },
  {
    id: "line.mortgage_interest",
    title: "Home mortgage interest",
    asks: "Was the loan sold or refinanced? Then a second Form 1098 is missing.",
    /* An ordinary payoff lowers it 2% to 5% a year. */
    drop: { share: 0.25, floor: 1000 },
    prior: (last) => last.scheduleA?.line8a,
    current: (now) =>
      sumOrBlank(
        now.amount(MORTGAGE_KEYS.interestForm1098),
        now.amount(MORTGAGE_KEYS.interestNotForm1098),
      ),
    settledBy: (now) => now.amount(MORTGAGE_KEYS.interestForm1098) === 0,
  },
  {
    id: "line.real_estate_tax",
    title: "Property tax",
    asks: "Is one of the two installments missing?",
    drop: { share: 0.25, floor: 1000 },
    prior: (last) => last.scheduleA?.line5b,
    current: (now) => now.amount(REAL_ESTATE_TAX),
    settledBy: (now) => now.amount(REAL_ESTATE_TAX) === 0,
  },
  {
    id: "line.gifts_cash",
    title: "Gifts to charity by cash, check or card",
    asks: "Did you give in 2025?",
    drop: GONE,
    prior: (last) => last.scheduleA?.line11,
    current: (now) => now.amount("charitable.cash"),
    settledBy: (now) => now.stated("charitable.cash", "charitable.cash_to_other_organizations"),
  },
  {
    id: "line.gifts_property",
    title: "Gifts of property to charity",
    asks: "Did you give clothes, household goods or stock in 2025?",
    drop: GONE,
    prior: (last) => last.scheduleA?.line12,
    current: (now) => now.amount("charitable.noncash"),
    settledBy: (now) => now.stated("charitable.noncash", "charitable.noncash_gift."),
  },
  {
    id: "line.education_credit",
    title: "Education credits",
    asks: "Did anyone on the return go to college in 2025?",
    drop: { share: 1, floor: 100 },
    weight: 1,
    prior: (last) => sumOrBlank(last.schedule3?.line3, last.form1040?.lines.line29),
    current: (now) => sumOrBlank(now.line("schedule-3.0.line.3"), now.line("form-1040.line.29")),
    settledBy: ({ scenario: { facts } }) =>
      getEducationCreditStudentFacts(facts).length > 0 ||
      facts.some(({ key }) => isForm1098TFactKey(key)),
  },
  {
    id: "line.estimated_tax",
    title: "Estimated tax payments",
    asks: "Did you make any for 2025?",
    /* Line 26 also holds the overpayment applied from the year before: that part alone varies. */
    drop: { share: 0.5, floor: 500 },
    weight: 1,
    prior: (last) => last.form1040?.lines.line26,
    current: (now) => now.line("form-1040.line.26"),
    settledBy: ({ scenario }) => getEstimatedTaxPaymentFacts(scenario.facts).length > 0,
  },
  {
    id: "line.withholding",
    title: "Federal tax withheld",
    asks: "Is box 2 of a W-2 read wrong, or did you ask for less to be withheld?",
    drop: { share: 1 / 3, floor: 2000 },
    weight: 1,
    prior: (last) => last.form1040?.lines.line25d,
    expected: withheldAtLastYearsRate,
    current: (now) => now.line("form-1040.line.25d"),
    coveredBy: ["wages", "retirement", "line.wages", "line.ira", "line.pension"],
  },
];

const inDollars = (amount: number | undefined) =>
  amount ? `$${formatDollars(amount)}` : "nothing";

export interface ComparedLines {
  changes: Change[];
  /* Income whose payer last year's return does not name, for the checklist. */
  unnamed: ExpectedSource[];
  table: YearOverYear["lines"];
}

/* covered: the kinds of source that are gone, and the changes already found, which explain a fall. */
export function compareLines(
  last: LastYear,
  now: ThisYear,
  covered: ReadonlySet<string>,
): ComparedLines {
  const out: ComparedLines = { changes: [], unnamed: [], table: [] };
  const found = new Set(covered);
  for (const rule of LINE_RULES) {
    const { id, title, unnamed } = rule;
    const [prior, current] = [rule.prior(last), rule.current(now)];
    const expected = rule.expected ? rule.expected(last, now) : prior;
    if (prior || current) out.table.push({ title, prior: prior ?? null, current: current ?? null });
    if (!prior || !expected || (unnamed && payersNamed(last, unnamed.list))) continue;
    const fell = dropped(expected, current ?? 0, rule.drop);
    if (fell && (rule.settledBy?.(now) || rule.coveredBy?.some((cause) => found.has(cause)))) {
      continue;
    }
    if (unnamed && Math.abs(prior) >= rule.drop.floor) {
      const status = fell ? "waiting" : "in";
      const { family } = unnamed;
      const nobody = { name: null, matchedTo: null, why: null };
      out.unnamed.push({ id, family, amount: prior, status, ...nobody });
    }
    if (!fell) continue;
    found.add(id);
    const before = rule.expected
      ? `${inDollars(expected)} at last year's rate`
      : `${inDollars(prior)} last year`;
    out.changes.push({
      id,
      ask: `${title}: ${before}, ${inDollars(current)} this year. ${rule.asks}`,
      prior,
      current: current ?? null,
      when: "settled",
      stake: (Math.abs(expected) - Math.abs(current ?? 0)) * (rule.weight ?? TAX_ON_A_DOLLAR),
    });
  }
  return out;
}
