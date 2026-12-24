/* What the comparison of this year with last year returns, and what its rules share. */

import type { YearOverYearOutcome } from "../facts/index.js";
import type { EvaluatedScenario } from "../index.js";
import { formatDollars } from "../money.js";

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

/* A change that is shown, never asked. */
export interface Note {
  id: string;
  text: string;
}

export interface YearOverYear {
  /* sources_only: a line of last year's may be misread, so no amount is compared. */
  compared: "all" | "sources_only" | "nothing";
  /* What of last year's return is not compared, and why. */
  whyNot: string | null;
  /* Nothing else on the return is pending, so every rule ran and the notes are final. */
  settled: boolean;
  checklist: ExpectedSource[];
  /* Ask these now: at most MAX_QUESTIONS, and every missing form in any case. */
  questions: Array<{ ids: string[]; ask: string }>;
  /* note: the question, then the taxpayer's words. */
  answered: Array<{ id: string; outcome: YearOverYearOutcome; note: string | null }>;
  /* Explained by the law or by a fact on file, or below the cap. */
  notes: Note[];
  /* Both years, line by line. */
  lines: Array<{ title: string; prior: number | null; current: number | null }>;
}

/*
 * The order of the questions: the one that the return waits for, then what is
 * missing, then an amount that moved. An amount is often a choice. A form, a
 * person or a property that is missing makes the return wrong.
 */
export const RANK = { first: 0, form: 1, person: 2, activity: 3, abroad: 4, amount: 5 } as const;

/* A change the taxpayer is asked about. */
export interface Change {
  id: string;
  /* The question. In a group, its part of the sentence: "First Prairie Bank ($1,840 of interest)". */
  ask: string;
  rank: (typeof RANK)[keyof typeof RANK];
  prior: number | null;
  current: number | null;
  /* now: both sides are stated, so no later document changes it. settled: once nothing else is pending. */
  when: "now" | "settled";
  /* Rough dollars of tax at stake, for the order within a rank. Never shown. */
  stake: number;
  /* The pending facts that the question asks for: they do not hold the check up, and an answer is about these only. */
  keys?: readonly string[];
  /* Changes of one group are one question. */
  group?: "forms" | "lines" | "activities" | "dependents" | "carryovers";
}

/* The lists of last year's payers whose income a Form 1040 line totals. */
export type PayerList = "w2Employers" | "interestPayers" | "dividendPayers" | "retirementPayers";

/* The tax on a dollar of income or deduction, about: federal and California together. */
export const TAX_ON_A_DOLLAR = 0.3;
/* The stake of a change with no amount to weigh. */
const UNKNOWN_STAKE = 1500;

const RANK_OF_GROUP = {
  forms: RANK.form,
  lines: RANK.form,
  dependents: RANK.person,
  activities: RANK.activity,
  carryovers: RANK.amount,
};

export function changeOf(id: string, ask: string, rest: Partial<Change> = {}): Change {
  const { prior = null, current = null, group } = rest;
  const moved = Math.abs((prior ?? 0) - (current ?? 0));
  const stake = prior === null ? UNKNOWN_STAKE : moved * TAX_ON_A_DOLLAR;
  const rank = group ? RANK_OF_GROUP[group] : RANK.amount;
  return { id, ask, rank, prior, current, when: "settled", stake, ...rest };
}

/* "$1,840", and "-$500" for a loss. */
export const dollars = (amount: number | null | undefined): string =>
  `${(amount ?? 0) < 0 ? "-" : ""}$${formatDollars(Math.abs(amount ?? 0))}`;

/* "A, B and C". Every one is named: an answer is recorded for each. */
export function listed(all: readonly string[]): string {
  const names = all.slice(0, -1);
  const last = all.at(-1) ?? "";
  return names.length > 0 ? `${names.join(", ")} and ${last}` : last;
}
