/*
 * A K-1's net gain or loss from section 1256 contracts on Form 6781 line 1:
 * "Report this amount on Form 6781" (irs-1065k1-inst-2025::sec::box-11-other-income-loss::b02,
 * code C; irs-1120sk1-inst-2025::sec::box-10-other-income-loss::b02), then lines
 * 8 and 9 on Schedule D lines 4 and 11.
 */

import { describe, expect, it } from "vitest";
import {
  makeSection1256ContractFactKey,
  SECTION_1256_CARRYBACK_KEY,
} from "../../../../src/facts/index.js";
import { FUND_KEY, fundFact, fundReturn, INVESTS } from "../passThrough/fundReturn.js";

const contract = fundFact("capital_gains", makeSection1256ContractFactKey("index-options"), {
  description: "Index options, private account",
  gainOrLoss: 1000,
});

describe("box 11 code C on Form 6781", () => {
  it("adds a row for the K-1 after the filer's own, a statement's section 1256 amount included", () => {
    const result = fundReturn({
      boxes: [
        { box: "11", code: "C", amount: -300 },
        { box: "11", code: "ZZ", amount: 100, kind: "section_1256" },
      ],
      holding: INVESTS,
      facts: [contract],
    });
    expect(result.value("form-6781.0.line.1_row1_col_a")).toBe("Index options, private account");
    expect(result.value("form-6781.0.line.1_row2_col_a")).toBe("Tule Canyon Trend Fund LP");
    expect(result.value("form-6781.0.line.1_row2_col_b")).toBe(200);
    expect(result.value("form-6781.0.line.7_combine_lines_5_and_6")).toBe(800);
    expect(result.value("schedule-d.0.line.4_short_term_gain_other_forms")).toBe(320);
    expect(result.value("schedule-d.0.line.11_long_term_gain_other_forms")).toBe(480);
  });

  it("takes an S corporation's box 10 code C, and asks box D for a loss over $3,000", () => {
    const boxes = [{ box: "10", code: "C", amount: -5000 }];
    const asked = fundReturn({ sCorporation: true, boxes, holding: INVESTS });
    expect(asked.missing("form-6781")).toEqual([SECTION_1256_CARRYBACK_KEY]);
    expect(asked.value("schedule-d.0.line.4_short_term_gain_other_forms")).toBeUndefined();

    const declined = fundFact("capital_gains", SECTION_1256_CARRYBACK_KEY, { elects: false });
    const result = fundReturn({ sCorporation: true, boxes, holding: INVESTS, facts: [declined] });
    expect(result.value("schedule-d.1.line.16_combined_gain_loss")).toBe(-5000);
    expect(result.value("form-1040.line.7a")).toBe(-3000);
  });

  it("waits for an amount printed STMT, and Schedule D waits with it", () => {
    const result = fundReturn({ boxes: [{ box: "11", code: "C" }], holding: INVESTS });
    expect(result.files("form-6781")).toBe(true);
    expect(result.missing("form-6781")).toEqual([FUND_KEY]);
    expect(result.value("form-6781.0.line.3_net_gain_or_loss")).toBeUndefined();
    expect(result.value("schedule-d.0.line.4_short_term_gain_other_forms")).toBeUndefined();
    expect(result.value("form-1040.line.9")).toBeUndefined();
  });
});
