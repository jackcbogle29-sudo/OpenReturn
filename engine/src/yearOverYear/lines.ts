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
  isRealEstateSaleFactKey,
  isRetirementDistributionFactKey,
  isStudentLoanInterestFactKey,
  isW2FactKey,
  makeTraditionalIraFactKey,
  MORTGAGE_KEYS,
  type RetirementDistributionFactValue,
  type TraditionalIraFactValue,
  type W2FactValue,
} from "../facts/index.js";
import { sum, sumOrBlank } from "../money.js";
import {
  changeOf,
  dollars,
  listed,
  RANK,
  TAX_ON_A_DOLLAR,
  type Change,
  type ExpectedSource,
  type Note,
  type PayerList,
  type SourceFamily,
  type YearOverYear,
} from "./types.js";
import { dropped, namedIncome, type Drop, type LastYear, type ThisYear } from "./views.js";

interface LineRule {
  title: string;
  /*
   * The question, after both years' amounts. {year} is the year of this return,
   * {next} the one after it. It asks what was paid in that year: an account that
   * was closed in March still paid for three months.
   */
  asks: string;
  prior: (last: LastYear) => number | undefined;
  current: (now: ThisYear) => number | undefined;
  /* How far the line must fall to be asked: GONE unless stated. */
  drop?: Drop | ((now: ThisYear) => Drop);
  /* Dollars of tax for a dollar of the line: 1 for a payment or a credit. */
  weight?: number;
  /* What this year should show, when that is not last year's amount. */
  expected?: (last: LastYear, now: ThisYear) => number | undefined;
  /* The taxpayer settled it, and it is a note: a 0 is stated, or the document is on file. */
  settledBy?: (now: ThisYear, last: LastYear) => boolean;
  /* A source that is gone, or another change, explains the fall and has its own question. */
  coveredBy?: readonly string[];
  /* Runs only when last year's return does not name who paid: with names, sources.ts asks. */
  unnamed?: { list: PayerList; family: SourceFamily; evenNamed?: true };
  /* What is missing is a form, so the question comes with the missing forms. */
  isForm?: true;
}

/* The whole amount is gone, and it was worth asking about: $500 is $165 to $230 of tax. */
const GONE: Drop = { share: 1, floor: 500 };
/* Short-term interest rates fell about a fifth from 2024 to 2025: half is a missing account. */
export const HALVED: Drop = { share: 0.5, floor: 300 };
/* Pay with stock vests moves 10% to 20% a year. A second earner is more. */
export const WAGES_FELL: Drop = { share: 0.2, floor: 5000 };
/* Profits and rents move, and no form shows what a customer or a tenant paid in cash. */
const PROFIT_HALVED: Drop = { share: 0.5, floor: 5000 };

const GIFTS_FELL: Drop = { share: 0.5, floor: 500 };

const REAL_ESTATE_TAX = "state_local_tax.real_estate";
const WAGES_AND_PENSIONS = ["form-1040.line.1z", "form-1040.line.4b", "form-1040.line.5b"];

/*
 * This year's wages and pensions at last year's rate, so a lower wage is not a fall.
 * More withheld than was paid is no rate: other income had tax withheld, or an amount was misread.
 */
function withheldAtLastYearsRate({ lines }: LastYear, now: ThisYear): number | undefined {
  const paidLastYear = sum(lines.line1z, lines.line4b, lines.line5b);
  if (!lines.line25d || lines.line25d >= paidLastYear) return undefined;
  return (lines.line25d / paidLastYear) * sum(...WAGES_AND_PENSIONS.map(now.line));
}

/* Line 25d can hold tax that is on no form of pay, such as the extra Medicare tax, so each form is named with its own box. */
function withheldOnForms({ scenario: { facts } }: ThisYear): string {
  const formsOf = <Form>(isKind: (key: string) => boolean) =>
    facts.filter(({ key }) => isKind(key)).map(({ value }) => value as Form);
  return listed([
    ...formsOf<W2FactValue>(isW2FactKey).map(
      ({ employerName, box2 }) => `${dollars(box2)} on the W-2 from ${employerName} (box 2)`,
    ),
    ...formsOf<RetirementDistributionFactValue>(isRetirementDistributionFactKey).map(
      ({ payerName, box4 }) => `${dollars(box4)} on the 1099-R from ${payerName} (box 4)`,
    ),
  ]);
}

const estimatedPayments = ({ scenario }: ThisYear): number =>
  getEstimatedTaxPaymentFacts(scenario.facts).length;

const statesIraContribution = (now: ThisYear): boolean =>
  (["taxpayer", "spouse"] as const).some((owner) => {
    const ira = now.fact(makeTraditionalIraFactKey(owner)) as TraditionalIraFactValue | undefined;
    return ira?.contributions !== undefined;
  });

/* Interest and property tax belong to one home: a 0 for one contradicts a payment of the other. */
export const paysForNoHome = ({ amount }: ThisYear): boolean =>
  [MORTGAGE_KEYS.interestForm1098, REAL_ESTATE_TAX].every((key) => amount(key) === 0);

export const soldAHome = ({ scenario }: ThisYear): boolean =>
  scenario.facts.some(({ key }) => isRealEstateSaleFactKey(key));

const homeIsGone = (now: ThisYear): boolean => paysForNoHome(now) || soldAHome(now);

/* A K-1 shows its own income. The rent of a property is on no form. */
const hasNoRental = ({ sources }: LastYear): boolean =>
  sources.some(({ family }) => family === "k1") &&
  !sources.some(({ family }) => family === "rental");

export const LINE_RULES: Readonly<Record<`line.${string}`, LineRule>> = {
  "line.wages": {
    title: "Wages",
    asks: "Did a job that is not here pay you in {year}, even for part of the year?",
    drop: WAGES_FELL,
    prior: ({ lines }) => lines.line1z,
    current: (now) => now.line("form-1040.line.1z"),
    coveredBy: ["wages", "wages.fell"],
    /* A return with copies of its Forms W-2 is asked no less than one without. */
    unnamed: { list: "w2Employers", family: "wages", evenNamed: true },
  },
  "line.interest": {
    title: "Taxable interest",
    asks: "Did an account that is not here pay you interest in {year}, even one that you closed that year?",
    drop: HALVED,
    prior: ({ lines }) => lines.line2b,
    current: (now) => now.line("form-1040.line.2b"),
    coveredBy: ["investment", "k1"],
    unnamed: { list: "interestPayers", family: "investment" },
  },
  "line.dividends": {
    title: "Dividends",
    asks: "Did an account or fund that is not here pay you dividends in {year}, even one that you closed or sold that year?",
    drop: HALVED,
    prior: ({ lines }) => lines.line3b,
    current: (now) => now.line("form-1040.line.3b"),
    coveredBy: ["investment", "k1"],
    unnamed: { list: "dividendPayers", family: "investment" },
  },
  "line.tax_exempt_interest": {
    title: "Tax-exempt interest",
    asks: "Did the bonds or the fund pay you any in {year}?",
    prior: ({ lines }) => lines.line2a,
    current: (now) => now.line("form-1040.line.2a"),
    /* One form reports both kinds. */
    coveredBy: ["investment", "k1", "line.interest", "line.dividends"],
  },
  "line.ira": {
    title: "Money taken out of IRAs",
    asks: "Did you take less out (some is required each year from age 73), or is a Form 1099-R still missing?",
    /* A withdrawal is a choice, so less is ordinary. Half may be another IRA's form. */
    drop: { share: 0.5, floor: 500 },
    prior: ({ lines }) => lines.line4b,
    current: (now) => now.line("form-1040.line.4a") ?? now.line("form-1040.line.4b"),
    coveredBy: ["retirement"],
    unnamed: { list: "retirementPayers", family: "retirement" },
  },
  "line.pension": {
    title: "Pensions and annuities",
    asks: "Did a pension or annuity that is not here pay you in {year}, even for part of the year?",
    drop: { share: 0.25, floor: 1000 },
    prior: ({ lines }) => lines.line5b,
    current: (now) => now.line("form-1040.line.5a") ?? now.line("form-1040.line.5b"),
    coveredBy: ["retirement"],
    unnamed: { list: "retirementPayers", family: "retirement" },
  },
  "line.social_security": {
    title: "Social Security benefits",
    asks: "Is a Form SSA-1099 still missing?",
    /* Benefits rise each year. */
    drop: { share: 0.1, floor: 1000 },
    /* A copy that shows only the taxable part still gives a floor. */
    prior: ({ lines }) => lines.line6a ?? lines.line6b,
    current: (now) => now.line("form-1040.line.6a"),
    isForm: true,
  },
  "line.self_employment": {
    title: "Profit from self-employment",
    asks: "Is everything that customers paid you in {year} here, even what came with no form?",
    drop: PROFIT_HALVED,
    prior: ({ schedule1 }) => schedule1.line3,
    current: (now) => now.line("schedule-1.0.line.3"),
    coveredBy: ["business"],
  },
  "line.rent": {
    title: "Rentals, royalties, partnerships and trusts",
    asks: "Is all the rent you received in {year} here?",
    drop: PROFIT_HALVED,
    prior: ({ schedule1 }) => schedule1.line5,
    current: (now) => now.line("schedule-1.0.line.5"),
    settledBy: (_now, last) => hasNoRental(last),
    coveredBy: ["rental", "k1"],
  },
  "line.alimony_received": {
    title: "Alimony received",
    asks: "Did you receive any in {year}?",
    prior: ({ schedule1 }) => schedule1.line2a,
    current: (now) => now.line("schedule-1.0.line.2a"),
  },
  "line.other_income": {
    title: "Other income",
    asks: "Did you have any income like it in {year}?",
    prior: ({ schedule1 }) => schedule1.line8z,
    current: (now) => now.line("schedule-1.0.line.9"),
  },
  "line.farm": {
    title: "Farm income or loss",
    asks: "Did you farm in {year}?",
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
    asks: "Did you pay for your own health insurance in {year}?",
    prior: ({ schedule1 }) => schedule1.line17,
    current: (now) => now.line("schedule-1.1.line.17"),
    coveredBy: ["business", "k1"],
  },
  "line.student_loan": {
    title: "Student loan interest",
    asks: "Did you pay any in {year}?",
    prior: ({ schedule1 }) => schedule1.line21,
    current: (now) => now.line("schedule-1.1.line.21"),
    /* Income alone can end the deduction. */
    settledBy: ({ scenario }) =>
      scenario.facts.some(({ key }) => isStudentLoanInterestFactKey(key)),
  },
  "line.alimony_paid": {
    title: "Alimony paid",
    asks: "Did you pay any in {year}?",
    prior: ({ schedule1 }) => schedule1.line19a,
    current: (now) => now.line("schedule-1.1.line.19a"),
  },
  "line.mortgage_interest": {
    title: "Home mortgage interest",
    asks: "Is a Form 1098 still missing (a loan that was sold or refinanced gives two), or was the loan paid off?",
    /* An ordinary payoff lowers it 2% to 5% a year. */
    drop: { share: 0.25, floor: 1000 },
    prior: ({ scheduleA }) => scheduleA.line8a,
    current: ({ amount }) =>
      sumOrBlank(amount(MORTGAGE_KEYS.interestForm1098), amount(MORTGAGE_KEYS.interestNotForm1098)),
    settledBy: homeIsGone,
    coveredBy: ["household.home"],
  },
  "line.real_estate_tax": {
    title: "Property tax",
    asks: "Is a payment missing here, or did you pay less?",
    drop: { share: 0.25, floor: 1000 },
    prior: ({ scheduleA }) => scheduleA.line5b,
    current: ({ amount }) => amount(REAL_ESTATE_TAX),
    settledBy: homeIsGone,
    coveredBy: ["household.home"],
  },
  "line.gifts_cash": {
    title: "Gifts to charity by cash, check or card",
    asks: "Did you give any in {year}?",
    drop: GIFTS_FELL,
    prior: ({ scheduleA }) => scheduleA.line11,
    current: ({ amount }) => amount("charitable.cash"),
    settledBy: ({ stated }) => stated("charitable.cash", "charitable.cash_to_other_organizations"),
  },
  "line.gifts_property": {
    title: "Gifts of property to charity",
    asks: "Did you give any clothes, household goods or stock in {year}?",
    drop: GIFTS_FELL,
    prior: ({ scheduleA }) => scheduleA.line12,
    current: ({ amount }) => amount("charitable.noncash"),
    settledBy: ({ stated }) => stated("charitable.noncash", "charitable.noncash_gift."),
  },
  "line.education_credit": {
    title: "Education credits",
    asks: "Did anyone on the return go to college in {year}?",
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
    asks: "The last payment for {year} was due in January {next}. Is a payment missing here?",
    /*
     * Line 26 also holds the refund applied from the year before: that part alone varies.
     * With some of the four on file, a fall of a fifth can be the one that is missing.
     */
    drop: (now) => ({ share: estimatedPayments(now) > 0 ? 0.2 : 0.5, floor: 500 }),
    weight: 1,
    prior: ({ lines }) => lines.line26,
    current: (now) => now.line("form-1040.line.26"),
    /* One for each quarter. */
    settledBy: (now) => estimatedPayments(now) >= 4,
  },
  "line.withholding": {
    title: "Federal tax withheld",
    asks: "Does that match your forms?",
    drop: { share: 1 / 3, floor: 2000 },
    weight: 1,
    prior: ({ lines }) => lines.line25d,
    expected: withheldAtLastYearsRate,
    current: (now) => now.line("form-1040.line.25d"),
    /* A lower wage is taxed at a lower rate. */
    coveredBy: ["wages", "wages.fell", "retirement", "line.wages", "line.ira", "line.pension"],
  },
};

export interface ComparedLines {
  changes: Change[];
  /* Income whose payer last year's return does not name, for the checklist. */
  unnamed: ExpectedSource[];
  notes: Note[];
}

/* The amounts of both years, line by line. */
export const bothYears = (last: LastYear, now: ThisYear): YearOverYear["lines"] =>
  Object.values(LINE_RULES)
    .map(({ title, prior, current }) => {
      return { title, prior: prior(last) ?? null, current: current(now) ?? null };
    })
    .filter(({ prior, current }) => prior || current);

/* The payers named pay nearly all of the line. Form 1040 names no employer, and Schedule B only above $1,500. */
function isNamed(last: LastYear, list: PayerList): boolean {
  const { named, whole } = namedIncome(last, list);
  return named > 0 && named >= 0.8 * whole;
}

const inAList = (title: string): string =>
  title.replace(/^(?!Social )[A-Z](?=[a-z])/, (first) => first.toLowerCase());

/*
 * covered: the kinds of source that are gone, and the changes already found, which explain a fall.
 * When one of two filers is not on this return, a fall is that person's share: only a line of which
 * nothing is left is asked about, and one question asks about all of them.
 */
export function compareLines(
  last: LastYear,
  now: ThisYear,
  covered: Iterable<string>,
): ComparedLines {
  const out: ComparedLines = { changes: [], unnamed: [], notes: [] };
  const found = new Set(covered);
  const paid = (amount: number | null | undefined) => (amount ? dollars(amount) : "nothing");
  const [before, after] = [last.year, last.year + 1];
  for (const [id, rule] of Object.entries(LINE_RULES)) {
    const { title, weight = TAX_ON_A_DOLLAR, unnamed } = rule;
    const own = typeof rule.drop === "function" ? rule.drop(now) : rule.drop;
    const drop = last.isSplit || !own ? GONE : own;
    const [prior, current] = [rule.prior(last) ?? null, rule.current(now) ?? null];
    const expected = rule.expected ? rule.expected(last, now) : prior;
    if (!prior || !expected) continue;
    const isSomeonesList = unnamed && isNamed(last, unnamed.list);
    if (isSomeonesList && !unnamed.evenNamed) continue;

    const amounts = `${title}: ${paid(prior)} in ${before}, ${paid(current)} in ${after}`;
    const fell = dropped(expected, current ?? 0, drop);
    if (fell && rule.coveredBy?.some((cause) => found.has(cause))) continue;
    if (fell && rule.settledBy?.(now, last)) {
      out.notes.push({ id: `note.on_file.${id}`, text: `${amounts}. ${ON_FILE}` });
      continue;
    }
    if (unnamed && !isSomeonesList && Math.abs(prior) >= drop.floor) {
      const nobody = { name: null, matchedTo: null, why: null };
      const status = fell ? "waiting" : "in";
      out.unnamed.push({ id, family: unnamed.family, amount: prior, status, ...nobody });
    }
    if (!fell) continue;
    found.add(id);
    if (last.isSplit) {
      const change = { prior, current, group: "lines" } as const;
      out.changes.push(changeOf(id, `${inAList(title)} (${dollars(prior)})`, change));
      continue;
    }
    const states = rule.expected
      ? `${title}: at the ${before} rate it would be about ${dollars(expected)} for ${after}, and here it is ${withheldOnForms(now) || paid(current)}`
      : amounts;
    const stake = (Math.abs(expected) - Math.abs(current ?? 0)) * weight;
    const rank = unnamed || rule.isForm ? RANK.form : RANK.amount;
    const asks = rule.asks.replaceAll("{year}", `${after}`).replaceAll("{next}", `${after + 1}`);
    const ask = `${states}. ${asks}`;
    out.changes.push(changeOf(id, ask, { prior, current, stake, rank }));
  }
  return out;
}

const ON_FILE = "Not asked: an answer or a form for it is on file.";
