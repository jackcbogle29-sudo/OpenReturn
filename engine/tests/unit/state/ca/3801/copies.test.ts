/*
 * More activities than FTB 3801 prints: "If you need more space, attach
 * additional sheets" (ca-3801-inst-2025::sec::step-1-figuring-your-california-passive-activity-income-loss::b01).
 * The synthetic noal couple (joint, wages of 138,000) with eight rentals they
 * manage, each with 10,000 of rent and 14,000 of taxes, the same for California:
 * −32,000. Line 6 is 138,000, so line 7 is 12,000 and lines 8 and 9 are 6,000:
 * 750 of each 4,000 loss is allowed and 3,250 is not.
 */

import { describe, expect, it } from "vitest";
import {
  makeCaPassiveCarryoverKey,
  makeRentalFactKey,
  type RentalFactValue,
} from "../../../../../src/facts/index.js";
import { form3801CopyCount } from "../../../../../src/state/ca/3801/copies.js";
import { box1, LINE_3, side1, withK1s } from "../../../../helpers/californiaK1Return.js";
import { laterCopy, pagesOf } from "../../../../helpers/laterCopies.js";
import { scenarioHarness } from "../../../../helpers/scenarioHarness.js";
import { noalScenario as base } from "../../../../scenarios/synthetic/noal/index.js";

const { row, evaluate } = scenarioHarness(base, { formId: "form-3801" });

const rental = (index: number): RentalFactValue => ({
  owner: "joint",
  propertyType: "single_family",
  address: { street: `${index} Levee Rd`, city: "Davis", state: "CA", zip: "95616" },
  fairRentalDays: 365,
  personalUseDays: 0,
  rentsReceived: 10000,
  expenses: { taxes: 14000 },
  activeParticipation: true,
  allInvestmentAtRisk: true,
  priorYearUnallowedLoss: 0,
  qualifiedBusiness: false,
  tradeOrBusiness: false,
});

const LEVEE = [1, 2, 3, 4, 5, 6, 7, 8];
const OWN = ["oriole-house", "davis-duplex", "mineral-royalty"];

describe("FTB 3801 with eight rentals", () => {
  const run = evaluate([
    ...base.facts.filter(({ key }) => !OWN.some((property) => key.endsWith(property))),
    ...LEVEE.flatMap((index) => {
      const key = makeRentalFactKey(`levee-${index}`);
      return [row("rental", key, rental(index)), row("rental", makeCaPassiveCarryoverKey(key), 0)];
    }),
  ]);
  const second = laterCopy(run.result, "form-3801", 1);

  it("the first copy's totals take all eight", () => {
    expect(run.value("form-3801", "2.part4.total_col_b_net_loss")).toBe(32000);
    expect(run.value("form-3801", "0.line.9_special_allowance")).toBe(6000);
    expect(run.value("form-3801", "2.part7.total_col_c_unallowed_loss")).toBe(26000);
    expect(run.value("form-3801", "2.part8.total_col_c_allowed_loss")).toBe(6000);
    expect(
      run.value("form-3801", "1.adjustment_worksheet.2c_schedule_e_total_california_amount"),
    ).toBe(-6000);
    expect(run.value("form-1040", "line.11a")).toBe(132000);
  });

  it("the second copy holds the rows past each part's last", () => {
    // Side 2 prints seven rows, Parts IV, VI and VIII five, Part VII six.
    expect(second("1.passive_worksheet.row1_federal_amount_col_d")).toBe(-4000);
    expect(second("1.passive_worksheet.row2_federal_amount_col_d")).toBeUndefined();
    expect(second("1.adjustment_worksheet.schedule_e_row1_california_amount_col_c")).toBe(-750);
    expect(second("2.part4.row1_activity_name")).toContain("6 Levee Rd");
    expect(second("2.part4.row4_activity_name")).toBeUndefined();
    expect(second("2.part6.row3_col_c_special_allowance")).toBe(750);
    expect(second("2.part7.row1_activity_name")).toContain("7 Levee Rd");
    expect(second("2.part7.row2_col_c_unallowed_loss")).toBe(3250);
    expect(second("2.part8.row3_col_c_allowed_loss")).toBe(750);
  });

  /* Six K-1s, 1,000 of income each: Part V prints five on a copy. */
  it("K-1s take more copies too", () => {
    const income = { boxes: box1(1_000), carried: 100 };
    const funds = withK1s(
      Object.fromEntries(["A", "B", "C", "D", "E", "F"].map((id) => [id, income])),
    );
    const next = laterCopy(funds.result, "form-3801", 1);
    expect(side1(funds, LINE_3)).toBe(5_400);
    expect(form3801CopyCount(funds.result.filingInfo)).toBe(2);
    expect(next("2.part5.row1_activity_name")).toBe("F Fund");
    expect(next("2.part5.row2_activity_name")).toBeUndefined();
  });

  it("prints Sides 2 and 3 once more", async () => {
    expect(await pagesOf(run.result, "form-3801")).toBe(6);
  });
});
