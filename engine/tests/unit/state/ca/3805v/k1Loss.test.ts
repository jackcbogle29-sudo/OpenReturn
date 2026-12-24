/*
 * FTB 3805V and a K-1 whose California Schedule E amount is not the federal one
 * (k1California.ts californiaK1LossAboveFederal): income that column (c) only lowers makes no
 * net operating loss and files nothing. The base is tcb-ca-005; made-up entities.
 */

import { describe, expect, it } from "vitest";
import { makeK1HoldingFactKey, makePartnershipK1FactKey } from "../../../../../src/facts/index.js";
import { scenarioHarness } from "../../../../helpers/scenarioHarness.js";
import { tcbCa005Scenario as base } from "../../../../scenarios/tcb-ca-005/index.js";

const harness = scenarioHarness(base);

/* A limited partner with 5,000 of income and this California adjustment. */
const withAdjustment = (californiaScheduleEAdjustment: number) =>
  harness.evaluate([
    ...base.facts,
    harness.row("k1", makePartnershipK1FactKey("orchard"), {
      form: "1065",
      entityName: "Orchard Gate LP",
      entityEin: "00-0008401",
      partnerType: "limited",
      boxes: [{ box: "1", amount: 5000 }],
    }),
    harness.row("k1", makeK1HoldingFactKey("orchard"), {
      owner: "taxpayer",
      materiallyParticipated: false,
      netIncomeSource: "none",
      californiaScheduleEAdjustment,
    }),
  ]).result.filingInfo.mustFile?.["form-3805v"]?.value;

describe("FTB 3805V and a K-1's California amount", () => {
  it("files for a California loss, not for lower income", () => {
    // 5,000 - 1,000 is income; 5,000 - 6,000 is a loss.
    expect(withAdjustment(-1000)).toBe(false);
    expect(withAdjustment(-6000)).toBe(true);
  });
});
