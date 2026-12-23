/*
 * The lines of Schedule P (540) that a California Schedule K-1 fills
 * (state/ca/schedule-p/k1Adjustments.ts): the taxpayer states each one, and the
 * California return waits until then.
 */

import { describe, expect, it } from "vitest";
import {
  CA_AMT_ADJUSTMENT_KEYS,
  CA_AMT_KEYS,
  type K1Box,
  type K1HoldingFactValue,
} from "../../../../src/facts/index.js";
import { fundFact, fundReturn, INVESTS } from "../../federal/passThrough/fundReturn.js";
import {
  ITEMIZED,
  itemizedFacts,
  trustFact,
  trustReturn,
} from "../../federal/passThrough/trustReturn.js";

const RESIDENT = {
  "decisions.scope.must_file_ca_540": true,
  "decisions.scope.ca_residency": "full_year",
};
const NONRESIDENT = {
  "decisions.scope.must_file_ca_540": false,
  "decisions.scope.must_file_540nr": true,
  "decisions.scope.ca_residency": "non_resident",
};
const { estateOrTrustBeneficiary, postDepreciation, adjustedGainOrLoss, passiveActivities } =
  CA_AMT_ADJUSTMENT_KEYS;
const AMT = "form-540.line.61_alternative_minimum_tax";
const TOTAL_TAX = "form-540.line.64_total_tax";
/* The California Schedule K-1 agrees with the federal one. */
const SAME: Partial<K1HoldingFactValue> = {
  californiaScheduleEAdjustment: 0,
  californiaInterestAdjustment: 0,
};

describe("line 12, a trust's box 12 code A (ca-541-sched-k1-inst-2025::sec::line-12a-adjustment-for-alternative-minimum-tax-purposes::b01)", () => {
  const boxes: K1Box[] = [
    { box: "1", amount: 1000 },
    { box: "12", code: "A", amount: 300000 },
  ];
  const run = (stated?: number, more: object = {}) =>
    trustReturn({
      boxes,
      holding: SAME,
      facts: stated === undefined ? [] : [trustFact("other", estateOrTrustBeneficiary, stated)],
      decisions: RESIDENT,
      ...more,
    });

  it("waits for the California amount, on a return with no other reason to file Schedule P", () => {
    const { value, pending } = run();
    expect(pending).toContain(estateOrTrustBeneficiary);
    expect(value(TOTAL_TAX)).toBeUndefined();
  });

  it("figures the tax with the amount", () => {
    const { value, pending } = run(300000);
    expect(pending).not.toContain(estateOrTrustBeneficiary);
    // Line 21: 451,000 of income + 300,000. Line 22: 123,667 less 25% of (751,000 - 463,745) = 51,853.
    expect(value("schedule-p.1.line.21_alternative_minimum_taxable_income")).toBe(751000);
    expect(value("schedule-p.1.line.22_exemption_amount")).toBe(51853);
    // 7% of 699,147 = 48,940, less the regular tax of 33,759.
    expect(value(AMT)).toBe(15181);
  });

  it("asks nothing for a K-1 with no such code, and nothing of a return outside California", () => {
    const without = run(undefined, { boxes: [{ box: "1", amount: 1000 }] });
    expect(without.pending).not.toContain(estateOrTrustBeneficiary);
    expect(run(undefined, { decisions: {} }).pending).not.toContain(estateOrTrustBeneficiary);
  });

  it("holds Schedule P (540NR) lines 14 and 19 of a nonresident who itemizes", () => {
    const facts = itemizedFacts(5000);
    const decisions = { ...NONRESIDENT, ...ITEMIZED, "decisions.scope.must_file_schedule_p": true };
    const { missing, value } = run(undefined, {
      facts,
      decisions: { ...decisions, "decisions.scope.must_file_schedule_p_540nr": true },
    });
    expect(missing("schedule-p-540nr")).toContain(estateOrTrustBeneficiary);
    expect(value("schedule-p-540nr.0.line.19_combine_lines_14_through_18")).toBeUndefined();
  });
});

describe("lines 8 to 13b, codes A to C of a business (ca-565-sched-k1-inst-2025::sec::line-17a-through-line-17f-column-d::b01)", () => {
  const boxes: K1Box[] = [
    { box: "5", amount: 3200 },
    { box: "17", code: "A", amount: 400 },
    { box: "17", code: "B", amount: 500 },
  ];
  const run = (holding: Partial<K1HoldingFactValue>, facts: Array<[string, unknown]> = []) =>
    fundReturn({
      boxes,
      holding: { ...SAME, ...holding },
      facts: facts.map(([key, value]) => fundFact("other", key, value)),
      decisions: RESIDENT,
    });
  const WORKS = { tradesFinancialInstruments: false, materiallyParticipated: true };

  it("ask for lines 8 and 9 of an owner who works in it, and lines 11 and 9 of one who does not", () => {
    const working = run(WORKS).missing("schedule-p");
    expect(working).toEqual(expect.arrayContaining([postDepreciation, adjustedGainOrLoss]));
    expect(working).not.toContain(passiveActivities);
    const investing = run(INVESTS).missing("schedule-p");
    expect(investing).toEqual(expect.arrayContaining([passiveActivities, adjustedGainOrLoss]));
    expect(investing).not.toContain(postDepreciation);
  });

  it("ask nothing of a qualified taxpayer, who leaves out the adjustments of a business", () => {
    const exclusion = (aggregateGrossReceipts: number): [string, unknown] => [
      CA_AMT_KEYS.amtiExclusion,
      { aggregateGrossReceipts, businessTaxableIncome: 0 },
    ];
    expect(run(WORKS, [exclusion(999999)]).missing("schedule-p")).not.toContain(postDepreciation);
    expect(run(WORKS, [exclusion(1000000)]).missing("schedule-p")).toContain(postDepreciation);
  });
});
