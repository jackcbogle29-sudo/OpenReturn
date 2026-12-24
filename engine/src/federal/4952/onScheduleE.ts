/*
 * The part of Form 4952 line 8 that goes on Schedule E: the interest of the
 * funds that trade (k1Items.ts). Schedule A line 9 takes the rest
 * (irs-4952-form-2025::sec::part-iii-investment-interest-expense::b01).
 *
 * Line 3 can hold both kinds. Last year's disallowed interest (line 2) keeps no mark
 * of its kind, so with such a fund on the return the taxpayer says how much of it
 * came from one.
 */

import { atLeast, numberOrBlank, prorateDollars, roundDollars, sum } from "../../money.js";
import type { Form4952FilingInfo } from "./filingInfo.js";

type FieldReader = (fieldId: string) => unknown;
export type InterestSplitInfo = Pick<
  Form4952FilingInfo,
  "mustFile" | "k1InvestmentInterest" | "tradingFundInterestCarryover"
>;

const LINE_3 = "form-4952.0.line.3_total_investment_interest";
const LINE_8 = "form-4952.0.line.8_investment_interest_deduction";
const amountAt = (read: FieldReader, fieldId: string) => numberOrBlank(read(fieldId));

/*
 * The funds' part of line 3: this year's interest, and the carryover the
 * taxpayer says came from such a fund. Blank while either is not known.
 */
export function tradingInterestOnLine3(
  read: FieldReader,
  { k1InvestmentInterest, tradingFundInterestCarryover }: InterestSplitInfo,
): number | undefined {
  const funds = k1InvestmentInterest?.tradingFunds ?? [];
  if (funds.length === 0) return 0;
  if (k1InvestmentInterest?.amount === undefined) return undefined;
  const line2 = amountAt(read, "form-4952.0.line.2_disallowed_prior_year_interest") ?? 0;
  const carried = line2 > 0 ? roundDollars(tradingFundInterestCarryover) : 0;
  if (carried === undefined) return undefined;
  return sum(...funds.map(({ interest }) => interest), Math.min(carried, line2));
}

/*
 * DECISION (2026-12-24, by the author, 4952-2): when line 8 allows only a part of a
 * line 3 with both kinds, each kind has its share of line 8 in proportion to its
 * interest on line 3.
 * - Text A: "if any part of the interest is attributable to a trade or business that
 *   isn't a passive activity, enter that part on the schedule where you report other
 *   expenses for that trade or business"
 *   (irs-4952-form-2025::sec::part-iii-investment-interest-expense::b01). It does not say
 *   which part of a limited line 8 that is.
 * - Text B: "One reasonable method of allocation is to allocate the individual's net
 *   investment income to the two categories of investment interest in proportion to the
 *   relative amounts of interest expense within each category" (Rev. Rul. 2008-38, 2008-31
 *   I.R.B. 249, Issue 2; not in the corpus, QUESTIONS.md item 2).
 * The engine follows text B: it is the one method the IRS works through.
 */
export const fundShareOf = (line8: number, trading: number, line3: number): number =>
  prorateDollars(line8, [trading, atLeast(0, line3 - trading)])[0];

/* Line 8's part for Schedule E: 0 with no such interest or none allowed, blank while it waits. */
export function interestOnScheduleE(
  read: FieldReader,
  info: InterestSplitInfo,
): number | undefined {
  const trading = tradingInterestOnLine3(read, info);
  if (trading === 0) return 0;
  const line3 = amountAt(read, LINE_3);
  const line8 = amountAt(read, LINE_8);
  if (line8 === 0) return 0;
  if (trading === undefined || line3 === undefined || line8 === undefined) return undefined;
  return fundShareOf(line8, trading, line3);
}

/* While Form 4952 files, each fund on the list has a Schedule E row for its part of line 8 (k1Items.ts). */
export const hasScheduleEInterest = (info: InterestSplitInfo, entityKey: string): boolean =>
  info.mustFile?.["form-4952"]?.value === true &&
  (info.k1InvestmentInterest?.tradingFunds ?? []).some((fund) => fund.entityKey === entityKey);

/*
 * One fund's part of it, for its Schedule E row. Several funds share it by this
 * year's interest: only the rows depend on this, not their total.
 */
export function fundInterestAllowed(
  read: FieldReader,
  info: InterestSplitInfo,
  entityKey: string,
): number | undefined {
  const funds = info.k1InvestmentInterest?.tradingFunds ?? [];
  const index = funds.findIndex((fund) => fund.entityKey === entityKey);
  if (index < 0) return 0;
  const allowed = interestOnScheduleE(read, info);
  if (allowed === undefined || funds.length === 1) return allowed;
  const shares = funds.map((fund) => fund.interest);
  return prorateDollars(allowed, shares)[index];
}

/* Schedule A line 9 while Form 4952 files: line 8 less Schedule E's part. */
export function interestOnScheduleA(
  read: FieldReader,
  info: InterestSplitInfo,
): number | undefined {
  const onScheduleE = interestOnScheduleE(read, info);
  const line8 = amountAt(read, LINE_8);
  return line8 === undefined || onScheduleE === undefined ? undefined : line8 - onScheduleE;
}
