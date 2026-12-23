/*
 * 1040bench-tb-02 has a QBI loss carryforward and no QBI. The engine files no
 * Form 8995 for that alone, so the scenario lists the form's lines in
 * knownMismatches. With the decision to file it, each line matches the key.
 */

import { expect, it } from "vitest";
import { dec } from "../../../helpers/bench1040.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { tb02Key } from "../../../scenarios/1040bench-tb-02/expected.js";
import { tb02Scenario } from "../../../scenarios/1040bench-tb-02/index.js";

it("Form 8995 of 1040bench-tb-02 matches the answer key when it files", () => {
  const { evaluate } = scenarioHarness(tb02Scenario);
  expect(evaluate().files("form-8995")).toBe(false);

  const filed = evaluate(tb02Scenario.facts, [
    ...tb02Scenario.decisions,
    dec("decisions.scope.must_file_8995", true, "The key files it."),
  ]);
  const key = tb02Key.forms["form-8995"]!;
  const lines = Object.keys(key).map((fieldId) => [
    fieldId,
    filed.value("form-8995", fieldId.replace("form-8995.", "")),
  ]);
  expect(Object.fromEntries(lines)).toEqual(key);
  // No QBI, so no deduction.
  expect(filed.value("form-1040", "line.13a") ?? 0).toBe(0);
});
