/*
 * The taxpayer's answer about a change from last year's return (yearOverYear/).
 * Category "other"; the source note holds the question, then the taxpayer's words.
 *
 * - expected: the change is real, and nothing of it belongs to this year: the bank
 *   account was closed, or the job ended, before the year began.
 * - not_sure: the taxpayer does not know. The CPA gets the question.
 *
 * Any other answer is a fact or a document of its own, and the change is then gone.
 */

export type YearOverYearOutcome = "expected" | "not_sure";

export interface YearOverYearAnswerFactValue {
  outcome: YearOverYearOutcome;
  /* Both amounts when the taxpayer answered, written by code: the answer stands while they stand. */
  prior: number | null;
  current: number | null;
}

/* itemId: the id yearOverYear() gives the change, such as "form.investment.first-prairie-bank". */
export const makeYearOverYearAnswerKey = (itemId: string): string => `year_over_year.${itemId}`;

/* The change that asks for this filer's share of a joint return's amounts (DECISION priorYear-1). */
export const JOINT_SPLIT_ITEM_ID = "household.joint_split";

/* The change that asks whether last year's return is this taxpayer's. Until they say so, nothing of it is used. */
export const ANOTHER_PERSON_ITEM_ID = "household.another_person";
