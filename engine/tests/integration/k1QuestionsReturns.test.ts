import { setImmediate } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import { evaluateScenario, pendingInputs, type EvaluatedScenario } from "../../src";
import { isAtRiskFactKey, isK1HoldingFactKey, isStockBasisFactKey } from "../../src/facts";
import type { TaxFactRow } from "../../src/facts/rows";
import { k1OpenQuestions, type K1Question } from "../../src/k1Questions";
import { QUIET } from "../helpers/k1Answers";
import { loadScenario, scenarioNames } from "../scenarios";
import type { Scenario } from "../types";

/*
 * The scenarios' own K-1s with the owner's answers taken away. The questions ask
 * for them again one round at a time, each answered as the scenario has it, and
 * the return at the end must be the scenario's return: a question that is
 * missing leaves a wait, or a line with another number.
 */

const isOwnersAnswer = (key: string) =>
  isK1HoldingFactKey(key) || isStockBasisFactKey(key) || isAtRiskFactKey(key);

type Fields = Record<string, unknown>;

const run = (scenario: Scenario, facts: TaxFactRow[]) =>
  evaluateScenario({
    filing: { id: scenario.name, taxYear: scenario.taxYear },
    facts,
    decisions: scenario.decisions,
    authEmail: null,
  });

const linesOf = ({ forms }: EvaluatedScenario) =>
  Object.fromEntries(
    [...forms.values()].flatMap((form) =>
      form.fields.map((field) => [
        field.fieldId,
        field.result.ok ? field.result.value : "not known",
      ]),
    ),
  );

/*
 * Form 7203 lines 3m and 13, other items, which no question asks for: the owner
 * names them from the statement. A scenario that has them keeps them.
 */
function otherItemsOf(fact: TaxFactRow): TaxFactRow[] {
  const { adjustments } = fact.value as { adjustments?: Fields };
  if (!isStockBasisFactKey(fact.key) || adjustments === undefined) return [];
  const { otherIncreases, otherDecreases } = adjustments;
  if (otherIncreases === undefined && otherDecreases === undefined) return [];
  return [{ ...fact, value: { adjustments: { otherIncreases, otherDecreases } } }];
}

/* The scenario's answer to one field; one it does not have is "no", "none" or 0. */
function answerOf(field: string, original: Fields): Fields {
  const [first, second] = field.split(".");
  // Form 6198 has two methods; the scenario's own facts have the one its owner used.
  if (first === "atRisk") return original;
  if (first === "stockBasis") return { [second]: original[second] };
  if (first === "section163j") {
    const amounts = original.section163j as Fields | undefined;
    return { section163j: { ...amounts, [second]: amounts?.[second] ?? 0 } };
  }
  return { [first]: original[first] ?? QUIET[first as keyof typeof QUIET] };
}

/* The facts with one question answered. */
function withAnswer(scenario: Scenario, facts: TaxFactRow[], question: K1Question): TaxFactRow[] {
  const original = scenario.facts.find((fact) => fact.key === question.factKey);
  if (question.fields[0] === "whole_fact") return [noneOf(scenario, question.factKey), ...facts];
  const before = facts.find((fact) => fact.key === question.factKey);
  const value = question.fields.reduce<Fields>(
    (fields, field) => ({ ...fields, ...answerOf(field, (original?.value ?? {}) as Fields) }),
    { ...(before?.value as Fields | undefined) },
  );
  const row = { ...(original ?? scenario.facts[0]), key: question.factKey, category: "k1", value };
  const category = original?.category ?? row.category;
  return [{ ...row, category }, ...facts.filter((fact) => fact.key !== question.factKey)];
}

/* A fact of the whole return that the scenario does not have, answered with none. */
function noneOf({ facts: [row] }: Scenario, key: string): TaxFactRow {
  const isCredit = key.startsWith("ca_pte_elective_credit.");
  const value = isCredit ? { entityName: "Acme", entityId: "1", credit: 0 } : 0;
  return { ...row, key, category: isCredit ? "state_local_tax" : "estimated_payments", value };
}

const ROUNDS = 6;

function answered(scenario: Scenario) {
  let facts = scenario.facts.flatMap((fact) =>
    isOwnersAnswer(fact.key) ? otherItemsOf(fact) : [fact],
  );
  for (let round = 0; round < ROUNDS; round += 1) {
    const result = run(scenario, facts);
    const open = k1OpenQuestions({ ...result, pendingFacts: pendingInputs(result).pendingFacts });
    const questions = open.flatMap((each) => each.questions);
    if (questions.length === 0) return { result, facts };
    facts = questions.reduce((all, question) => withAnswer(scenario, all, question), facts);
  }
  throw new Error(`${scenario.name}: still asking after ${ROUNDS} rounds`);
}

const names = scenarioNames();
const loaded = await Promise.all(names.map((name) => loadScenario(name)));
const withK1s = loaded.filter(({ facts }) => facts.some((fact) => isOwnersAnswer(fact.key)));

describe("the K-1 questions on the scenarios' returns", () => {
  it.each(withK1s.map((scenario) => [scenario.name, scenario] as const))(
    "%s: the answers give the same return",
    { timeout: 120_000 },
    async (_name, scenario) => {
      // Vitest's worker reports between turns of the event loop.
      await setImmediate();
      const { result: after, facts } = answered(scenario);
      const known = new Set(scenario.facts.map(({ key }) => key));
      const before = run(scenario, [
        ...facts.filter(({ key }) => !known.has(key) && !isOwnersAnswer(key)),
        ...scenario.facts,
      ]);
      expect(pendingInputs(after)).toEqual(pendingInputs(before));
      expect(linesOf(after)).toEqual(linesOf(before));
    },
  );
});
