/*
 * Client types and words for the comparison of this year with last year. Keep in
 * sync by hand with engine/src/yearOverYear/types.ts.
 */

import { formatWholeDollars } from "./format";

const FAMILY_LABELS = {
  wages: "wages",
  investment: "interest or dividends",
  k1: "K-1",
  retirement: "retirement payments",
  childcare: "child care",
  rental: "rental property",
  business: "business",
};

export interface ExpectedSource {
  id: string;
  family: keyof typeof FAMILY_LABELS;
  name: string | null;
  amount: number | null;
  status: "in" | "waiting" | "answered" | "not_expected";
}

export interface YearOverYear {
  compared: "all" | "sources_only" | "nothing";
  whyNot: string | null;
  settled: boolean;
  checklist: ExpectedSource[];
  questions: Array<{ ids: string[]; ask: string }>;
  answered: Array<{ id: string; outcome: "expected" | "not_sure"; note: string | null }>;
  notes: Array<{ id: string; text: string }>;
  lines: Array<{ title: string; prior: number | null; current: number | null }>;
}

const missing = ({ checklist }: YearOverYear): ExpectedSource[] =>
  checklist.filter(({ status }) => status === "waiting");

/* "First Prairie Bank · $1,840 · interest or dividends" */
function sourceLabel({ family, name, amount }: ExpectedSource): string {
  const who = name ?? "Payer not named on last year's return";
  const paid = amount === null ? [] : [formatWholeDollars(amount)];
  return [who, ...paid, FAMILY_LABELS[family]].join(" · ");
}

const counted = (count: number, one: string, many: string): string[] =>
  count === 0 ? [] : [`${count} ${count === 1 ? one : many}`];

/* "2 not in yet · 3 questions" */
export function comparisonStatus(comparison: YearOverYear): string {
  const open = [
    ...counted(missing(comparison).length, "not in yet", "not in yet"),
    ...counted(comparison.questions.length, "question", "questions"),
  ];
  if (open.length > 0) return open.join(" · ");
  return comparison.settled ? "Nothing to ask" : "Nothing to ask yet";
}

/* The sections of the card that have something to show, in reading order. */
export function comparisonSections(comparison: YearOverYear): Array<[string, string[]]> {
  const { questions, answered, notes, whyNot } = comparison;
  /* A question below the six that are asked: worth reading, not explained. */
  const isSmaller = ({ id }: { id: string }) => id.startsWith("note.not_asked.");
  const sections: Array<[string, string[]]> = [
    ["Not compared", whyNot === null ? [] : [whyNot]],
    ["Not in yet", missing(comparison).map(sourceLabel)],
    ["To answer", questions.map(({ ask }) => ask)],
    ["Answered", answered.flatMap(({ note }) => note ?? [])],
    ["Explained", notes.filter((note) => !isSmaller(note)).map(({ text }) => text)],
    ["Smaller changes", notes.filter(isSmaller).map(({ text }) => text)],
  ];
  return sections.filter(([, items]) => items.length > 0);
}
