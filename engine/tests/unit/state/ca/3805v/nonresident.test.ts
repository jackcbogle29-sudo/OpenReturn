/*
 * FTB 3805V on a Form 540NR return with a K-1's loss of 2025. Schedule CA (540NR) takes
 * the deduction of a carryover and nothing of this year's loss, so its lines are figured.
 * The form stays, as a named gap, only when there can be a loss to carry to 2026: "Only
 * your California sourced income and losses are considered in determining if you have a
 * California NOL" (ca-3805v-inst-2025::sec::c-nonresidents-and-part-year-residents::b01).
 * The base is the synthetic nonresident malenarin (its README has the hand check).
 */

import { describe, expect, it } from "vitest";
import {
  caCaliforniaAmountKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
} from "../../../../../src/facts/index.js";
import { k1OpenQuestions } from "../../../../../src/k1Questions/index.js";
import { malenarin, run, stated, withDecisions } from "../schedule-ca-540nr/helpers.js";

/* A fund that trades lost 2,000, and this much of it is California's. */
function withFundLoss(californiaPart: number, residency = "non_resident") {
  const facts = [
    ...malenarin.facts,
    stated(
      makePartnershipK1FactKey("cedar"),
      {
        form: "1065",
        entityName: "Cedar Mesa Trading LP",
        entityEin: "00-0008405",
        partnerType: "limited",
        boxes: [{ box: "1", amount: -2000 }],
      },
      "k1",
    ),
    stated(
      makeK1HoldingFactKey("cedar"),
      {
        owner: "taxpayer",
        tradesFinancialInstruments: true,
        materiallyParticipated: false,
        allInvestmentAtRisk: true,
        partnershipBasisAtStart: 240000,
        capitalContributions: 0,
        carriedLosses: {},
        californiaScheduleEAdjustment: 0,
      },
      "k1",
    ),
    stated(caCaliforniaAmountKey("b5"), californiaPart),
  ];
  const { value, pending, result } = run(
    facts,
    withDecisions(malenarin.decisions, { "decisions.scope.ca_residency": residency }),
  );
  const open = k1OpenQuestions({ ...result, pendingFacts: pending() });
  return {
    value: (line: string) => value(`form-540nr.1.line.${line}`),
    files: result.forms.get("form-3805v")?.mustFile,
    partsNotHandled: open.flatMap((each) => each.partsNotHandled),
  };
}

describe("a nonresident's loss of 2025", () => {
  it("leaves Form 540NR figured and FTB 3805V off, with income above it here and in all", () => {
    const { value, files, partsNotHandled } = withFundLoss(0);
    // 44,244 - 2,000, less the standard deduction of 5,706.
    expect(value("17_agi_all_sources")).toBe(42244);
    expect(value("19_total_taxable_income")).toBe(36538);
    // Line 19a: 12,000 x 13,550 / (42,244 + 12,000) = 2,998. 25,600 - (1,130 + 2,000 + 1,920 + 2,998 + 7,000).
    expect(value("32_ca_agi")).toBe(10552);
    expect(files).toMatchObject({ ok: true, value: false });
    expect(partsNotHandled).toEqual([]);
  });

  it("is named when California's own income is below 0, with the tax of 2025 figured", () => {
    const { value, files, partsNotHandled } = withFundLoss(-20000);
    expect(value("32_ca_agi")).toBeLessThan(0);
    expect(value("35_ca_taxable_income")).toBe(0);
    expect(files).toMatchObject({ ok: true, value: true });
    expect(partsNotHandled).toEqual([expect.stringContaining("FTB 3805V")]);
  });

  /* Columns (c) and (d) go by the dates: a loss in the months in California can stand alone. */
  it("is named for a part-year resident, whatever the lines of the whole year show", () => {
    const { value, files, partsNotHandled } = withFundLoss(0, "part_year");
    expect(value("17_agi_all_sources")).toBe(42244);
    expect(files).toMatchObject({ ok: true, value: true });
    expect(partsNotHandled).toEqual([expect.stringContaining("FTB 3805V")]);
  });
});
