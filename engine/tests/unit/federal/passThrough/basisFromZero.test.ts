/*
 * A partner's basis on January 1 when the owner does not know it: "a partner may only
 * claim their share of a partnership loss ... to the extent it doesn't exceed their
 * adjusted basis" (irs-1065k1-inst-2025::sec::basis-limitations::b01), and "Basis
 * can't be less than zero" (::line-1::b01). When the year's income covers every loss,
 * deduction and distribution, no line depends on it.
 */

import { describe, expect, it } from "vitest";
import type { K1Box } from "../../../../src/facts/index.js";
import { fundReturn, INVESTS, type FundCase } from "./fundReturn.js";

const AGI = "form-1040.line.11a";
const UNKNOWN = { ...INVESTS, partnershipBasisAtStart: undefined };
/* $45,200 of income: 450,000 + 45,200 is the AGI. */
const INCOME: K1Box[] = [
  { box: "5", amount: 3200 },
  { box: "9a", amount: 42000 },
];
const run = (more: K1Box[], holding: FundCase["holding"] = UNKNOWN) =>
  fundReturn({ boxes: [...INCOME, ...more], holding });

const COVERED: Array<[string, K1Box]> = [
  ["a gift", { box: "13", code: "A", amount: 600 }],
  ["an expense nobody deducts", { box: "13", code: "AE", amount: 900 }],
  ["investment interest", { box: "13", code: "H", amount: 900 }],
  ["a distribution", { box: "19", code: "A", amount: 5000 }],
  ["a distribution of all of the income", { box: "19", code: "A", amount: 45200 }],
  ["a loss", { box: "8", amount: -45200 }],
];

describe("the basis on January 1 is not known", () => {
  it.each(COVERED)("changes nothing with %s that the income covers", (_, item) => {
    const result = run([item]);
    expect(result.value(AGI)).toBe(run([item], INVESTS).value(AGI));
    expect(result.value(AGI)).toBeGreaterThan(449000);
    expect(result.asked()).not.toContain("partnershipBasisAtStart");
    expect(result.asked()).not.toContain("capitalContributions");
  });

  it("is waited for when the income does not cover the item", () => {
    const more: K1Box[][] = [
      [{ box: "19", code: "A", amount: 45201 }],
      [{ box: "8", amount: -45201 }],
      [
        { box: "8", amount: -40000 },
        { box: "19", code: "A", amount: 5201 },
      ],
    ];
    for (const boxes of more) {
      const result = run(boxes);
      expect(result.value(AGI)).toBeUndefined();
      expect(result.asked()).toContain("partnershipBasisAtStart");
    }
  });

  it("is waited for when the interest was sold", () => {
    const sold = { ...UNKNOWN, disposedOfEntirely: true, gainOnDisposition: 0 };
    expect(run([], sold).value(AGI)).toBeUndefined();
  });

  it("counts a loss carried from an earlier year", () => {
    const carried = (longTerm: number) => ({
      ...UNKNOWN,
      carriedLosses: { basis: { netLongTermCapitalLoss: longTerm } },
    });
    expect(run([], carried(2000)).value(AGI)).toBe(493200);
    expect(run([], carried(46000)).value(AGI)).toBeUndefined();
  });
});
