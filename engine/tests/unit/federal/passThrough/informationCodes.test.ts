/*
 * Box 20 codes that give an owner information and change no line by themselves
 * (irs-1065k1-inst-2025::sec::part-xiii::b04 to ::b10): noncash gifts (AH), section
 * 721(c) (AL), section 1061 (AM), farming (AN) and reportable transactions (AW).
 */

import { describe, expect, it } from "vitest";
import type { K1Box } from "../../../../src/facts/index.js";
import { fundReturn, INVESTS, type FundCase } from "./fundReturn.js";

const AGI = "form-1040.line.11a";
const LINE_41 = "schedule-e.1.line.41_total_income_or_loss";
const INTEREST: K1Box = { box: "5", amount: 3200 };
const GAIN: K1Box = { box: "9a", amount: 42000 };
const run = (boxes: K1Box[], holding: FundCase["holding"] = {}) =>
  fundReturn({ boxes, holding: { ...INVESTS, ...holding } });

describe("the information codes of box 20", () => {
  it.each(["AH", "AL", "AM", "AN", "AW"])("code %s leaves the return complete", (code) => {
    for (const amount of [undefined, 500]) {
      const result = run([INTEREST, { box: "20", code, amount }]);
      expect(result.value(AGI)).toBe(453200);
      expect(result.asked()).toEqual(run([INTEREST]).asked());
    }
  });

  it("an S corporation's code AW does too", () => {
    const boxes = [
      { box: "4", amount: 3200 },
      { box: "17", code: "AW" },
    ];
    expect(fundReturn({ sCorporation: true, boxes, holding: INVESTS }).value(AGI)).toBe(453200);
  });
});

describe("section 1061 information next to a long-term gain", () => {
  const boxes = [INTEREST, GAIN, { box: "20", code: "AM" }];

  it("waits for the owner's answer, and is a gap when the interest was for services", () => {
    expect(run(boxes).asked()).toEqual(["receivedForServices", ...run([INTEREST, GAIN]).asked()]);
    expect(run(boxes).gap(LINE_41)).toBeUndefined();
    expect(run(boxes, { receivedForServices: true }).gap(LINE_41)).toContain("box 20 code AM");
    expect(run(boxes, { receivedForServices: false }).value(AGI)).toBe(495200);
  });
});

describe("noncash gifts (code AH)", () => {
  const boxes = (gift: number) => [
    INTEREST,
    { box: "13", code: "C", amount: gift },
    { box: "20", code: "AH", amount: 100 },
  ];

  it("are a gap only when the basis is short", () => {
    const holding = { partnershipBasisAtStart: 0 };
    expect(run(boxes(3000), holding).value(AGI)).toBe(453200);
    expect(run(boxes(4000), holding).gap(LINE_41)).toContain("704(d)(3)");
  });
});
