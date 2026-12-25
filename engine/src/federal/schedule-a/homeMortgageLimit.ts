/*
 * The limit on home mortgage interest (Schedule A lines 8a to 8c): "See Pub. 936
 * to figure your deduction if you have loans taken out after October 13, 1987,
 * that exceed $750,000" or "if you must check the box on line 8"
 * (irs-1040sa-inst-2025::sec::line-8::b03, b04). Within the limits every dollar
 * of interest is deductible (irs-pub-936-2025::sec::table-1-instructions::b01);
 * otherwise Pub. 936 Table 1 figures the deductible part from the average
 * balances, which are stated answers.
 */

import {
  form1098s,
  MORTGAGE_KEYS,
  PRIMARY_1098,
  sameDebtKey,
  type Form1098Value,
} from "../../facts/index.js";
import { roundDollars, roundToPlaces, sum, sumOrBlank } from "../../money.js";
import { num, text, type ResolverInputs } from "../../resolverInputs.js";

/*
 * irs-1040sa-inst-2025::sec::line-8::b03: interest is deductible on up to
 * $750,000 of qualifying debt taken out after December 15, 2017 ($375,000
 * married filing separately), $1,000,000 ($500,000) for earlier loans.
 */
const POST_2017_DEBT_LIMIT = 750000;
const PRE_2018_DEBT_LIMIT = 1000000;
const LIMIT_DATE = { year: 2017, month: 12, day: 15 };

/* MM/DD/YYYY as the Form 1098 prints box 3, or YYYY-MM-DD; false when missing or unreadable. */
function originatedOnOrBefore(date: string | undefined, cutoff: typeof LIMIT_DATE): boolean {
  if (date === undefined) return false;
  const iso = date.includes("-");
  const parts = date
    .trim()
    .split(iso ? "-" : "/")
    .map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return false;
  const [month, day, year] = (iso ? [parts[1], parts[2], parts[0]] : parts) as [
    number,
    number,
    number,
  ];
  if (year !== cutoff.year) return year < cutoff.year;
  if (month !== cutoff.month) return month < cutoff.month;
  return day <= cutoff.day;
}

/* Pub. 936 Table 1 lines 1, 2, 7 and 12: average balances for 2025. */
export interface Table1Balances {
  grandfathered: number;
  acquisitionBefore2018: number;
  acquisitionAfter2017: number;
  allMortgages: number;
}

/* Table 1 lines 1 to 11: the qualified loan limit (part-i-qualified-loan-limit::b01, b02). */
export function qualifiedLoanLimit(balances: Table1Balances, separate: boolean): number {
  const share = separate ? 2 : 1;
  const line1 = balances.grandfathered;
  const line2 = balances.acquisitionBefore2018;
  const line3 = PRE_2018_DEBT_LIMIT / share;
  const line4 = Math.max(line1, line3);
  const line5 = line1 + line2;
  const line6 = Math.min(line4, line5);
  const line7 = balances.acquisitionAfter2017;
  const line8 = POST_2017_DEBT_LIMIT / share;
  /* "If you have no home acquisition debt incurred after December 15, 2017, or ... line 6 is $750,000 ... or more, line 6 is your qualified loan limit." */
  if (line7 <= 0 || line6 >= line8) return line6;
  const line9 = Math.max(line6, line8);
  const line10 = line6 + line7;
  return Math.min(line9, line10);
}

/*
 * Table 1 line 14, the part of the interest that is deductible: 1 when line 11
 * is equal to or more than line 12 ("All of your interest ... is deductible");
 * else line 11 ÷ line 12, "rounded to three places"
 * (part-ii-deductible-home-mortgage-interest::b01). Line 15 multiplies the
 * interest by it, and deductible points take the same decimal
 * (irs-pub-936-2025::sec::line-13::b01).
 */
export function deductibleShare(balances: Table1Balances, separate: boolean): number {
  const line11 = qualifiedLoanLimit(balances, separate);
  const line12 = balances.allMortgages;
  if (line12 <= 0 || line11 >= line12) return 1;
  return roundToPlaces(line11 / line12, 3);
}

/* The Table 1 answers, each asked once the table applies; 0 is an answer. */
const TABLE_1_KEYS = [
  MORTGAGE_KEYS.averageBalanceGrandfathered,
  MORTGAGE_KEYS.averageBalanceAcquisitionBefore2018,
  MORTGAGE_KEYS.averageBalanceAcquisitionAfter2017,
  MORTGAGE_KEYS.averageBalanceAllMortgages,
] as const;

function table1Balances(inputs: ResolverInputs): Table1Balances | undefined {
  const [grandfathered, before, after, all] = TABLE_1_KEYS.map((key) => num(inputs, key));
  if (
    grandfathered === undefined ||
    before === undefined ||
    after === undefined ||
    all === undefined
  ) {
    return undefined;
  }
  return {
    grandfathered,
    acquisitionBefore2018: before,
    acquisitionAfter2017: after,
    allMortgages: all,
  };
}

export interface MortgageLimit {
  /* The decimal lines 8a to 8c take; 1 within the limits; undefined while an answer is missing. */
  share: number | undefined;
  /* The answers the limit needs that are not stated (the resolver lists them). */
  asks: Record<string, unknown>;
}

const flag = (inputs: ResolverInputs, key: string) => inputs.factByKey.get(key) === true;

/* A loan's proceeds went partly to something other than the home: Table 1 applies. */
function mixedUse(inputs: ResolverInputs, has1098: boolean, hasOther: boolean): boolean {
  return (
    (has1098 && flag(inputs, MORTGAGE_KEYS.form1098ProceedsNotAllForHome)) ||
    (hasOther && flag(inputs, MORTGAGE_KEYS.otherProceedsNotAllForHome))
  );
}

function table1(inputs: ResolverInputs, separate: boolean): MortgageLimit {
  const balances = table1Balances(inputs);
  return {
    share: balances === undefined ? undefined : deductibleShare(balances, separate),
    asks: Object.fromEntries(TABLE_1_KEYS.map((key) => [key, num(inputs, key)])),
  };
}

const WITHIN: MortgageLimit = { share: 1, asks: {} };

/*
 * The principals decide whether the table is needed. The total within $750,000
 * ($375,000) needs no table. Box 3 on or before December 15, 2017 raises the
 * Form 1098 loan's limit to $1,000,000 ($500,000), so it is asked between the
 * two. A line 8b loan has no stated date: over $750,000 together, the table
 * sorts the debt by date.
 */
function byPrincipal(
  inputs: ResolverInputs,
  principal1098: number,
  principalOther: number,
  hasOther: boolean,
  separate: boolean,
  printedDate?: string,
): MortgageLimit {
  const share = separate ? 2 : 1;
  const total = principal1098 + principalOther;
  if (total <= POST_2017_DEBT_LIMIT / share) return WITHIN;
  if (hasOther || total > PRE_2018_DEBT_LIMIT / share) return table1(inputs, separate);
  const originated = printedDate ?? text(inputs, MORTGAGE_KEYS.originationDateForm1098);
  if (originated === undefined) {
    return { share: undefined, asks: { [MORTGAGE_KEYS.originationDateForm1098]: undefined } };
  }
  return originatedOnOrBefore(originated, LIMIT_DATE) ? WITHIN : table1(inputs, separate);
}

type Statement = Omit<Form1098Value, "lenderName"> & { key: string };

/*
 * With per-paper records, the old numeric keys describe the first paper.
 * They are a separate loan only if the taxpayer said the new Form 1098 was
 * another one. Old returns still use those keys alone.
 */
function statements(inputs: ResolverInputs): Statement[] {
  const forms: Statement[] = form1098s(inputs.factByKey);
  const key = MORTGAGE_KEYS.interestForm1098;
  const interest = num(inputs, key);
  if (
    interest !== undefined &&
    (forms.length === 0 || inputs.factByKey.get(PRIMARY_1098) === key)
  ) {
    forms.push({
      key,
      box1: interest,
      box2: num(inputs, MORTGAGE_KEYS.outstandingPrincipalForm1098),
      box3: text(inputs, MORTGAGE_KEYS.originationDateForm1098),
    });
  }
  return forms;
}

/*
 * Form 1098 payer instructions, boxes 3 and 11: an acquisition leaves the
 * original date on the statement. The date alone cannot identify the loan.
 * A masked account cannot establish that it is the same account either.
 */
function transfer(first: Statement, second: Statement): boolean {
  const account = first.accountNumber;
  return !!(
    account &&
    !/[*•]|xx/i.test(account) &&
    account === second.accountNumber &&
    first.box3 &&
    first.box3 === second.box3 &&
    Boolean(first.box11) !== Boolean(second.box11)
  );
}

/*
 * Box 2 is a snapshot (January 1, origination or acquisition). Use the
 * larger balance once for a transfer or a replacement with no overlap.
 * For two debts test their sum. Above the threshold, the annual averages
 * still come from the taxpayer, as for a single mortgage.
 */
function pairLimit(
  inputs: ResolverInputs,
  forms: Statement[],
  amounts: number[],
  other: number,
  separate: boolean,
): MortgageLimit {
  const earlier = forms.every((form) => originatedOnOrBefore(form.box3, LIMIT_DATE));
  const limit =
    (earlier && !other ? PRE_2018_DEBT_LIMIT : POST_2017_DEBT_LIMIT) / (separate ? 2 : 1);
  if (sum(...amounts, other) <= limit) return WITHIN;
  if (Math.max(...amounts) + other > limit) return table1(inputs, separate);
  const [first, second] = forms;
  const key = sameDebtKey(first.key, second.key);
  const answer = inputs.factByKey.get(key);
  if (typeof answer === "boolean") return answer ? WITHIN : table1(inputs, separate);
  if (transfer(first, second)) return WITHIN;
  if (table1Balances(inputs)) return table1(inputs, separate);
  return { share: undefined, asks: { [key]: undefined } };
}

/*
 * Box 6 is for a purchase. A replacement loan can have points that must
 * be spread over its life (Pub. 936, "Refinancing"). Ask for this year's
 * deductible part before applying Table 1. Unreported points go to 8c.
 */
function statementAmounts(inputs: ResolverInputs, forms: Statement[]) {
  const asks: Record<string, unknown> = {};
  const interest = sumOrBlank(
    ...forms.map((form) => {
      const printed = form.box6 ?? 0;
      if (forms.length === 1 || !printed) return sum(form.box1, printed);
      const key = form.key + ".deductible_points";
      const amount = num(inputs, key);
      const points = amount !== undefined && amount >= 0 && amount <= printed ? amount : undefined;
      asks[key] = points;
      return sum(form.box1, points);
    }),
  );
  if (forms.some((form) => form.refinancePoints)) {
    const key = MORTGAGE_KEYS.pointsNotForm1098;
    asks[key] = num(inputs, key);
  }
  return { interest, asks, waits: Object.values(asks).includes(undefined) };
}

function principalKey(form: Statement, count: number): string {
  return count === 1 || form.key === MORTGAGE_KEYS.interestForm1098
    ? MORTGAGE_KEYS.outstandingPrincipalForm1098
    : form.key + ".principal";
}

/* A blank box 2 has its own answer when there are two papers. */
function limitsFor(
  inputs: ResolverInputs,
  forms: Statement[],
  interest: number | undefined,
): MortgageLimit {
  const has1098 = (interest ?? 0) > 0;
  const hasOther = (num(inputs, MORTGAGE_KEYS.interestNotForm1098) ?? 0) > 0;
  if (!has1098 && !hasOther) return WITHIN;
  const separate =
    inputs.decisionByKey.get("decisions.scope.filing_status") === "married_filing_separately";
  const asks: Record<string, unknown> = {};
  const principals = has1098
    ? forms.map((form) => {
        const key = principalKey(form, forms.length);
        // A second lender does not undo the first paper's earlier answer.
        const primary = form.key === inputs.factByKey.get(PRIMARY_1098);
        const prior = primary ? num(inputs, MORTGAGE_KEYS.outstandingPrincipalForm1098) : undefined;
        const principal =
          form.box2 ?? num(inputs, form.key + ".principal") ?? prior ?? num(inputs, key);
        asks[key] = principal;
        return principal;
      })
    : [];
  const other = hasOther ? num(inputs, MORTGAGE_KEYS.principalNotForm1098) : 0;
  if (hasOther) asks[MORTGAGE_KEYS.principalNotForm1098] = other;
  if (mixedUse(inputs, has1098, hasOther)) {
    const table = table1(inputs, separate);
    return { ...table, asks: { ...asks, ...table.asks } };
  }
  if (other === undefined || principals.some((amount) => amount === undefined)) {
    return { share: undefined, asks };
  }
  if (principals.length === 2)
    return pairLimit(inputs, forms, principals as number[], other, separate);
  return byPrincipal(inputs, principals[0] ?? 0, other, hasOther, separate, forms[0]?.box3);
}

export interface MortgageAmounts extends MortgageLimit {
  interest?: number;
  pointsWait: boolean;
  gap?: string;
  acquisition?: { average: number; interest: number };
}

/* Only pass the full amount on when the statements account for all the acquisition debt. */
function qualifyingDebt(inputs: ResolverInputs, interest: number | undefined, forms: Statement[]) {
  const balances = table1Balances(inputs);
  if (
    forms.length !== 2 ||
    interest === undefined ||
    !balances ||
    mixedUse(inputs, true, true) ||
    num(inputs, MORTGAGE_KEYS.interestNotForm1098) ||
    num(inputs, MORTGAGE_KEYS.pointsNotForm1098) ||
    balances.grandfathered !== 0 ||
    sum(balances.acquisitionBefore2018, balances.acquisitionAfter2017) !== balances.allMortgages
  )
    return undefined;
  return { average: balances.allMortgages, interest };
}

export function homeMortgageLimit(inputs: ResolverInputs): MortgageAmounts {
  const forms = statements(inputs);
  if (forms.length > 2) {
    return {
      share: undefined,
      asks: {},
      pointsWait: false,
      gap: "Schedule A needs a review of the debts and points for more than two Forms 1098.",
    };
  }
  const { interest, asks, waits } = statementAmounts(inputs, forms);
  const limit = limitsFor(inputs, forms, interest);
  return {
    interest,
    share: limit.share,
    asks: { [MORTGAGE_KEYS.interestForm1098]: interest, ...asks, ...limit.asks },
    pointsWait: waits,
    acquisition:
      !waits && limit.share !== undefined && limit.share < 1
        ? qualifyingDebt(inputs, interest, forms)
        : undefined,
  };
}

/* An amount times the decimal, rounded to the dollar; unchanged at 1. */
export function deductiblePart(
  amount: number | undefined,
  share: number | undefined,
): number | undefined {
  if (amount === undefined || share === undefined) return undefined;
  return share === 1 ? amount : roundDollars(amount * share);
}
