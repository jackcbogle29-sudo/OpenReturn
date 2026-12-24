/*
 * Form 1116 line 4b with a fund's investment interest (box 13 code H) on Schedule A
 * line 9: a limited partner with less than 10% shares "interest expense from that
 * partnership" by "the gross foreign or U.S. source income of that partnership"
 * (irs-1116-inst-2025::sec::explanation-of-certain-line-items-on-schedule-k-3::b09).
 * The fund has $28,000 of gross income, $5,500 of it from Japan.
 */

import { describe, expect, it } from "vitest";
import {
  INVESTMENT_INTEREST_KEYS,
  type PartnershipK1FactValue,
} from "../../../../src/facts/index.js";
import { fundFact, fundReturn, INVESTS, type FundCase } from "../passThrough/fundReturn.js";
import { ITEMIZED, itemizedFacts } from "../passThrough/trustReturn.js";

const LINE_4B = "form-1116.0.line.4b_other_interest_expense_col_a";
const LINE_9 = "schedule-a.0.line.9_investment_interest";
const CREDIT = "schedule-3.0.line.1";

const JAPAN = {
  country: "Japan",
  interest: 300,
  ordinaryDividends: 1200,
  qualifiedDividends: 4000,
  foreignTax: 450,
};
const ANSWERS = [
  fundFact("foreign_tax", "prior_year.foreign_loss_accounts", "none"),
  fundFact("foreign_tax", "prior_year.foreign_tax_carryover_passive", 0),
  fundFact("foreign_tax", "foreign_tax_credit.some_tax_not_creditable", false),
  fundFact("state_local_tax", "state_local_tax.allocable_to_investment_income", 0),
  ...itemizedFacts(9000),
];

const K1 = {
  scheduleK3Attached: true,
  scheduleK3: {
    foreignIncome: [JAPAN],
    relatedDeductions: 900,
    totalGrossIncome: 28000,
    otherParts: false,
  },
};

const run = (interest: number, given: Partial<FundCase> = {}) =>
  fundReturn({
    boxes: [
      { box: "5", amount: 2000 },
      { box: "6a", amount: 6000 },
      { box: "6b", amount: 4500 },
      { box: "9a", amount: 20000 },
      { box: "13", code: "H", amount: interest },
      { box: "21", amount: 450 },
    ],
    k1: { ...K1, scheduleK3: { ...K1.scheduleK3, interestExpense: interest } },
    holding: INVESTS,
    facts: ANSWERS,
    decisions: ITEMIZED,
    ...given,
  });

describe("a small limited partner who itemizes", () => {
  it("takes the foreign part of the interest on line 4b", () => {
    const result = run(3000);
    expect(result.value(LINE_9)).toBe(3000);
    // 3,000 x 5,500 / 28,000
    expect(result.value(LINE_4B)).toBe(589);
    /*
     * Line 7: 1,500 + 4,000 x 0.4054 = 3,122, less 900, 9,300 x 5,500 / 478,000 = 107 (line
     * 3g) and 589 = 1,526. Line 21: 1,526 / 421,132 = 0.0036 of the tax of 117,142.
     */
    expect(result.value(CREDIT)).toBe(422);
  });

  it("takes only the part that Form 4952 allows", () => {
    // Investment income is 3,500, half of the interest: 7,000 x 5,500 / 28,000 / 2.
    const result = run(7000);
    expect(result.value(LINE_9)).toBe(3500);
    expect(result.value(LINE_4B)).toBe(688);
  });

  it("is a gap next to interest that the partnership did not pay", () => {
    const own = fundFact("deductions", INVESTMENT_INTEREST_KEYS.expensePaid, 100);
    const result = run(3000, { facts: [...ANSWERS, own] });
    expect(result.value(LINE_9)).toBe(3100);
    expect(result.gap("form-1116.0.line.1a_gross_foreign_income_col_a")).toContain("asset method");
  });

  /* The schedule's own interest is 0, so only the investment interest of box 13 is in question. */
  it("shares it by gross income only for a limited partner with less than 10%", () => {
    const gapOf = (partner: Partial<PartnershipK1FactValue>) => {
      const k1 = { ...K1, ...partner, scheduleK3: { ...K1.scheduleK3, interestExpense: 0 } };
      return run(3000, { k1 }).gap("form-1116.0.line.1a_gross_foreign_income_col_a");
    };
    expect(gapOf({})).toBeUndefined();
    expect(gapOf({ partnerType: "general" })).toContain("asset method");
    expect(gapOf({ profitPercent: 12 })).toContain("asset method");
  });
});
