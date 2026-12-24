/*
 * Where a K-1's box 9c (8c), unrecaptured section 1250 gain, goes on the worksheet
 * for Schedule D line 19 (decision schedule-d-7): line 5 for the entity's business
 * assets, a section 1231 gain that counts up to Form 4797 line 7; line 11 for any
 * other, inside box 9a (8a)
 * (irs-1065k1-inst-2025::sec::box-9c-unrecaptured-section-1250-gain::b01).
 */

import { describe, expect, it } from "vitest";
import { fundFact, fundReturn, INVESTS } from "../passThrough/fundReturn.js";

const LINE_19 = "schedule-d.1.line.19_unrecaptured_sec1250_gain";
const TAX = "form-1040.line.16";
const holding = { ...INVESTS, netIncomeSource: "none" as const };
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
    const boxes = (section1231: number) => [
      { box: "9a", amount: 100000 },
      { box: "9c", amount: 60000 },
      { box: "10", amount: section1231 },
    ];
    const facts = [noEarlierLoss];
    expect(fundReturn({ boxes: boxes(80000), holding, facts }).value(LINE_19)).toBe(60000);
    expect(fundReturn({ boxes: boxes(45000), holding, facts }).value(LINE_19)).toBe(45000);
  });
});
