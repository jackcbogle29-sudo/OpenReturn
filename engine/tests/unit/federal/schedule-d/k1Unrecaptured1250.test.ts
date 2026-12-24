/*
 * Where a K-1's box 9c (8c), unrecaptured section 1250 gain, goes on the worksheet
 * for Schedule D line 19 (decision schedule-d-7): line 5 for the entity's business
 * assets, a section 1231 gain that counts up to Form 4797 line 7; line 11 for any
 * other, inside box 9a (8a). The statement's kind decides when the K-1 has both
 * (irs-1065k1-inst-2025::sec::box-9c-unrecaptured-section-1250-gain::b01).
 */

import { describe, expect, it } from "vitest";
import type { K1Box, K1BoxKind } from "../../../../src/facts/index.js";
import { fundFact, fundReturn, INVESTS } from "../passThrough/fundReturn.js";

const LINE_19 = "schedule-d.1.line.19_unrecaptured_sec1250_gain";
const TAX = "form-1040.line.16";
const holding = { ...INVESTS, netIncomeSource: "none" as const, carriedLosses: {} };
const noEarlierLoss = fundFact(
  "business_property_sale",
  "business_property_sale.nonrecaptured_section_1231_losses",
  0,
);

describe("a K-1's unrecaptured section 1250 gain", () => {
  it("counts in full with no section 1231 gain on the K-1: a fund that holds REITs", () => {
    const result = fundReturn({
      boxes: [
        { box: "9a", amount: 100000 },
        { box: "9c", amount: 60000 },
      ],
      holding,
    });
    expect(result.value(LINE_19)).toBe(60000);
    /*
     * Taxable income 550,000 - 15,750 = 534,250, 434,250 of it ordinary:
     * 57,231 + 35% x (434,250 - 250,525) = 121,534.75; 15% x 40,000 = 6,000; 25% x 60,000 = 15,000.
     */
    expect(result.value(TAX)).toBe(142535);
  });

  it("counts in full there whatever the statement calls it", () => {
    const boxes: K1Box[] = [
      { box: "9a", amount: 100000 },
      { box: "9c", amount: 60000, kind: "business" },
    ];
    expect(fundReturn({ boxes, holding }).value(LINE_19)).toBe(60000);
  });

  it("does the same for an S corporation's box 8c", () => {
    const result = fundReturn({
      sCorporation: true,
      boxes: [
        { box: "8a", amount: 20000 },
        { box: "8c", amount: 5000 },
      ],
      holding,
    });
    expect(result.value(LINE_19)).toBe(5000);
  });

  it("is limited to Form 4797 line 7 when the K-1 has a section 1231 gain", () => {
    const boxes = (section1231: number, kind?: "business") => [
      { box: "9a", amount: 100000 },
      { box: "9c", amount: 60000, kind },
      { box: "10", amount: section1231 },
    ];
    const facts = [noEarlierLoss];
    expect(fundReturn({ boxes: boxes(80000), holding, facts }).value(LINE_19)).toBe(60000);
    const capped = fundReturn({ boxes: boxes(45000, "business"), holding, facts });
    expect(capped.value(LINE_19)).toBe(45000);
  });
});

/* More gain than box 10 has: a part inside box 9a, or box 10 net of a loss on other property. */
describe("a box 9c above box 10", () => {
  const withKinds = (...parts: Array<[amount: number | undefined, kind?: K1BoxKind]>) => ({
    boxes: [
      { box: "9a", amount: 100000 },
      ...parts.map(([amount, kind]) => ({ box: "9c", amount, kind })),
      { box: "10", amount: 500 },
    ],
    holding,
    facts: [noEarlierLoss],
  });

  it("asks what the statement calls it, and nothing else", () => {
    const result = fundReturn(withKinds([60000]));
    expect(result.value(TAX)).toBeUndefined();
    expect(result.asked()).toEqual(["boxes.kind"]);
  });

  it("asks the same when the box prints STMT, and only the total with no box 10", () => {
    const { boxes, ...given } = withKinds([undefined]);
    expect(fundReturn({ ...given, boxes }).asked()).toEqual(["boxes.kind"]);
    expect(fundReturn({ ...given, boxes: boxes.slice(0, 2) }).asked()).toEqual(["boxes.amount"]);
  });

  it("counts the part of another type in full", () => {
    const result = fundReturn(withKinds([500, "business"], [59500, "other"]));
    expect(result.asked()).toEqual([]);
    expect(result.value(LINE_19)).toBe(60000);
    /* 100,500 of gain on top of 434,250: 121,535 + 15% x 40,500 = 6,075 + 25% x 60,000 = 15,000. */
    expect(result.value(TAX)).toBe(142610);
  });

  it("asks for a section 1231 loss too, and not when the K-1 has more than enough gain", () => {
    const [longTerm, unrecaptured] = withKinds([60000]).boxes;
    const boxes = (amount: number) => [longTerm, unrecaptured, { box: "10", amount }];
    const facts = [noEarlierLoss];
    const asked = (amount: number) => fundReturn({ boxes: boxes(amount), holding, facts }).asked();
    expect(asked(-5000)).toContain("boxes.kind");
    expect(asked(60000)).toEqual([]);
  });

  it("does the same for an S corporation's boxes 8c and 9", () => {
    const boxes = (...parts: K1Box[]) => [
      { box: "8a", amount: 100000 },
      ...parts,
      { box: "9", amount: 500 },
    ];
    const given = { sCorporation: true, holding, facts: [noEarlierLoss] };
    const asked = fundReturn({ ...given, boxes: boxes({ box: "8c", amount: 60000 }) });
    expect(asked.asked()).toEqual(["boxes.kind"]);
    const answered = fundReturn({
      ...given,
      boxes: boxes(
        { box: "8c", amount: 500, kind: "business" },
        { box: "8c", amount: 59500, kind: "other" },
      ),
    });
    expect(answered.value(LINE_19)).toBe(60000);
  });
});
