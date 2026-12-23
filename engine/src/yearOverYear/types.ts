/* What the comparison of this year with last year returns, and what its rules pass to each other. */

import type { YearOverYearOutcome } from "../facts/index.js";
import type { EvaluatedScenario } from "../index.js";

export type ComparedScenario = Pick<
  EvaluatedScenario,
  | "filing"
  | "facts"
  | "forms"
  | "filingInfo"
  | "assumptionsInUse"
  | "factsWaitingForRate"
  | "jointAmountsToDivide"
>;

export type SourceFamily =
  "wages" | "investment" | "k1" | "retirement" | "childcare" | "rental" | "business";

/* One line of the checklist: who paid the taxpayer last year, and is this year's form in. */
export interface ExpectedSource {
  id: string;
  family: SourceFamily;
  /* Null: last year's return shows the income, not who paid it. */
  name: string | null;
  amount: number | null;
  status: "in" | "waiting" | "answered" | "not_expected";
  /* This year's printed name, when it is in. */
  matchedTo: string | null;
  /* For not_expected: why. */
  why: string | null;
}

export interface YearOverYear {
  /* sources_only: last year's lines do not add up, so a line may be misread. */
  compared: "all" | "sources_only" | "nothing";
  whyNot: string | null;
  /* Nothing else on the return is pending, so every rule ran and the notes are final. */
  settled: boolean;
  checklist: ExpectedSource[];
  /* Ask these now: at most MAX_QUESTIONS, with every missing form in one of them. */
  questions: Array<{ ids: string[]; ask: string }>;
  /* note: the question, then the taxpayer's words. */
  answered: Array<{ id: string; outcome: YearOverYearOutcome; note: string | null }>;
  /* Explained by the law or by a fact on file, or below the cap. Never asked. */
  notes: Array<{ id: string; text: string }>;
  /* Both years, line by line. */
  lines: Array<{ title: string; prior: number | null; current: number | null }>;
}

/* Changes of one group are one question. */
export type Group = "forms" | "activities" | "dependents" | "carryovers";

/* A change the taxpayer is asked about. */
export interface Change {
  id: string;
  /* The question. In a group, its part of the sentence: "First Prairie Bank ($1,840 of interest)". */
  ask: string;
  prior: number | null;
  current: number | null;
  /* now: both sides are stated, so no later document changes it. settled: once nothing else is pending. */
  when: "now" | "settled";
  /* Rough dollars of tax at stake, for the order of the questions. Never shown. */
  stake: number;
  group?: Group;
}

export interface Note {
  id: string;
  text: string;
}

/* The lists of last year's payers whose income a Form 1040 line totals. */
export type PayerList = "w2Employers" | "interestPayers" | "dividendPayers" | "retirementPayers";

/* The tax on a dollar of income or deduction, about: federal and California together. */
export const TAX_ON_A_DOLLAR = 0.3;
/* A change with no amount to weigh. */
export const UNKNOWN_STAKE = 1500;
