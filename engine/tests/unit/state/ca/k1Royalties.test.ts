/*
 * A K-1's royalties on a California return: column (c) of its California
 * Schedule K-1 goes on Schedule CA line 5
 * (ca-565-sched-k1-inst-2025::sec::line-7-royalties::b01), and FTB 3526 line 4a
 * takes the royalties at the California amount
 * (ca-3526-inst-2025::sec::line-4a::b01). The base is tcb-ca-005: a California
 * itemizer with $5,200 of interest and dividends and $1,250 of investment
 * interest paid. Every amount is worked by hand in the comment next to it.
 */

import { describe, expect, it } from "vitest";
import {
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  type K1Box,
} from "../../../../src/facts/index.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { tcbCa005Scenario as base } from "../../../scenarios/tcb-ca-005/index.js";

const harness = scenarioHarness(base, { formId: "form-3526", linePrefix: "0.line." });
const HOLDING_KEY = makeK1HoldingFactKey("fund");

function withFund(boxes: K1Box[], californiaScheduleEAdjustment?: number) {
  return harness.evaluate([
    ...base.facts,
    harness.row("k1", makePartnershipK1FactKey("fund"), {
      form: "1065",
      entityName: "Harbor Royalty Fund LP",
      entityEin: "00-0008201",
      boxes,
    }),
    harness.row("k1", HOLDING_KEY, {
      owner: "taxpayer",
      materiallyParticipated: true,
      allInvestmentAtRisk: true,
      partnershipBasisAtStart: 50000,
      californiaScheduleEAdjustment,
    }),
  ]);
}

const ROYALTIES: K1Box[] = [
  { box: "7", amount: 12000 },
  { box: "13", code: "I", amount: 2000 },
];

describe("a K-1's royalties with a California difference", () => {
  it("lowers Schedule CA line 5 and FTB 3526 line 4a", () => {
    const run = withFund(ROYALTIES, -1500);
    expect(run.value("schedule-ca", "0.line.b5_subtractions")).toBe(1500);
    // 5,200 + 12,000 − 1,500.
    expect(run.line("4a_gross_investment_income")).toBe(15700);
    expect(run.line("5_investment_expenses")).toBe(2000);
    expect(run.value("form-4952", "0.line.4a_gross_investment_income")).toBe(17200);
  });

  it("asks for the answer nobody stated", () => {
    const run = withFund(ROYALTIES);
    expect(run.line("4a_gross_investment_income")).toBeUndefined();
    expect(run.missing).toContain(HOLDING_KEY);
    expect(run.missingOf("schedule-ca")).toContain(HOLDING_KEY);
  });

  it("is a gap on line 4a when the K-1 has a business item too, and 0 is not", () => {
    const boxes = [...ROYALTIES, { box: "1", amount: 4000 }];
    expect(
      withFund(boxes, -1500).field("form-3526", "0.line.4a_gross_investment_income"),
    ).toMatchObject({
      ok: false,
      unsupported: true,
      reason: expect.stringContaining("Harbor Royalty Fund LP"),
    });
    expect(withFund(boxes, 0).line("4a_gross_investment_income")).toBe(17200);
  });
});
