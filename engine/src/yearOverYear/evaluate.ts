/*
 * This year's return held against last year's. It asks only when the answer
 * could change the return: a document proves a rise, so only a fall, a missing
 * source or two amounts that contradict are asked about. One cause gives one
 * question. What the law or a fact on file explains is a note.
 */

import { makeYearOverYearAnswerKey, type YearOverYearAnswerFactValue } from "../facts/index.js";
import { sum } from "../money.js";
import { pendingInputs, readyToFile } from "../pendingInputs.js";
import { isSplitYear } from "../worksheets/priorYear/index.js";
import { compareCarryovers } from "./carryovers.js";
import { compareHousehold, jointSplit } from "./household.js";
import { compareLines, type ComparedLines } from "./lines.js";
import { explainedChanges } from "./notes.js";
import { compareSources, type ComparedSources } from "./sources.js";
import type { Change, ComparedScenario, Group, Note, YearOverYear } from "./types.js";
import { readLastYear, readThisYear, type LastYear } from "./views.js";

/* A filer answers a short list. The rest are notes, for the CPA. */
export const MAX_QUESTIONS = 6;
const MOST_NAMES = 8;

/* A line that was misread, or left out, breaks the sum of the income lines. */
const ROUNDING = 10;
function incomeAddsUp({ form1040 }: LastYear): boolean {
  const lines = form1040?.lines;
  if (lines?.line9 === undefined) return false;
  const { line1z, line2b, line3b, line4b, line5b, line6b, line7, line8 } = lines;
  const income = sum(line1z, line2b, line3b, line4b, line5b, line6b, line7, line8);
  return Math.abs(income - lines.line9) <= ROUNDING;
}

interface Comparison {
  compared: YearOverYear["compared"];
  whyNot: string | null;
  changes: Change[];
  notes: Note[];
  checklist: YearOverYear["checklist"];
  lines: YearOverYear["lines"];
  fresh: ComparedSources["fresh"];
}

const NOTHING: Comparison = {
  compared: "nothing",
  whyNot: null,
  changes: [],
  notes: [],
  checklist: [],
  lines: [],
  fresh: [],
};
const NO_LINES: ComparedLines = { changes: [], unnamed: [], table: [] };

function compare(scenario: ComparedScenario): Comparison {
  const last = readLastYear(scenario);
  if (!last) return NOTHING;
  const now = readThisYear(scenario);
  const lastTaxYear = scenario.filing.taxYear - 1;
  if (last.year !== lastTaxYear) {
    const whyNot = `The return on file is for ${last.year}, not for ${lastTaxYear}.`;
    return { ...NOTHING, whyNot, changes: jointSplit(now) };
  }

  const addsUp = incomeAddsUp(last);
  /* Half the household left, so the two years' lines are not comparable. */
  const splitYear = isSplitYear(last.form1040?.filingStatus, scenario.filingInfo.filingStatus);
  const sources = compareSources(last, now);
  const household = compareHousehold(last, now);
  const found = [...sources.changes, ...household].map(({ id }) => id);
  const useLines = addsUp && !splitYear;
  const lines = useLines
    ? compareLines(last, now, new Set<string>([...sources.gone, ...found]))
    : NO_LINES;
  const status = {
    id: "note.status",
    text: `The ${last.year} return was joint and this one is not, so the lines are not compared.`,
  };
  return {
    compared: addsUp ? "all" : "sources_only",
    whyNot: addsUp
      ? null
      : `The income lines of the ${last.year} Form 1040 do not add up to its line 9, so one may be misread. Only who paid, the household and the carryovers are compared.`,
    changes: [
      ...sources.changes,
      ...household,
      ...lines.changes,
      ...compareCarryovers(last, now, sources.pairs, splitYear),
    ],
    notes: [
      ...(splitYear ? [status] : []),
      ...sources.notes,
      ...explainedChanges(last, now, useLines),
    ],
    checklist: [...sources.checklist, ...lines.unnamed],
    lines: lines.table,
    fresh: sources.fresh,
  };
}

/* "A, B and C"; past MOST_NAMES, "and 3 smaller ones". */
function listed(all: readonly string[]): string {
  const names = all.slice(0, MOST_NAMES);
  const rest = all.length - names.length;
  if (rest > 0) names.push(rest === 1 ? "1 smaller one" : `${rest} smaller ones`);
  const last = names.pop()!;
  return names.length > 0 ? `${names.join(", ")} and ${last}` : last;
}

const inWords = (changes: readonly Change[]) => listed(changes.map(({ ask }) => ask));

function askAboutForms(changes: readonly Change[], fresh: Comparison["fresh"]): string {
  const missing = changes.filter(({ current }) => current === null);
  const fell = changes.filter(({ current }) => current !== null);
  /* A renamed bank or a moved account: the new name may answer the question. */
  const replacing = fresh
    .filter(({ family }) => missing.some(({ id }) => id.startsWith(`form.${family}.`)))
    .map(({ name }) => name);
  const sentences: string[] = [];
  if (missing.length > 0) {
    sentences.push(`Last year's return also had ${inWords(missing)}. Nothing from them is in.`);
    if (replacing.length > 0) sentences.push(`New this year: ${listed(replacing)}.`);
    sentences.push("For each: is a form still coming, did it end, or did a new one replace it?");
  }
  if (fell.length > 0) {
    sentences.push(`Less than half came from ${inWords(fell)}. Is another form still coming?`);
  }
  return sentences.join(" ");
}

const GROUP_ASKS: Record<Group, typeof askAboutForms> = {
  forms: askAboutForms,
  activities: (changes) =>
    `Last year's return had ${inWords(changes)}, and this one does not. For each: did you sell ` +
    "it or close it, or is it still to be added?",
  dependents: (changes) =>
    `Last year's return listed ${inWords(changes)} as a dependent, and this one does not. ` +
    "Is that right, and what changed?",
  carryovers: (changes) =>
    `Last year's return and your answers differ. The return gives ${inWords(changes)}. Which is right?`,
};

const questionFor = (changes: readonly Change[], fresh: Comparison["fresh"]): string => {
  const [{ group, ask }] = changes as [Change];
  return group ? GROUP_ASKS[group](changes, fresh) : ask;
};

/* The changes of one cause, largest first. */
interface Unit {
  changes: Change[];
  stake: number;
}

function byStake(changes: readonly Change[]): Unit[] {
  const causes = new Map<string, Change[]>();
  for (const change of [...changes].sort((one, other) => other.stake - one.stake)) {
    const cause = change.group ?? change.id;
    causes.set(cause, [...(causes.get(cause) ?? []), change]);
  }
  return [...causes.values()]
    .map((group) => ({ changes: group, stake: group.reduce((all, { stake }) => all + stake, 0) }))
    .sort((one, other) => other.stake - one.stake);
}

/* An answer stands while both amounts stay about where they were when it was given. */
const SAME = { share: 0.1, dollars: 100 };
const isNear = (then: number | null, now: number | null): boolean =>
  Math.abs((then ?? 0) - (now ?? 0)) <= Math.max(SAME.dollars, SAME.share * Math.abs(then ?? 0));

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
  const { compared, whyNot, changes, notes, checklist, lines, fresh } = compare(scenario);
  const settled = isSettled(scenario);
  const answered = answersThatStand(scenario, changes);
  const isAnswered = (id: string) => answered.some((answer) => answer.id === id);

  /* Answered ones keep their place, so an answer never brings up a seventh question. */
  const units = byStake(changes.filter(({ when }) => settled || when === "now"));
  const open = units.map((unit) => unit.changes.filter(({ id }) => !isAnswered(id)));
  const asked = open.slice(0, MAX_QUESTIONS).filter((unit) => unit.length > 0);
  const notAsked = open.slice(MAX_QUESTIONS).flat();
  return {
    compared,
    whyNot,
    settled,
    checklist: checklist.map((entry) =>
      isAnswered(entry.id) ? { ...entry, status: "answered" } : entry,
    ),
    questions: asked.map((unit) => ({
      ids: unit.map(({ id }) => id),
      ask: questionFor(unit, fresh),
    })),
    answered,
    notes: [
      ...(settled ? notes : []),
      ...notAsked.map((change) => ({
        id: `note.not_asked.${change.id}`,
        text: questionFor([change], fresh),
      })),
    ],
    lines,
  };
}

/* Each change found, with its question and the two amounts that an answer is about. */
export function yearOverYearItems(
  scenario: ComparedScenario,
): ReadonlyMap<string, Pick<Change, "ask" | "prior" | "current">> {
  const { changes, fresh } = compare(scenario);
  return new Map(
    changes.map((change) => {
      const { id, prior, current } = change;
      return [id, { ask: questionFor([change], fresh), prior, current }];
    }),
  );
}
