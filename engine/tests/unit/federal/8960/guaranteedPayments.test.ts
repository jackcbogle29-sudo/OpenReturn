/*
 * A partner's guaranteed payments on Form 8960 (lines.ts byEarnings, decision
 * 8960-2). Single, Florida, wages of 400,000 and no other investment income;
 * made-up entities. Every amount was worked by hand before the engine ran.
 */

import { describe, expect, it } from "vitest";
import type { K1Box } from "../../../../src/facts/index.js";
import { evaluateK1s, limitedPartner } from "../passThrough/k1Return.js";

const line = (run: ReturnType<typeof evaluateK1s>, id: string) =>
  run.value("form-8960", `0.line.${id}`);

/* An investor with these guaranteed payments, box 4c their total. */
const investor = (...boxes: K1Box[]) => evaluateK1s(limitedPartner(boxes));

describe("Form 8960 and a payment for the use of capital", () => {
  it("is net investment income, and files the form with nothing else", () => {
    const run = investor({ box: "4b", amount: 30000 }, { box: "4c", amount: 30000 });
    expect(line(run, "8")).toBe(30000);
    // 3.8% of 30,000.
    expect(line(run, "17")).toBe(1140);
  });

  it("comes out as far as the self-employment earnings hold it", () => {
    /* A partner who works there: services 50,000, capital 30,000, business income 20,000. */
    const working = (earnings: number) =>
      evaluateK1s(
        limitedPartner(
          [
            { box: "1", amount: 20000 },
            { box: "4a", amount: 50000 },
            { box: "4b", amount: 30000 },
            { box: "4c", amount: 80000 },
            { box: "14", code: "A", amount: earnings },
          ],
          { materiallyParticipated: true },
          { partnerType: "general" },
        ),
      );
    const without = working(70000);
    expect([line(without, "4b"), line(without, "8")]).toEqual([-70000, 30000]);
    const within = working(100000);
    expect([line(within, "4b"), line(within, "8")]).toEqual([-100000, 0]);
    // 10,000 of it, or of box 1: the K-1 does not say.
    expect(working(80000).gapOf("form-8960", "0.line.4b")).toMatch(
      /guaranteed payments for capital/,
    );
  });
});

describe("Form 8960 and a payment that no rule places", () => {
  it.each<[string, K1Box[]]>([
    ["for services, with no self-employment earnings", [{ box: "4a", amount: 30000 }]],
    ["printed only as a total", [{ box: "4c", amount: 30000 }]],
  ])("one %s is a named gap, not silence", (_, boxes) => {
    const run = investor(...boxes);
    expect(run.gapOf("form-8960", "0.line.4b")).toMatch(/guaranteed payments/);
    expect(run.value("form-1040", "line.11a")).toBe(430000);
  });
});
