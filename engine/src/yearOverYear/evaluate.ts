/*
 * This year's return held against last year's. It asks only when the answer
 * could change the return: a document proves a rise, so only a fall, a missing
 * source or two amounts that contradict are asked about. One cause gives one
 * question. What the law or a fact on file explains is a note.
 */

import { makeYearOverYearAnswerKey, type YearOverYearAnswerFactValue } from "../facts/index.js";
import { sum } from "../money.js";
import { pendingInputs, readyToFile } from "../pendingInputs.js";
import { filersOf, isSplit } from "../worksheets/priorYear/index.js";
import { compareCarryovers } from "./carryovers.js";
import { anotherPersons, compareHousehold } from "./household.js";
import { bothYears, compareLines } from "./lines.js";
import { explainedChanges } from "./notes.js";
import { questionFor, type Asking } from "./questions.js";
import { compareSources } from "./sources.js";
import { dollars, RANK, type Change, type ComparedScenario, type YearOverYear } from "./types.js";
import { namedIncome, readLastYear, readThisYear, type LastYear } from "./views.js";

/* A filer answers a short list. The rest are notes, for the CPA. A missing form is always asked. */
export const MAX_QUESTIONS = 6;

/* Cents printed with no point: everything is about 100 times this year's, and still adds up. */
function isReadInCents(table: YearOverYear["lines"]): boolean {
  const ratios = table.flatMap(({ prior, current }) => (prior && current ? [prior / current] : []));
  return ratios.length >= 3 && ratios.every((ratio) => ratio > 50 && ratio < 200);
}

/* A line that was misread, or left out, breaks the sum of the income lines. $10 is rounding. */
function linesNotRead({ year, lines }: LastYear, table: YearOverYear["lines"]): string[] {
  const { line1z, line2b, line3b, line4b, line5b, line6b, line7, line8, line9 } = lines;
  const income = sum(line1z, line2b, line3b, line4b, line5b, line6b, line7, line8);
  const inCents = isReadInCents(table);
  if (line9 !== undefined && Math.abs(income - line9) <= 10 && !inCents) return [];
  const why = inCents
    ? `Every amount of the ${year} return is about 100 times this year's, so the cents may have been read as dollars.`
    : line9 === undefined
      ? `The total income (line 9) of the ${year} Form 1040 was not read.`
      : `The income lines of the ${year} Form 1040 do not add up to its line 9, so one may be misread.`;
  return [`${why} Only who paid, the household and the carryovers are compared.`];
}

/* Schedule B names every payer, so a list that adds up to less than its line has lost one, and one that adds up to more has a wrong row. */
function payersNotRead(last: LastYear): string[] {
  const lists = { interestPayers: "interest", dividendPayers: "dividends" } as const;
  return (["interestPayers", "dividendPayers"] as const).flatMap((list) => {
    const { rows, named, whole } = namedIncome(last, list);
    const isKnown = last.recurring[list]?.length && rows.every(({ amount }) => amount);
    if (!isKnown || Math.abs(named - whole) <= 20) return [];
    const added = `The payers read from the ${last.year} return add up to ${dollars(named)}`;
    return named < whole
      ? `${added} of its ${dollars(whole)} of ${lists[list]}, so the list of who paid may be incomplete.`
      : `${added}, more than its ${dollars(whole)} of ${lists[list]}, so a payer may be listed twice or misread.`;
  });
}

interface Comparison extends Pick<
  YearOverYear,
  "compared" | "whyNot" | "notes" | "checklist" | "lines"
> {
  changes: Change[];
  asking: Asking;
}

function compare(scenario: ComparedScenario): Comparison {
  const last = readLastYear(scenario);
  const now = readThisYear(scenario);
  const lastTaxYear = scenario.filing.taxYear - 1;
  const asking: Asking = { year: scenario.filing.taxYear, fresh: [], isSplitYear: false };
  const nothing = (whyNot: string | null, changes: Change[] = []): Comparison => {
    return { compared: "nothing", whyNot, changes, notes: [], checklist: [], lines: [], asking };
  };
  if (last?.year !== lastTaxYear) {
    const whyNot = last ? `The return on file is for ${last.year}, not for ${lastTaxYear}.` : null;
    return nothing(whyNot);
  }
  const wrongFile = anotherPersons(last, now);
  if (wrongFile) {
    return nothing(`The ${last.year} return on file is for another person.`, [wrongFile]);
  }

  const table = bothYears(last, now);
  const notRead = linesNotRead(last, table);
  /* Half the household left, so the two years' amounts are not comparable. */
  const isSplitYear = isSplit(filersOf(last.form1040, scenario.filingInfo));
  const isRead = notRead.length === 0;
  const useLines = isRead && !isSplitYear;
  const sources = compareSources(last, now, { isRead, isSplitYear });
  const household = compareHousehold(last, now, isRead);
  const found = [...sources.gone, ...[...sources.changes, ...household].map(({ id }) => id)];
  const lines = useLines ? compareLines(last, now, found) : { changes: [], unnamed: [], notes: [] };

  return {
    compared: isRead ? "all" : "sources_only",
    whyNot: [...notRead, ...payersNotRead(last)].join(" ") || null,
    changes: [
      ...sources.changes,
      ...household,
      ...lines.changes,
      ...compareCarryovers(last, now, sources.pairs, isSplitYear),
    ],
    notes: [
      ...sources.notes,
      ...lines.notes,
      ...explainedChanges(last, now, { useLines, isSplitYear }),
    ],
    checklist: [...sources.checklist, ...lines.unnamed],
    lines: useLines ? table : [],
    asking: { ...asking, fresh: sources.fresh, isSplitYear },
  };
}

/* The changes by cause, each with the largest first: the causes by rank, then by the tax at stake. */
function causesOf(changes: readonly Change[]): Change[][] {
  const causes = new Map<string, Change[]>();
  for (const change of [...changes].sort((one, other) => other.stake - one.stake)) {
    const cause = change.group ?? change.id;
    causes.set(cause, [...(causes.get(cause) ?? []), change]);
  }
  const stakeOf = (cause: Change[]) => cause.reduce((all, { stake }) => all + stake, 0);
  return [...causes.values()].sort(
    (one, other) => one[0]!.rank - other[0]!.rank || stakeOf(other) - stakeOf(one),
  );
}

/* An answer stands while both amounts stay within 10%, or $100, of where they were when it was given. */
const isNear = (then: number | null, now: number | null): boolean =>
  Math.abs((then ?? 0) - (now ?? 0)) <= Math.max(100, 0.1 * Math.abs(then ?? 0));

/* An answer about pending facts stands until the question asks for another. */
const covers = (answer: YearOverYearAnswerFactValue, keys: readonly string[] = []): boolean =>
  keys.every((key) => answer.keys?.includes(key));

function answersThatStand(
  { facts }: ComparedScenario,
  changes: readonly Change[],
): YearOverYear["answered"] {
  const byKey = new Map(facts.map((fact) => [fact.key, fact]));
  return changes.flatMap(({ id, prior, current, keys }) => {
    const fact = byKey.get(makeYearOverYearAnswerKey(id));
    const answer = fact?.value as YearOverYearAnswerFactValue | undefined;
    if (!answer || !covers(answer, keys)) return [];
    if (!isNear(answer.prior, prior) || !isNear(answer.current, current)) return [];
    return [{ id, outcome: answer.outcome, note: fact?.sourceNote ?? null }];
  });
}

/* A pending fact that this check asks for itself does not hold it up. */
function isSettled(scenario: ComparedScenario, changes: readonly Change[]): boolean {
  const pending = pendingInputs(scenario);
  const askedHere = new Set(changes.flatMap(({ keys }) => keys ?? []));
  const pendingFacts = pending.pendingFacts.filter((key) => !askedHere.has(key));
  return readyToFile({ ...pending, pendingFacts });
}

export function yearOverYear(scenario: ComparedScenario): YearOverYear {
  const { changes, notes, checklist, asking, ...rest } = compare(scenario);
  const settled = isSettled(scenario, changes);
  const answered = answersThatStand(scenario, changes);
  const isAnswered = (id: string) => answered.some((answer) => answer.id === id);

  const causes = causesOf(changes.filter(({ when }) => settled || when === "now"));
  const forms = causes.filter(([change]) => change!.rank <= RANK.form).length;
  const most = Math.max(MAX_QUESTIONS, forms);
  /* Answered ones keep their place, so an answer never brings up a seventh question. */
  const open = causes.map((cause) => cause.filter(({ id }) => !isAnswered(id)));
  const asked = open.slice(0, most).filter((cause) => cause.length > 0);
  const notAsked = open.slice(most).flat();
  return {
    ...rest,
    settled,
    checklist: checklist.map((entry) =>
      isAnswered(entry.id) ? { ...entry, status: "answered" } : entry,
    ),
    questions: asked.map((cause) => ({
      ids: cause.map(({ id }) => id),
      ask: questionFor(cause, asking),
    })),
    answered,
    notes: [
      ...(settled ? notes : []),
      ...notAsked.map((change) => ({
        id: `note.not_asked.${change.id}`,
        text: questionFor([change], asking),
      })),
    ],
  };
}

/* Each change found, with its question and what an answer is about: two amounts, or pending facts. */
export function yearOverYearItems(
  scenario: ComparedScenario,
): ReadonlyMap<string, Pick<Change, "ask" | "prior" | "current" | "keys">> {
  const { changes, asking } = compare(scenario);
  return new Map(
    changes.map((change) => {
      const { id, prior, current, keys } = change;
      return [id, { ask: questionFor([change], asking), prior, current, keys }];
    }),
  );
}
