/*
 * The alternative minimum tax items of a partnership's K-1 (box 17) and an S
 * corporation's (box 15) on Form 6251, and on nothing else
 * (irs-1065k1-inst-2025::sec::box-17-alternative-minimum-tax::b01, decision 6251-3).
 * The base is a single filer with $450,000 of wages and the standard deduction.
 */

import { describe, expect, it } from "vitest";
import { AMT_ADJUSTMENT_KEYS, type K1Box } from "../../../../src/facts/index.js";
import { fundFact, fundReturn, INVESTS, type FundCase } from "../passThrough/fundReturn.js";

const line = (name: string) => `form-6251.0.line.${name}`;
const DEPLETION = line("2d_depletion");
const DISPOSITION = line("2k_disposition_of_property");
const DEPRECIATION = line("2l_post_1986_depreciation");
const PASSIVE = line("2m_passive_activities");
const LOSS_LIMITS = line("2n_loss_limitations");
const WELLS = line("2t_intangible_drilling_costs");
const OTHER = line("3_other_adjustments");
const AGI = "form-1040.line.11a";
const TOTAL_TAX = "form-1040.line.24";

const WORKS = { tradesFinancialInstruments: false, materiallyParticipated: true };
/* Form 6251 on the return, so that its lines can be read. */
const FILED = { "decisions.scope.must_file_6251": true };
const amt = (code: string, amount?: number): K1Box => ({ box: "17", code, amount });
const run = (boxes: K1Box[], given: Omit<FundCase, "boxes"> = {}) =>
  fundReturn({ boxes, holding: INVESTS, ...given });

describe("codes A, B and C with no loss limit", () => {
  const items = [amt("A", 3200), amt("B", 500), amt("C", -100)];

  it("go on lines 2l, 2k and 2d for an owner who works in the business", () => {
    const business = [{ box: "1", amount: 50000 }, ...items];
    const result = run(business, { holding: WORKS, decisions: FILED });
    expect(result.value(DEPRECIATION)).toBe(3200);
    expect(result.value(DISPOSITION)).toBe(500);
    expect(result.value(DEPLETION)).toBe(-100);
    expect(result.value(PASSIVE)).toBeUndefined();
    // 450,000 + 50,000 less 15,750, which line 2a adds back, + 3,600.
    expect(result.value(line("4_alternative_minimum_taxable_income"))).toBe(503600);
  });

  it("go on lines 2m and 2k for a passive activity, and are added to the owner's own amounts", () => {
    const boxes = [{ box: "1", amount: 9000 }, ...items];
    const own = fundFact("other", AMT_ADJUSTMENT_KEYS.dispositionOfProperty, 1000);
    const holding = { ...INVESTS, netIncomeSource: "none" as const };
    const result = run(boxes, { holding, facts: [own], decisions: FILED });
    expect(result.value(PASSIVE)).toBe(3100);
    expect(result.value(DISPOSITION)).toBe(1500);
    expect(result.value(DEPRECIATION)).toBeUndefined();
  });

  it("leave the regular return complete: no minimum tax is due, and the form does not file", () => {
    const interest = { box: "5", amount: 3200 };
    const result = run([interest, amt("A", 40)]);
    const without = run([interest]);
    expect(result.value(AGI)).toBe(453200);
    expect(result.files("form-6251")).toBe(false);
    expect(result.value(TOTAL_TAX)).toBe(without.value(TOTAL_TAX));
    expect(result.value(TOTAL_TAX)).toBeGreaterThan(0);
  });

  it("read an S corporation's box 15 the same way", () => {
    const boxes = [
      { box: "1", amount: 50000 },
      { box: "15", code: "A", amount: 1200 },
    ];
    const result = run(boxes, { sCorporation: true, holding: WORKS, decisions: FILED });
    expect(result.value(AGI)).toBe(500000);
    expect(result.value(DEPRECIATION)).toBe(1200);
  });
});

describe("an item of an activity whose loss a limit holds back", () => {
  const passiveLoss = (depreciation: number) => [
    { box: "1", amount: -12000 },
    amt("A", depreciation),
  ];

  it("changes no tax when its whole amount could not: the return is complete", () => {
    const result = run(passiveLoss(500));
    expect(result.value(AGI)).toBe(450000);
    expect(result.files("form-6251")).toBe(false);
    expect(result.value(TOTAL_TAX)).toBe(run(passiveLoss(0)).value(TOTAL_TAX));
  });

  it("is a gap on line 2m when it could: the AGI stands and the total tax does not", () => {
    const result = run(passiveLoss(900000));
    expect(result.value(AGI)).toBe(450000);
    expect(result.gap(PASSIVE)).toContain("box 17 code A");
    expect(result.value(TOTAL_TAX)).toBeUndefined();
  });

  it("takes the owner's own refigured difference in its place", () => {
    const own = fundFact("other", AMT_ADJUSTMENT_KEYS.passiveActivities, 700);
    const result = run(passiveLoss(900000), { facts: [own], decisions: FILED });
    expect(result.value(PASSIVE)).toBe(700);
    expect(result.value(TOTAL_TAX)).toBeGreaterThan(0);
  });

  it("is on line 2n for a business that the basis limit holds back", () => {
    const boxes = [{ box: "1", amount: -50000 }, amt("A", 100)];
    const holding = { ...WORKS, partnershipBasisAtStart: 1000 };
    expect(run(boxes, { holding }).value(TOTAL_TAX)).toBeGreaterThan(0);
    const filed = run(boxes, { holding, decisions: FILED });
    expect(filed.gap(LOSS_LIMITS)).toContain("loss limit");
  });
});

describe("codes D, E and F, which only the K-1's statement explains", () => {
  const interest = { box: "5", amount: 3200 };

  it("are a gap on lines 2t and 3, printed STMT or not, and hold no other line", () => {
    const wells = run([interest, amt("D", 9000), amt("E", 4000)]);
    expect(wells.value(AGI)).toBe(453200);
    expect(wells.gap(WELLS)).toContain("box 17 code D");
    expect(wells.value(TOTAL_TAX)).toBeUndefined();

    const other = run([interest, amt("F")]);
    expect(other.value(AGI)).toBe(453200);
    expect(other.gap(OTHER)).toContain("box 17 code F");
  });

  it("are settled by the owner's own amounts for those lines", () => {
    const own = fundFact("other", AMT_ADJUSTMENT_KEYS.otherAdjustments, 0);
    const result = run([interest, amt("F")], { facts: [own] });
    expect(result.files("form-6251")).toBe(false);
    expect(result.value(TOTAL_TAX)).toBeGreaterThan(0);
  });
});
