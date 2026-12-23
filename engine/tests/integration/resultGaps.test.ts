/*
 * Whole returns with nothing left to ask: one the engine could not figure is
 * not ready to file and names why; one whose gaps change no result is ready.
 */

import { describe, expect, it } from "vitest";
import { evaluateScenario, pendingInputs, readyToFile } from "../../src/index.js";
import { loadScenario } from "../scenarios/index.js";

/* The scenario's own facts, with some set or replaced. */
async function pendingOf(name: string, set: Record<string, string> = {}) {
  const { taxYear, facts, decisions } = await loadScenario(name);
  const given = Object.entries(set).map(([key, value]) => ({
    ...facts[0]!,
    id: `test-${key}`,
    category: "identity",
    key,
    value,
  }));
  return pendingInputs(
    evaluateScenario({
      filing: { id: name, taxYear },
      facts: [...given, ...facts.filter((fact) => !(fact.key in set))],
      decisions,
      authEmail: null,
    }),
  );
}

const NOTHING_TO_ASK = { pendingDecisions: [], pendingFacts: [], pendingAssumptions: [] };

describe("a return the engine could not figure is not ready to file", () => {
  it.each([
    ["garen", "Form 8854 Section C puts income of the year of expatriation on the return"],
    ["nesta", "uncollected social security tax in box 12 (code A or M)"],
    ["romanda", "Form 2555 reports a business or partnership on line 20a or 20b"],
  ])("%s: nothing is left to ask, and the gap is named once", async (name, reason) => {
    const pending = await pendingOf(name);
    expect(pending).toMatchObject(NOTHING_TO_ASK);
    expect(pending.notHandled).toHaveLength(1);
    expect(pending.notHandled[0]?.reason).toContain(reason);
    expect(readyToFile(pending)).toBe(false);
  });
});

describe("a gap that changes no result does not hold the return back", () => {
  /* Form 2441 lines 3 to 9c are blank behind line 30, and there is no tax for the credit to reduce. */
  it("tcb-ca-003 is ready to file once its occupations and phone are in", async () => {
    const pending = await pendingOf("tcb-ca-003", {
      "identity.occupation": "Teacher",
      "identity.phone": "5555550100",
      "identity.spouse.occupation": "Nurse",
    });
    expect(pending).toEqual({ ...NOTHING_TO_ASK, notHandled: [] });
    expect(readyToFile(pending)).toBe(true);
  });
});

/* It leaves the standard deduction blank, so the tax too, with no gap. */
describe("a date of birth the engine cannot read is asked again", () => {
  it.each([
    ["alex", "identity.dob"],
    ["lan", "identity.spouse.dob"],
  ])("%s: %s", async (name, key) => {
    const pending = await pendingOf(name, { [key]: "April 12, 1990" });
    expect(pending.pendingFacts).toEqual([key]);
    expect(readyToFile(pending)).toBe(false);
  });
});
