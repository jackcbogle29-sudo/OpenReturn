/*
 * This year's return held against last year's. It asks only when the answer
 * could change the return: a document proves a rise, so only a fall, a missing
 * source or two amounts that contradict are asked about. One cause gives one
 * question. What the law or a fact on file explains is a note.
 */

import { makeYearOverYearAnswerKey, type YearOverYearAnswerFactValue } from "../facts/index.js";
import { sum } from "../money.js";
import { pendingInputs, readyToFile } from "../pendingInputs.js";
import { filersChange, isSplit } from "../worksheets/priorYear/index.js";
import { compareCarryovers } from "./carryovers.js";
import { compareHousehold, jointSplit } from "./household.js";
import { compareLines } from "./lines.js";
import { explainedChanges } from "./notes.js";
import { compareSources } from "./sources.js";
import {
  dollars,
  listed,
  type Change,
  type ComparedScenario,
  type Note,
  type YearOverYear,
} from "./types.js";
import { namedIncome, readLastYear, readThisYear, type LastYear, type Source } from "./views.js";

/* A filer answers a short list. The rest are notes, for the CPA. */
export const MAX_QUESTIONS = 6;

/* A line that was misread, or left out, breaks the sum of the income lines. $10 is rounding. */
function linesNotRead({ year, lines }: LastYear): string[] {
  const { line1z, line2b, line3b, line4b, line5b, line6b, line7, line8, line9 } = lines;
  const income = sum(line1z, line2b, line3b, line4b, line5b, line6b, line7, line8);
  if (line9 !== undefined && Math.abs(income - line9) <= 10) return [];
  const why =
    line9 === undefined
      ? `The total income (line 9) of a ${year} Form 1040 was not read.`
      : `The income lines of the ${year} Form 1040 do not add up to its line 9, so one may be misread.`;
  return [`${why} Only who paid, the household and the carryovers are compared.`];
}

/* Schedule B names every payer, so a list that adds up to less than its line has lost one. */
function payersNotRead(last: LastYear): string[] {
  const lists = { interestPayers: "interest", dividendPayers: "dividends" } as const;
  return (["interestPayers", "dividendPayers"] as const).flatMap((list) => {
    const { rows, named, whole } = namedIncome(last, list);
    const isKnown = last.recurring[list]?.length && rows.every(({ amount }) => amount);
    if (!isKnown || named >= whole - 20) return [];
    return `The payers read from the ${last.year} return add up to ${dollars(named)} of its ${dollars(whole)} of ${lists[list]}, so the list of who paid may be incomplete.`;
  });
}

interface Comparison extends Pick<
  YearOverYear,
  "compared" | "whyNot" | "notes" | "checklist" | "lines"
> {
  changes: Change[];
  /* This year's payers that last year's return does not have. */
  fresh: Source[];
}

function compare(scenario: ComparedScenario): Comparison {
  const last = readLastYear(scenario);
  const now = readThisYear(scenario);
  const lastTaxYear = scenario.filing.taxYear - 1;
  if (last?.year !== lastTaxYear) {
    const whyNot = last ? `The return on file is for ${last.year}, not for ${lastTaxYear}.` : null;
    const nothing = { notes: [], checklist: [], lines: [], fresh: [] };
    return { compared: "nothing", whyNot, ...nothing, changes: jointSplit(now) };
  }

  const notRead = linesNotRead(last);
  /* Half the household left, so the two years' amounts are not comparable. */
  const isSplitYear = isSplit(
    filersChange(last.form1040.filingStatus, scenario.filingInfo.filingStatus),
  );
  const useLines = notRead.length === 0 && !isSplitYear;
  const sources = compareSources(last, now, isSplitYear);
  const household = compareHousehold(last, now);
  const found = [...sources.gone, ...[...sources.changes, ...household].map(({ id }) => id)];
  const lines = useLines ? compareLines(last, now, found) : { changes: [], unnamed: [], table: [] };

  const notes: Note[] = [...sources.notes, ...explainedChanges(last, now, useLines)];
  if (isSplitYear) {
    const text = `The ${last.year} return was joint and this one is not, so the lines are not compared.`;
    notes.unshift({ id: "note.status", text });
  }
  return {
    compared: notRead.length === 0 ? "all" : "sources_only",
    whyNot: [...notRead, ...payersNotRead(last)].join(" ") || null,
    changes: [
      ...sources.changes,
      ...household,
      ...lines.changes,
      ...compareCarryovers(last, now, sources.pairs, isSplitYear),
    ],
    notes,
    checklist: [...sources.checklist, ...lines.unnamed],
    lines: lines.table,
    fresh: sources.fresh,
  };
}

const inWords = (changes: readonly Change[]) => listed(changes.map(({ ask }) => ask));

/* "For each one, is a form still coming?" */
const forEach = (changes: readonly Change[], question: string): string =>
  changes.length > 1
    ? `For each one, ${question}`
    : question.charAt(0).toUpperCase() + question.slice(1);

function askAboutForms(changes: readonly Change[], fresh: readonly Source[], year: number): string {
  const missing = changes.filter(({ current }) => current === null);
  const fell = changes.filter(({ current }) => current !== null);
  /* A renamed bank or a moved account: the new name may answer the question. */
  const replacing = fresh
    .filter(({ family }) => missing.some(({ id }) => id.startsWith(`form.${family}.`)))
    .map(({ name }) => name);
  const sentences: string[] = [];
  if (missing.length > 0) {
    const isNew = replacing.length > 0 ? `; new in ${year}: ${listed(replacing)}` : "";
    sentences.push(
      `Your ${year - 1} return had ${inWords(missing)}, and nothing from them is in for ${year}${isNew}.`,
      forEach(missing, "is a form still coming, did it end, or did a new one replace it?"),
    );
  }
  if (fell.length > 0) {
    sentences.push(`Much less is in from ${inWords(fell)}. Is another form still coming?`);
  }
  return sentences.join(" ");
}

/* One question for the changes of one cause. year: the year of this return. */
function questionFor(changes: readonly Change[], fresh: readonly Source[], year: number): string {
  const [{ group, ask }] = changes as [Change];
  const lastReturn = `Your ${year - 1} return`;
  switch (group) {
    case "forms":
      return askAboutForms(changes, fresh, year);
    case "activities":
      return (
        `${lastReturn} had ${inWords(changes)}, and this one does not. ` +
        forEach(changes, "did you sell or close it, or is it still to be added?")
      );
    case "dependents":
      return (
        `${lastReturn} listed ${inWords(changes)} as ${changes.length > 1 ? "dependents" : "a dependent"}, ` +
        "and this one does not. Is that right?"
      );
    case "carryovers":
      return `${lastReturn} and your answers differ on ${inWords(changes)}. ${forEach(changes, "which is right?")}`;
    case undefined:
      return ask;
  }
}

/* The changes by cause, each with the largest first, and the cause with the most tax at stake first. */
function causesOf(changes: readonly Change[]): Change[][] {
  const causes = new Map<string, Change[]>();
  for (const change of [...changes].sort((one, other) => other.stake - one.stake)) {
    const cause = change.group ?? change.id;
    causes.set(cause, [...(causes.get(cause) ?? []), change]);
  }
  const stakeOf = (cause: Change[]) => cause.reduce((all, { stake }) => all + stake, 0);
  return [...causes.values()].sort((one, other) => stakeOf(other) - stakeOf(one));
}

/* An answer stands while both amounts stay within 10%, or $100, of where they were when it was given. */
const isNear = (then: number | null, now: number | null): boolean =>
  Math.abs((then ?? 0) - (now ?? 0)) <= Math.max(100, 0.1 * Math.abs(then ?? 0));

function answersThatStand(
  { facts }: ComparedScenario,
  changes: readonly Change[],
): YearOverYear["answered"] {
  const byKey = new Map(facts.map((fact) => [fact.key, fact]));
  return changes.flatMap(({ id, prior, current }) => {
    const fact = byKey.get(makeYearOverYearAnswerKey(id));
    const answer = fact?.value as YearOverYearAnswerFactValue | undefined;
    if (!answer || !isNear(answer.prior, prior) || !isNear(answer.current, current)) return [];
    return [{ id, outcome: answer.outcome, note: fact?.sourceNote ?? null }];
  });
}

/* Last year's joint amounts are pending themselves, and this check asks about them: they do not hold it up. */
function isSettled(scenario: ComparedScenario): boolean {
  const pending = pendingInputs(scenario);
  const joint = new Set(scenario.jointAmountsToDivide.map(({ key }) => key));
  const pendingFacts = pending.pendingFacts.filter((key) => !joint.has(key));
  return readyToFile({ ...pending, pendingFacts });
}

export function yearOverYear(scenario: ComparedScenario): YearOverYear {
  const { changes, notes, checklist, fresh, ...rest } = compare(scenario);
  const { taxYear } = scenario.filing;
  const settled = isSettled(scenario);
  const answered = answersThatStand(scenario, changes);
  const isAnswered = (id: string) => answered.some((answer) => answer.id === id);

  /* Answered ones keep their place, so an answer never brings up a seventh question. */
  const open = causesOf(changes.filter(({ when }) => settled || when === "now")).map((cause) =>
    cause.filter(({ id }) => !isAnswered(id)),
  );
  const asked = open.slice(0, MAX_QUESTIONS).filter((cause) => cause.length > 0);
  const notAsked = open.slice(MAX_QUESTIONS).flat();
  return {
    ...rest,
    settled,
    checklist: checklist.map((entry) =>
      isAnswered(entry.id) ? { ...entry, status: "answered" } : entry,
    ),
    questions: asked.map((cause) => ({
      ids: cause.map(({ id }) => id),
      ask: questionFor(cause, fresh, taxYear),
    })),
    answered,
    notes: [
      ...(settled ? notes : []),
      ...notAsked.map((change) => ({
        id: `note.not_asked.${change.id}`,
        text: questionFor([change], fresh, taxYear),
      })),
    ],
  };
}

/* Each change found, with its question and the two amounts that an answer is about. */
export function yearOverYearItems(
  scenario: ComparedScenario,
): ReadonlyMap<string, Pick<Change, "ask" | "prior" | "current">> {
  const { changes, fresh } = compare(scenario);
  const { taxYear } = scenario.filing;
  return new Map(
    changes.map((change) => {
      const { id, prior, current } = change;
      return [id, { ask: questionFor([change], fresh, taxYear), prior, current }];
    }),
  );
}
