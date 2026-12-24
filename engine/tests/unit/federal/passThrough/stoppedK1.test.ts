/*
 * What a K-1 that a loss limit stops still sends to its lines: the income that no
 * limit can change. Single, Florida, wages of 400,000; made-up entities.
 */

import { describe, expect, it } from "vitest";
import type { K1Box } from "../../../../src/facts/index.js";
import { k1OpenQuestions } from "../../../../src/index.js";
import { evaluateK1s, limitedPartner, LP_NAME } from "./k1Return.js";

/* Box 23 with a box 1 profit: the engine has no statement of each activity. */
const stopped = (boxes: K1Box[]) =>
  evaluateK1s(
    limitedPartner(
      [{ box: "1", amount: 1000 }, ...boxes],
      {},
      { moreThanOnePassiveActivity: true },
    ),
  );

/* Such a K-1 prints code AR only next to an amount in code V, and its own box in Part II always. */
describe("a retirement plan's K-1", () => {
  const boxes = [
    { box: "1", amount: 900 },
    { box: "5", amount: 20 },
  ];

  it("stops when Part II says that the partner is one", () => {
    const run = evaluateK1s(limitedPartner(boxes, {}, { retirementPlan: true }));
    const reason = run.gapOf("schedule-e", "1.line.41_total_income_or_loss");
    expect(reason).toContain("take this K-1 off the return");
    expect(run.value("form-1040", "line.11a")).toBeUndefined();
  });

  it("is asked about with the owner's name", () => {
    const [k1] = limitedPartner(boxes);
    const { result, pending } = evaluateK1s([k1!]);
    const [open] = k1OpenQuestions({ ...result, pendingFacts: pending.pendingFacts });
    const owner = open?.questions.find(({ fields }) => fields.includes("owner"));
    expect(owner?.question).toMatch(/your own name.*IRA/);
  });
});

describe("a K-1 that the passive limit stops", () => {
  it("sends its portfolio income, and only its business income is a gap", () => {
    const run = stopped([
      { box: "5", amount: 50 },
      { box: "6a", amount: 70 },
      { box: "6b", amount: 40 },
      { box: "9a", amount: 300 },
      { box: "18", code: "A", amount: 15 },
    ]);
    expect(run.gapOf("schedule-e", "1.line.41_total_income_or_loss")).toContain(LP_NAME);
    expect(run.value("form-1040", "line.11a")).toBeUndefined();
    expect(run.value("form-1040", "line.2b")).toBe(50);
    expect(run.value("form-1040", "line.3a")).toBe(40);
    expect(run.value("form-1040", "line.3b")).toBe(70);
    expect(run.value("form-1040", "line.7a")).toBe(300);
  });

  it("sends no gain to a line that a loss of the K-1 also goes to", () => {
    const run = stopped([
      { box: "9a", amount: 300 },
      { box: "11", code: "ZZ", kind: "long_term_gain", amount: -100 },
    ]);
    expect(run.gapOf("schedule-d", "0.line.12_net_long_term_passthrough")).toContain(LP_NAME);
    expect(run.value("form-1040", "line.7a")).toBeUndefined();
  });
});
