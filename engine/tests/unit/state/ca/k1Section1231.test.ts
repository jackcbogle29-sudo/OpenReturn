/*
 * A K-1's section 1231 gain on a California return: column (d) of the California
 * Schedule K-1 goes on Schedule D-1 line 2
 * (ca-100s-sched-k1-inst-2025::sec::line-9-net-irc-section-1231-gain-loss::b01), and
 * the schedule files only when it is not the federal amount
 * (ca-540-sched-d1-inst-2025::sec::a-purpose::b01). The base is tcb-ca-005; the
 * federal K-1 has a gain of 12,000.
 */

import { describe, expect, it } from "vitest";
import {
  makeK1HoldingFactKey,
  makeSCorporationK1FactKey,
  SECTION_1231_KEYS,
  type K1Box,
} from "../../../../src/facts/index.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { tcbCa005Scenario as base } from "../../../scenarios/tcb-ca-005/index.js";

const harness = scenarioHarness(base);
const HOLDING_KEY = makeK1HoldingFactKey("press");
const CA_AGI = "line.17_ca_agi";

function withGain(
  californiaSection1231Gain: number | undefined,
  boxes: K1Box[] = [{ box: "9", amount: 12000 }],
) {
  return harness.evaluate([
    ...base.facts,
    harness.row("k1", makeSCorporationK1FactKey("press"), {
      form: "1120-S",
      entityName: "Dockside Press, Inc.",
      entityEin: "00-0008202",
      sharesAtStart: 100,
      sharesAtEnd: 100,
      boxes: [{ box: "1", amount: 1000 }, ...boxes],
    }),
    harness.row("k1", HOLDING_KEY, {
      owner: "taxpayer",
      materiallyParticipated: true,
      allInvestmentAtRisk: true,
      stockBasisAtStart: 20000,
      californiaScheduleEAdjustment: 0,
      californiaSection1231Gain,
    }),
    harness.row("business_property_sale", SECTION_1231_KEYS.nonrecapturedLosses, 0),
  ]);
}

describe("a K-1's section 1231 gain for California", () => {
  it("files no Schedule D-1 for the federal amount", () => {
    const run = withGain(12000);
    expect(run.files("form-4797")).toBe(true);
    expect(run.files("schedule-d-1")).toBe(false);
    // The base return's 247,884, 1,000 of box 1 and the gain of 12,000.
    expect(run.value("form-540", CA_AGI)).toBe(260884);
  });

  it("3,000 more on Schedule D-1 is 3,000 more California income", () => {
    const more = withGain(15000);
    expect(more.files("schedule-d-1")).toBe(true);
    expect(more.value("schedule-d-1", "0.line.2_row1_col_a")).toBe(
      "From Schedule K-1 (100S), Dockside Press, Inc.",
    );
    expect(more.value("schedule-d-1", "0.line.2_row1_col_g")).toBe(15000);
    expect(more.value("schedule-d-1", "0.line.7_net_section_1231_gain_loss")).toBe(15000);
    // 247,884 + 1,000 + 15,000.
    expect(more.value("form-540", CA_AGI)).toBe(263884);
  });

  it("asks for the amount nobody stated, and California income waits", () => {
    const run = withGain(undefined);
    expect(run.missingOf("schedule-d-1")).toEqual([HOLDING_KEY]);
    expect(run.value("schedule-d-1", "0.line.7_net_section_1231_gain_loss")).toBeUndefined();
    expect(run.value("form-540", CA_AGI)).toBeUndefined();
  });

  it("takes a loss that the shareholder's work makes nonpassive", () => {
    // Line 7 −8,000 against the federal −12,000: line 21b adds 4,000 on Schedule CA line 4.
    const run = withGain(-8000, [{ box: "9", amount: -12000 }]);
    expect(run.value("schedule-d-1", "0.line.7_net_section_1231_gain_loss")).toBe(-8000);
    expect(run.value("schedule-ca", "0.line.b4_additions")).toBe(4000);
  });
});
