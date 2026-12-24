/*
 * Whether the return that the engine makes of a family is the one that
 * expected.ts and lastYear.ts describe: its forms, what is still missing, and
 * what the year-over-year check asks. The amounts are compared by the golden run.
 */

import { isDeepStrictEqual } from "node:util";
import { evaluateScenario, pendingInputs, yearOverYear } from "../../../src/index.js";
import { catalog, FORMS } from "../../../src/registry.js";
import { defineFamily } from "./defineFamily.js";
import type { Confirmed, FamilyScenario } from "./family.js";
import { fileOfFact } from "./knownKeys.js";

const CALCULATORS = ["taxcalc", "tenforty", "policyengine"];

type Facts = FamilyScenario["facts"];
export type Evaluated = ReturnType<typeof evaluateScenario>;

/** The engine stopped at an answer of the wrong shape. */
export class UnreadableAnswer extends Error {}

function evaluate({ name, taxYear, decisions }: FamilyScenario, facts: Facts): Evaluated {
  const run = (rows: Facts) =>
    evaluateScenario({ filing: { id: name, taxYear }, facts: rows, decisions });
  try {
    return run(facts);
  } catch (error) {
    /* The engine names no fact: it is the one without which the return runs. */
    const isCause = (fact: Facts[number]) => {
      try {
        return run(facts.filter((other) => other !== fact)) !== undefined;
      } catch {
        return false;
      }
    };
    const causes = facts.filter(isCause).map(({ key }) => key);
    if (causes.length === 0) throw error;
    const files = causes.map((key) => `${key} (src/facts/kinds/${fileOfFact(key)})`).join(", ");
    const text = `the engine stops at the value of ${files}: ${(error as Error).message}`;
    throw new UnreadableAnswer(text, { cause: error });
  }
}

/** The return before the late documents, and with every document. */
export const evaluateBoth = (scenario: FamilyScenario): { early: Evaluated; all: Evaluated } => ({
  early: evaluate({ ...scenario, decisions: scenario.earlyDecisions }, scenario.early),
  all: evaluate(scenario, scenario.facts),
});

const filedForms = ({ forms }: Evaluated) =>
  [...forms.values()].filter(({ mustFile }) => mustFile.ok && mustFile.value);

/* Without its total a return tests little, so no list excuses a blank one. */
const TOTALS = ["form-1040.line.24", "form-540.line.64_total_tax"];

/** The forms it files against the declared ones, and lines that are blank behind a gap of the engine. */
export function filedProblems({ expected }: FamilyScenario, { all }: { all: Evaluated }): string[] {
  const { files, notConfirmed = [], engineErrors = {} } = expected;
  const filed = filedForms(all);
  const ids: string[] = filed.map(({ formId }) => formId);
  /* The blank lines by the gap behind them: one missing amount can empty a whole form. */
  const gaps = new Map<string, { reason: string; lines: string[] }>();
  for (const { fieldId, result } of filed.flatMap(({ fields }) => fields)) {
    if (result.ok || !result.behindGap) continue;
    const isExcused = notConfirmed.includes(fieldId) || fieldId in engineErrors;
    if (isExcused && !TOTALS.includes(fieldId)) continue;
    const { fieldId: root, reason } = result.behindGap;
    const { lines } = gaps.get(root) ?? { lines: [] };
    gaps.set(root, { reason, lines: [...lines, fieldId] });
  }
  return [
    ...ids
      .filter((formId) => !files.includes(formId))
      .map((formId) => `the return files ${formId}, which expected.files leaves out`),
    ...files
      .filter((formId) => !ids.includes(formId))
      .map((formId) => `expected.files has ${formId}, which the return does not file`),
    ...[...gaps].map(([root, { reason, lines }]) => {
      const total = lines.find((line) => TOTALS.includes(line));
      const shown =
        lines.length > 8
          ? `${lines.slice(0, 8).join(", ")} and ${lines.length - 8} more`
          : lines.join(", ");
      const way = total
        ? `The return has no ${total}: the engine cannot do this yet, so change what the story needs`
        : "Give what it needs, or list the lines in notConfirmed";
      return `blank for want of ${root}: ${shown}. ${reason} ${way}`;
    }),
  ];
}

/* How to give a fact that a line waits for. A fact that is there can still lack what the line reads. */
function howToGive({ family, facts }: FamilyScenario, key: string): string {
  const file = fileOfFact(key);
  const where = file ? ` (src/facts/kinds/${file})` : "";
  const isThere = facts.some((fact) => fact.key === key);
  if (!isThere) return `is missing: add it to answers${where}`;
  if (key.startsWith("dependent.")) {
    return `has no answer for it: add it to \`answers\` of the person in \`dependents\`${where}`;
  }
  const isAnswer = [...family.answers, ...(family.answersWhenAsked ?? [])].some(
    ([, other]) => other === key,
  );
  return isAnswer
    ? `is in answers with a value that it cannot use, or without a part: see what it holds${where}`
    : `is on a document without a part that it needs: give the part in the source${where}`;
}

/* The first line that waits for each fact, or its form: it says what the fact is for. */
function waitingLines(evaluated: Evaluated): Map<string, string> {
  const waiting = filedForms(evaluated).flatMap(({ formId, missingInputs, fields }) => [
    ...fields.flatMap(({ fieldId, result }) =>
      (result.ok ? [] : (result.missingFactKeys ?? [])).map((key) => [key, fieldId] as const),
    ),
    ...missingInputs.map((key) => [key, formId] as const),
  ]);
  return new Map(waiting.reverse());
}

/** What no answer, document or decision of the recipe gives. */
export function pendingProblems(
  scenario: FamilyScenario,
  { early, all }: { early: Evaluated; all: Evaluated },
): string[] {
  const { family } = scenario;
  /* A joint amount waits for this filer's share, which the check asks for. */
  const askedLater = (family.answersWhenAsked ?? []).map(([, key]) => key);
  const missing = (evaluated: Evaluated) => {
    const { pendingFacts, pendingDecisions, pendingAssumptions } = pendingInputs(evaluated);
    const waiting = waitingLines(evaluated);
    return [
      ...pendingFacts.map((key) => {
        const line = waiting.get(key);
        const reader = line ? `, which ${line} reads,` : "";
        return `the fact ${key}${reader} ${howToGive(scenario, key)}`;
      }),
      ...pendingDecisions.map((key) => `the decision ${key} is missing: add it to decisions`),
      ...pendingAssumptions.map((key) => `the engine assumes ${key}: add it to decisions`),
    ];
  };
  const inTheEnd = missing(all);
  const before = missing(early)
    .filter((text) => !inTheEnd.includes(text))
    .filter((text) => !askedLater.some((key) => /^the fact ([^ ,]+)/.exec(text)?.[1] === key));
  return [...inTheEnd, ...before.map((text) => `before the late documents ${text}`)];
}

const isNamed = (source: Confirmed): boolean =>
  typeof source === "string"
    ? CALCULATORS.includes(source)
    : source.cite.trim() !== "" && source.work.trim() !== "";

const asked = (evaluated: Evaluated): string[] =>
  yearOverYear(evaluated).questions.flatMap(({ ids }) => ids);

/* All that a fact can change: the lines of the return, what is still missing, and the questions. */
const outcomeOf = (evaluated: Evaluated): string =>
  JSON.stringify([
    filedForms(evaluated).map(({ formId, fields }) => [
      formId,
      fields.map(({ result }) => (result.ok ? result.value : null)),
    ]),
    pendingInputs(evaluated),
    yearOverYear(evaluated).questions,
  ]);

/**
 * Facts of `answersWhenAsked` that nobody asks for and no line reads. Each is left out in turn, or
 * has its first answer again: then something must wait for it, the check must ask, or a line changes.
 */
export function unaskedProblems(scenario: FamilyScenario, { all }: { all: Evaluated }): string[] {
  const { answers, answersWhenAsked = [] } = scenario.family;
  if (answersWhenAsked.length === 0) return [];
  const withAll = outcomeOf(all);
  return answersWhenAsked
    .map(([, key]) => key)
    .filter((key) => {
      const first = answers.find(([, other]) => other === key);
      const without = scenario.facts.flatMap((fact) =>
        fact.key !== key ? [fact] : first ? [{ ...fact, value: first[2] }] : [],
      );
      return outcomeOf(evaluate(scenario, without)) === withAll;
    })
    .map(
      (key) =>
        `${key} is in answersWhenAsked, and without it nothing is asked and no line changes: leave it out`,
    );
}

/**
 * A misread document that the check does not notice, unless its source says so. It is noticed when
 * the check asks something that it does not ask of the document read right.
 */
export function misreadProblems(
  scenario: FamilyScenario,
  { early }: { early: Evaluated },
): string[] {
  const { family, expected, lastYearCheck } = scenario;
  return family.sources.flatMap((source) => {
    const { misread, unnoticed, ...options } = source.options;
    const name = `${source.id}-${source.form}`;
    if (!misread) return unnoticed ? [`${name} says unnoticed, and nothing of it is misread`] : [];
    const sources = family.sources.map((each) => (each === source ? { ...each, options } : each));
    const right = defineFamily({ ...family, sources }, expected, lastYearCheck);
    if (isDeepStrictEqual(right.early, scenario.early)) {
      return [
        `misread of ${name} changes no fact: it is what the page says, or the document is late`,
      ];
    }
    const without = asked(evaluate({ ...right, decisions: right.earlyDecisions }, right.early));
    const isNoticed = asked(early).some((id) => !without.includes(id));
    if (isNoticed !== Boolean(unnoticed)) return [];
    return [
      isNoticed
        ? `the check notices the misread ${name}: leave out unnoticed`
        : `the check asks nothing about the misread ${name}: misread it so that it does, or say why not in unnoticed`,
    ];
  });
}

/* The total tax. Without it a family would pass with nothing said of its return. */
const TOTAL_TAX = "form-1040.line.24";

/** What is wrong with expected.ts itself. */
export function expectedProblems({ expected }: FamilyScenario): string[] {
  const { files, lines, notConfirmed = [], engineErrors = {} } = expected;
  const known = new Set<string>(FORMS.map(({ formId }) => formId));
  const ids = [...Object.keys(lines), ...notConfirmed];
  return [
    ...(TOTAL_TAX in lines
      ? []
      : [
          `expected.lines has no ${TOTAL_TAX}: a checker who has not seen the engine's numbers fills in the lines`,
        ]),
    ...files
      .filter((formId) => !known.has(formId))
      .map((formId) => `expected.files has ${formId}, which is no form of the engine`),
    ...files
      .filter((formId, index) => files.indexOf(formId) < index)
      .map((formId) => `expected.files has ${formId} twice`),
    ...ids
      .filter((id) => catalog.getField(id) === undefined)
      .map((id) => `${id} is no line of the engine`),
    ...ids
      .filter((id) => !files.some((formId) => id.startsWith(`${formId}.`)))
      .map((id) => `${id} is on a form that expected.files leaves out`),
    ...notConfirmed
      .filter((id) => id in lines)
      .map((id) => `${id} is in lines and in notConfirmed`),
    ...Object.entries(lines).flatMap(([id, [amount, ...sources]]) => [
      ...(Number.isFinite(amount) ? [] : [`${id} is ${amount}, which is no amount`]),
      ...(sources.length > 0 ? [] : [`${id} has no source: name what confirmed it`]),
      ...(sources.every(isNamed)
        ? []
        : [`${id} has a source that is none of ${CALCULATORS.join(", ")} or { cite, work }`]),
    ]),
    ...Object.keys(engineErrors)
      .filter((id) => !(id in lines))
      .map((id) => `engineErrors has ${id}, and lines has no right amount for it`),
  ];
}

/** What the year-over-year check asks against what lastYear.ts says a careful preparer asks. */
export function askedProblems(
  { lastYearCheck }: FamilyScenario,
  { early, all }: { early: Evaluated; all: Evaluated },
): string[] {
  const { mustAsk, mustNotAsk, explained = [] } = lastYearCheck;
  const [first, last] = [asked(early), asked(all)];
  const { settled, notes: noted } = yearOverYear(early);
  if (!settled) return ["the check asks nothing while a fact or a decision is missing"];
  const notes = noted.map(({ id }) => id);
  const reasons = new Map(mustNotAsk.map(({ id, why }) => [id, why]));
  const wanted = mustAsk.map(({ id }) => id);
  /* A late document or a new fact settles its question and raises no other. */
  const open = mustAsk
    .filter(({ answer }) => ["expected_change", "not_sure"].includes(answer.outcome))
    .map(({ id }) => id);
  const not = (list: string[], other: string[]) => list.filter((id) => !other.includes(id));
  return [
    ...not(first, wanted).map((id) =>
      reasons.has(id)
        ? `the check asks ${id}, and mustNotAsk says why it should not: ${reasons.get(id)}`
        : `the check asks ${id}, which lastYear.ts does not list`,
    ),
    ...not(wanted, first).map((id) => `mustAsk has ${id}, which the check does not ask`),
    ...not(
      explained.map(({ id }) => id),
      notes,
    ).map((id) => `explained has ${id}, which the check does not note`),
    ...not(last, open).map(
      (id) => `with every document and answer the check still asks ${id}: nothing settled it`,
    ),
    ...not(open, last).map(
      (id) => `${id} is settled in the end: its outcome is document_arrives or new_fact`,
    ),
  ];
}
