/*
 * The capital gain that a K-1 passes on from property of the business itself, such as
 * goodwill, for an owner who works in it: "Gain or loss from the sale of property held in
 * a non-section 1411 trade or business" comes off on Form 8960 line 5b
 * (irs-8960-inst-2025::sec::line-5b-net-gain-or-loss-from-disposition-of::b01), and Form 461
 * counts it as the business's. The K-1 does not show it, so the owner is asked. Single,
 * Florida, wages of 400,000; worked by hand before the engine ran.
 */

import { describe, expect, it } from "vitest";
import type { K1HoldingFactValue } from "../../../../src/facts/index.js";
import { k1OpenQuestions } from "../../../../src/k1Questions/index.js";
import { evaluateK1s, limitedPartner, shareholder } from "../passThrough/k1Return.js";

const ASKED = "businessCapitalGain";
const works: K1HoldingFactValue = { stockBasisAtStart: 2000000, carriedLosses: {} };

const evaluate = (box1: number, gain: number, holding: K1HoldingFactValue = {}) =>
  evaluateK1s(
    shareholder(
      [
        { box: "1", amount: box1 },
        { box: "8a", amount: gain },
      ],
      { ...works, ...holding },
    ),
  );
type Run = ReturnType<typeof evaluate>;
const lineOf = (run: Run, line: string) => run.value("form-8960", `0.line.${line}`);
const asked = ({ result, pending }: Run) =>
  k1OpenQuestions({ ...result, pendingFacts: pending.pendingFacts }).flatMap(({ questions }) =>
    questions.flatMap(({ fields }) => fields as string[]),
  );

describe("a capital gain on property of a business the owner works in", () => {
  it("is asked for, and counts in full until the owner answers", () => {
    const run = evaluate(60000, 90000);
    expect(asked(run)).toContain(ASKED);
    // 3.8% x 90,000.
    expect(lineOf(run, "17")).toBe(3420);
  });

  it("comes out of net investment income as far as the owner says", () => {
    const goodwill = evaluate(60000, 90000, { businessCapitalGain: 90000 });
    expect(asked(goodwill)).not.toContain(ASKED);
    expect(lineOf(goodwill, "5a")).toBe(90000);
    expect(lineOf(goodwill, "5b")).toBe(-90000);
    expect(lineOf(goodwill, "17")).toBe(0);
    // 60,000 of it is from stocks: 2,280.
    const mixed = evaluate(60000, 90000, { businessCapitalGain: 30000 });
    expect(lineOf(mixed, "8")).toBe(60000);
    expect(lineOf(mixed, "17")).toBe(2280);
    const none = evaluate(60000, 90000, { businessCapitalGain: 0 });
    expect(asked(none)).not.toContain(ASKED);
    expect(lineOf(none, "5b")).toBeUndefined();
  });

  it("comes out for a loss with worksheet line 2(i)", () => {
    // Line 5a -3,000; line 2(g) 50,000 less 47,000 carried to 2026.
    const run = evaluate(60000, -50000, { businessCapitalGain: -50000 });
    expect(lineOf(run, "5a")).toBe(-3000);
    expect(lineOf(run, "5b")).toBe(3000);
    // Stock basis 20,000 + 0: 20,000 of the 50,000 is allowed, all of it the business's; 17,000 to 2026.
    const short = evaluate(0, -50000, { businessCapitalGain: -50000, stockBasisAtStart: 20000 });
    expect(lineOf(short, "5a")).toBe(-3000);
    expect(lineOf(short, "5b")).toBe(3000);
  });

  it("is not asked of an owner who does not work in it, whose gain counts", () => {
    const boxes = [
      { box: "1", amount: 60000 },
      { box: "9a", amount: 90000 },
    ];
    const run = evaluateK1s(limitedPartner(boxes, { businessCapitalGain: 90000 }));
    expect(asked(run)).not.toContain(ASKED);
    expect(lineOf(run, "5b")).toBeUndefined();
    expect(asked(evaluateK1s(limitedPartner(boxes)))).not.toContain(ASKED);
  });

  it("makes room for the business's losses on Form 461, with no second question", () => {
    const excess = (run: Run) => run.value("form-461", "0.line.16_excess_business_loss");
    // Form 461's own question is a fact of the whole return.
    const open = asked(evaluate(-800000, 90000));
    expect(open).toContain(ASKED);
    expect(open).not.toContain("whole_fact");
    // 800,000 - 313,000, and 800,000 - 90,000 - 313,000.
    const none = evaluate(-800000, 90000, { businessCapitalGain: 0 });
    expect(excess(none)).toBe(-487000);
    expect(asked(none)).not.toContain("whole_fact");
    expect(excess(evaluate(-800000, 90000, { businessCapitalGain: 90000 }))).toBe(-397000);
  });
});
