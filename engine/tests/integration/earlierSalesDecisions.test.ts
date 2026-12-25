/* Use the forms the return actually files, even when its sample checks only a subset. */
import { expect, it } from "vitest";
import { evaluateScenario, pendingInputs } from "../../src/index.js";
import { decisionRow } from "../helpers/fixtureBuilders.js";
import { decisionsWithPreparerStyle } from "../helpers/preparer.js";
import { loadScenarios, type Scenario } from "../scenarios/index.js";

const scenarios = await loadScenarios();
const keys = ["decisions.scope.must_file_schedule_d", "decisions.scope.must_file_8949"];

function filed(scenario: Scenario, earlierNo: boolean) {
  const { name, userId, taxYear, facts } = scenario;
  const decisions = decisionsWithPreparerStyle(scenario);
  const result = evaluateScenario({
    filing: { id: name, taxYear },
    facts,
    decisions: earlierNo
      ? [
          ...decisions.filter((row) => !keys.includes(row.decisionKey)),
          ...keys.map((key) =>
            decisionRow({ userId, taxYear, key, decision: false, rationale: "Before the sale" }),
          ),
        ]
      : decisions,
    authEmail: null,
  });
  const lines = new Map<string, Map<string, unknown>>();
  for (const [id, form] of result.forms) {
    if (!form.mustFile.ok || !form.mustFile.value) continue;
    lines.set(
      id,
      new Map(
        form.fields.map(({ fieldId, result }) => [
          fieldId,
          result.ok ? result.value : result.reason,
        ]),
      ),
    );
  }
  return { lines, pending: pendingInputs(result) };
}

// Small groups keep slow whole-return checks out of one long synchronous test.
for (let start = 0; start < scenarios.length; start += 12) {
  const group = scenarios.slice(start, start + 12);
  it(`keeps all filed lines with no on both sales forms: ${group[0].name} through ${group.at(-1)!.name}`, async () => {
    for (const scenario of group) {
      await new Promise<void>((resolve) => setImmediate(resolve));
      const before = filed(scenario, false);
      const files = before.lines.has("schedule-d") || before.lines.has("form-8949");
      if (["bain", "dobraine"].includes(scenario.name)) expect(files).toBe(true);
      if (files) expect.soft(filed(scenario, true), scenario.name).toEqual(before);
    }
  });
}
