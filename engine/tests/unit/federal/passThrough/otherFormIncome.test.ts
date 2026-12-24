/*
 * A K-1's canceled debt (box 11 code E, Schedule 1 line 8c), ordinary gain (box
 * 11 codes L and R, Form 4797 line 10) and involuntary conversions (box 11 or 10
 * code B, Form 4684 line 34), and what Forms 8582 and 8960 make of them.
 */

import { describe, expect, it } from "vitest";
import {
  K1_CATEGORY,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  SECTION_1231_KEYS,
  type K1Box,
} from "../../../../src/facts/index.js";
import { FUND_HOLDING_KEY, FUND_KEY, fundFact, fundReturn, INVESTS, TRADES } from "./fundReturn.js";

const WORKS = { tradesFinancialInstruments: false, materiallyParticipated: true };

const canceledDebt: K1Box = { box: "11", code: "E", amount: 2000 };
const ordinaryGain: K1Box = { box: "11", code: "L", amount: 750 };
const casualtyGain: K1Box = { box: "11", code: "B", amount: 625 };
const noOldLosses = fundFact("other", SECTION_1231_KEYS.nonrecapturedLosses, 0);

describe("canceled debt", () => {
  it("is income on Schedule 1 line 8c, and not net investment income of a partner who works in the business", () => {
    const result = fundReturn({ boxes: [canceledDebt], holding: WORKS });
    expect(result.value("schedule-1.0.line.8c")).toBe(2000);
    expect(result.value("form-1040.line.9")).toBe(452000);
    expect(result.files("form-8960")).toBe(false);
  });

  it("adds a passive or a trading business's to Form 8960 line 7", () => {
    for (const holding of [INVESTS, TRADES]) {
      const result = fundReturn({ boxes: [canceledDebt], holding });
      expect(result.value("form-8960.0.line.7")).toBe(2000);
      expect(result.value("form-8960.0.line.12")).toBe(2000);
    }
  });

  it("is a gap below 0: a loss is not canceled debt", () => {
    const boxes = [{ ...canceledDebt, amount: -2000 }];
    const result = fundReturn({ boxes, holding: WORKS });
    expect(result.gap("schedule-1.0.line.8c")).toContain("negative amount of canceled debt");
    expect(result.value("form-1040.line.9")).toBeUndefined();
  });

  it("is a gap with Form 982 on the return: no fact says whether the exclusion covers it", () => {
    const result = fundReturn({
      boxes: [canceledDebt],
      holding: WORKS,
      decisions: { "decisions.scope.must_file_982": true },
    });
    expect(result.files("form-982")).toBe(true);
    expect(result.gap("schedule-1.0.line.8c")).toBeDefined();
    expect(result.value("form-1040.line.9")).toBeUndefined();
  });
});

describe("an ordinary gain for Form 4797 line 10", () => {
  it("is a line 10 row with columns (a) and (g), and reaches Schedule 1 line 4", () => {
    const result = fundReturn({ boxes: [ordinaryGain], holding: WORKS });
    expect(result.value("form-4797.0.line.10_row1_col_a")).toBe("From Schedule K-1 (Form 1065)");
    expect(result.value("form-4797.0.line.10_row1_col_d")).toBeUndefined();
    expect(result.value("form-4797.0.line.10_row1_col_g")).toBe(750);
    expect(result.value("schedule-1.0.line.4")).toBe(750);
    expect(result.value("form-1040.line.9")).toBe(450750);
  });

  it("stays in net investment income unless the partner works in the business", () => {
    const interest = { box: "5", amount: 100 };
    const passive = fundReturn({ boxes: [ordinaryGain, interest], holding: INVESTS });
    expect(passive.value("form-8960.0.line.5a")).toBe(750);
    expect(passive.value("form-8960.0.line.12")).toBe(850);

    const works = fundReturn({ boxes: [ordinaryGain, interest], holding: WORKS });
    expect(works.value("form-8960.0.line.5b")).toBe(-750);
    expect(works.value("form-8960.0.line.12")).toBe(100);
  });

  it("asks who works in the business only when an answer changes a line", () => {
    const unanswered = { materiallyParticipated: undefined };
    const low = fundReturn({ boxes: [ordinaryGain], holding: unanswered, wages: 90000 });
    expect(low.value("form-1040.line.9")).toBe(90750);

    const high = fundReturn({ boxes: [ordinaryGain], holding: unanswered });
    expect(high.missing("form-8960")).toEqual([FUND_HOLDING_KEY]);
    expect(high.value("form-1040.line.9")).toBe(450750);
    expect(high.value("form-8960.0.line.12")).toBeUndefined();
  });

  it("is a gap next to a passive loss it could free on Form 8582", () => {
    const boxes = [{ box: "1", amount: -3000 }, ordinaryGain];
    const result = fundReturn({ boxes, holding: INVESTS });
    expect(result.gap("schedule-e.1.line.41_total_income_or_loss")).toContain("Form 8582");
    expect(result.value("form-1040.line.9")).toBeUndefined();
  });
});

/* Each publicly traded partnership is a pool of its own (irs-1065k1-inst-2025::sec::passive-activity-limitations::b10). */
describe("a publicly traded partnership's canceled debt", () => {
  const units = (boxes: K1Box[]) => [
    fundFact(K1_CATEGORY, makePartnershipK1FactKey("units"), {
      form: "1065",
      entityName: "Saltgrass Pipelines LP",
      entityEin: "00-0008301",
      partnerType: "limited",
      publiclyTraded: true,
      boxes,
    }),
    fundFact(K1_CATEGORY, makeK1HoldingFactKey("units"), {
      owner: "taxpayer",
      ...INVESTS,
      allInvestmentAtRisk: true,
      partnershipBasisAtStart: 90000,
    }),
  ];
  const loss: K1Box = { box: "1", amount: -3000 };
  const LINE_41 = "schedule-e.1.line.41_total_income_or_loss";

  it("frees no loss of another partnership, and theirs frees none of its own", () => {
    const facts = units([canceledDebt]);
    const debt = fundReturn({ boxes: [loss], holding: INVESTS, facts });
    // 450,000 + 2,000; the other fund's 3,000 is carried.
    expect(debt.gap(LINE_41)).toBeUndefined();
    expect(debt.value("form-1040.line.9")).toBe(452000);
    const other = fundReturn({ boxes: [canceledDebt], holding: INVESTS, facts: units([loss]) });
    expect(other.value("form-1040.line.9")).toBe(452000);
  });

  it("is a gap next to its own passive loss", () => {
    const result = fundReturn({ boxes: [], facts: units([loss, canceledDebt]) });
    expect(result.gap(LINE_41)).toContain("Saltgrass Pipelines LP");
  });
});

describe("involuntary conversions", () => {
  it("takes a net gain in column (c) of Form 4684 line 34, and on to Form 4797 line 3", () => {
    const boxes = [casualtyGain];
    const result = fundReturn({ boxes, holding: WORKS, facts: [noOldLosses] });
    expect(result.value("form-4684.1.line.34_row1_col_c_gain")).toBe(625);
    expect(result.value("form-4684.1.line.39_net_long_term_gain")).toBe(625);
    expect(result.value("form-4797.0.line.3_gain_form_4684")).toBe(625);
    expect(result.value("schedule-d.0.line.11_long_term_gain_other_forms")).toBe(625);
    expect(result.value("form-1040.line.9")).toBe(450625);
  });

  it("is a gap for a net loss: only the statement says which column takes it", () => {
    const boxes: K1Box[] = [{ box: "11", code: "B", amount: -625 }];
    const result = fundReturn({ boxes, holding: WORKS });
    expect(result.gap("schedule-e.1.line.41_total_income_or_loss")).toContain("column (b)(i)");
    expect(result.gap("form-4684.1.line.36_total_gains")).toBeDefined();
    expect(result.value("form-1040.line.9")).toBeUndefined();
  });

  it("waits for an amount printed STMT", () => {
    const result = fundReturn({ boxes: [{ box: "11", code: "B" }], holding: WORKS });
    expect(result.missing("form-4684")).toEqual([FUND_KEY]);
    expect(result.value("form-1040.line.9")).toBeUndefined();
  });
});
