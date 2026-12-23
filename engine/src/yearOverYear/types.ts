/* What the comparison of this year with last year returns, and what its rules pass to each other. */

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
  /* sources_only: last year's lines do not add up, so a line may be misread. */
  compared: "all" | "sources_only" | "nothing";
  /* What of last year's return is not compared, and why. */
  whyNot: string | null;
  /* Nothing else on the return is pending, so every rule ran and the notes are final. */
  settled: boolean;
  checklist: ExpectedSource[];
  /* Ask these now: at most MAX_QUESTIONS, with every missing form in one of them. */
  questions: Array<{ ids: string[]; ask: string }>;
  /* note: the question, then the taxpayer's words. */
  answered: Array<{ id: string; outcome: YearOverYearOutcome; note: string | null }>;
  /* Explained by the law or by a fact on file, or below the cap. */
  notes: Note[];
  /* Both years, line by line. */
  lines: Array<{ title: string; prior: number | null; current: number | null }>;
}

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
  /* Changes of one group are one question. */
  group?: "forms" | "activities" | "dependents" | "carryovers";
}

/* The lists of last year's payers whose income a Form 1040 line totals. */
export type PayerList = "w2Employers" | "interestPayers" | "dividendPayers" | "retirementPayers";

/* The tax on a dollar of income or deduction, about: federal and California together. */
export const TAX_ON_A_DOLLAR = 0.3;
/* The stake of a change with no amount to weigh. */
const UNKNOWN_STAKE = 1500;

export function changeOf(id: string, ask: string, rest: Partial<Change> = {}): Change {
  const { prior = null, current = null } = rest;
  const moved = Math.abs((prior ?? 0) - (current ?? 0));
  const stake = prior === null ? UNKNOWN_STAKE : moved * TAX_ON_A_DOLLAR;
  return { id, ask, prior, current, when: "settled", stake, ...rest };
}

/* "$1,840", and "-$500" for a loss. */
export const dollars = (amount: number | null | undefined): string =>
  `${(amount ?? 0) < 0 ? "-" : ""}$${formatDollars(Math.abs(amount ?? 0))}`;

/* "A, B and C"; past `most`, "and 3 smaller ones". */
export function listed(all: readonly string[], most = 8): string {
  const rest = all.length - most;
  const names = all.slice(0, most);
  if (rest > 0) names.push(rest === 1 ? "1 smaller one" : `${rest} smaller ones`);
  const last = names.pop() ?? "";
  return names.length > 0 ? `${names.join(", ")} and ${last}` : last;
}
