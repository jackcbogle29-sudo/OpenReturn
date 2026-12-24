/*
 * The boxes whose statement says what an amount is: "attach a statement to tell
 * you what kind of portfolio income is reported"
 * (irs-1065k1-inst-2025::sec::box-11-other-income-loss::b01). The K-1's `kind`
 * decides the item's type and sign (statementItems.ts).
 */

import { describe, expect, it } from "vitest";
import type { K1BoxKind, K1Form } from "../../../../src/facts/index.js";
import type { ItemType } from "../../../../src/federal/passThrough/itemTypes.js";
import { kindMissing, statementItem } from "../../../../src/federal/passThrough/statementItems.js";
import { FUND_KEY, fundReturn, INVESTS, TRADES } from "./fundReturn.js";

type Case = [K1Form, string, string, K1BoxKind, number, ItemType, number];

describe("the kind of a statement's amount", () => {
  it.each<Case>([
    ["1065", "11", "A", "ordinary_portfolio", 500, "other_portfolio_income", 500],
    ["1065", "11", "ZZ", "trading", -800, "trading_income", -800],
    ["1065", "11", "ZZ", "short_term_gain", -90, "net_short_term_capital_gain", -90],
    ["1120-S", "10", "ZZ", "long_term_gain", 90, "net_long_term_capital_gain", 90],
    ["1065", "13", "L", "listed_itemized", 40, "listed_itemized_deduction", 40],
    ["1120-S", "12", "ZZ", "not_deductible", 60, "nondeductible_portfolio_deduction", 60],
    ["8865", "13", "ZZ", "investment_interest", 70, "investment_interest_expense", 70],
    // An expense of a trading or other business is a loss on Schedule E.
    ["1065", "13", "L", "trading", 1200, "trading_income", -1200],
    ["1120-S", "12", "ZZ", "business", 300, "ordinary_business_income", -300],
    // Box 20 holds income and deductions: the kind says which.
    ["1065", "20", "AK", "trading", 900, "trading_income", 900],
    ["1065", "20", "ZZ", "not_deductible", 25, "nondeductible_portfolio_deduction", 25],
    ["1120-S", "17", "ZZ", "information", 25, "information_only", 25],
    ["1041", "14", "ZZ", "information", 25, "information_only", 25],
  ])("Form %s box %s code %s, %s", (form, box, code, kind, amount, type, signed) => {
    expect(statementItem(form, { box, code, kind, amount })).toEqual({ type, amount: signed });
  });

  it.each<Case>([
    ["1065", "11", "ZZ", "other", 500, "other_income", 500],
    ["1065", "13", "ZZ", "other", 500, "other_deduction", 500],
    ["1065", "20", "ZZ", "other", 500, "other_information", 500],
    // A trust's box 14 has "any additional information": no kind but information is placed.
    ["1041", "14", "ZZ", "other", 500, "other_information", 500],
    ["1041", "14", "ZZ", "business", 500, "other_information", 500],
    // A deduction in an income box, a gain in a deduction box, and a loss with no line.
    ["1065", "11", "ZZ", "investment_interest", 500, "other_income", 500],
    ["1065", "13", "ZZ", "long_term_gain", 500, "other_deduction", 500],
    ["1065", "11", "A", "ordinary_portfolio", -500, "other_income", -500],
    ["1065", "13", "L", "listed_itemized", -40, "other_deduction", -40],
  ])("Form %s box %s code %s, %s: no line, so it stays a named gap", (...given) => {
    const [form, box, code, kind, amount, type, signed] = given;
    expect(statementItem(form, { box, code, kind, amount })).toEqual({ type, amount: signed });
  });

  it("leaves every other box to its table, and asks only for these boxes' kind", () => {
    expect(statementItem("1065", { box: "13", code: "H", amount: 5 })).toBeUndefined();
    expect(statementItem("1041", { box: "11", code: "B", amount: 5 })).toBeUndefined();
    expect(kindMissing("1065", { box: "11", code: "ZZ", amount: 5 })).toBe(true);
    expect(kindMissing("1065", { box: "11", code: "ZZ", kind: "other", amount: 5 })).toBe(false);
    expect(kindMissing("1065", { box: "11", code: "ZZ", fromPriorYear: true })).toBe(false);
    expect(kindMissing("1120-S", { box: "20", code: "ZZ" })).toBe(false);
    expect(kindMissing("1041", { box: "14", code: "ZZ" })).toBe(true);
  });
});

describe("a K-1 with such boxes on a return", () => {
  it("waits on the K-1 until the kind is recorded, and never counts the amount as nothing", () => {
    const result = fundReturn({
      boxes: [
        { box: "5", amount: 6000 },
        { box: "11", code: "ZZ", amount: 700 },
      ],
      holding: INVESTS,
    });
    expect(result.missing("schedule-e")).toContain(FUND_KEY);
    expect(result.value("form-1040.line.9")).toBeUndefined();
  });

  it("puts trading gains, trading expenses and other business items on lines of their own", () => {
    const result = fundReturn({
      boxes: [
        { box: "1", amount: -4000 },
        { box: "11", code: "ZZ", amount: 9000, kind: "trading" },
        { box: "13", code: "L", amount: 1500, kind: "trading", description: "Trader expenses" },
        { box: "13", code: "ZZ", amount: 250, kind: "business" },
      ],
      holding: TRADES,
    });
    const line28 = (cell: string) => result.value(`schedule-e.1.line.28_row_${cell}`);
    expect(line28("a_col_i_nonpassive_loss_allowed")).toBe(4000);
    expect(line28("b_col_a_name")).toBe("Tule Canyon Trend Fund LP, trading gain or loss");
    expect(line28("b_col_i_nonpassive_loss_allowed")).toBe(1500);
    expect(line28("b_col_k_nonpassive_income")).toBe(9000);
    expect(line28("c_col_a_name")).toBe("Tule Canyon Trend Fund LP, other business items");
    expect(line28("c_col_i_nonpassive_loss_allowed")).toBe(250);
    expect(result.value("schedule-e.1.line.41_total_income_or_loss")).toBe(3250);
    // All of it is a trading business's, so all of it is net investment income.
    expect(result.value("form-8960.0.line.12")).toBe(3250);
  });

  it("rounds each portfolio amount on line 8z, as Form 8960 line 7 does", () => {
    const boxes = [
      { box: "11", code: "A", amount: 10.5, kind: "ordinary_portfolio" as const },
      { box: "11", code: "ZZ", amount: 7.4, kind: "ordinary_portfolio" as const },
    ];
    const result = fundReturn({ boxes, holding: INVESTS });
    expect(result.value("schedule-1.0.line.8z")).toBe(18);
    expect(result.value("form-8960.0.line.7")).toBe(18);
    expect(result.value("form-1040.line.11a")).toBe(450018);
  });

  it("takes portfolio income on Schedule 1 line 8z and Form 8960 line 7", () => {
    const income = { box: "11", code: "A", amount: 700, kind: "ordinary_portfolio" as const };
    const result = fundReturn({
      boxes: [{ ...income, description: "Loan commitment fees" }],
      holding: INVESTS,
    });
    expect(result.value("schedule-1.0.line.8z")).toBe(700);
    expect(result.value("schedule-1.0.line.8z_type")).toBe("Loan commitment fees");
    expect(result.value("form-1040.line.9")).toBe(450700);
    expect(result.value("form-8960.0.line.7")).toBe(700);
    expect(result.value("form-8960.0.line.12")).toBe(700);
  });
});
