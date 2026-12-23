/*
 * A fund's investment interest, investment income and expenses on Form 4952:
 * line 1 (box 13 code H, box 12 code H), line 4a (code A of box 20 or 17), line
 * 5 (code B less box 13 code AE), and where line 8 goes: "enter that part on the
 * schedule where you report other expenses for that trade or business"
 * (irs-4952-form-2025::sec::part-iii-investment-interest-expense::b01).
 */

import { describe, expect, it } from "vitest";
import { INVESTMENT_INTEREST_KEYS as KEYS } from "../../../../src/facts/index.js";
import {
  FUND_HOLDING_KEY,
  FUND_KEY,
  fundFact,
  fundReturn,
  INVESTS,
  S_CORPORATION_KEY,
  TRADES,
} from "../passThrough/fundReturn.js";
import { ITEMIZED, itemizedFacts } from "../passThrough/trustReturn.js";

const LINE = {
  interest: "form-4952.0.line.1_investment_interest_paid",
  income: "form-4952.0.line.4a_gross_investment_income",
  netOfDividends: "form-4952.0.line.4c_income_less_qualified_dividends",
  expenses: "form-4952.0.line.5_investment_expenses",
  carried: "form-4952.0.line.7_disallowed_interest_carryforward",
  allowed: "form-4952.0.line.8_investment_interest_deduction",
  scheduleA: "schedule-a.0.line.9_investment_interest",
  rowB: "schedule-e.1.line.28_row_b_col_i_nonpassive_loss_allowed",
  rowBName: "schedule-e.1.line.28_row_b_col_a_name",
  scheduleE: "schedule-e.1.line.41_total_income_or_loss",
};

const stated = (key: string, amount: number) => fundFact("deductions", key, amount);

/* A $4,000 trading loss, $6,000 of interest and $2,500 of investment interest. */
const TRADING = [
  { box: "1", amount: -4000 },
  { box: "5", amount: 6000 },
  { box: "13", code: "H", amount: 2500 },
];

describe("a fund that invests, for a filer who itemizes", () => {
  // Interest 2,000 and dividends 3,000, all qualified: line 4c is 2,000, so 1,000 of the 3,000 carries.
  const result = fundReturn({
    boxes: [
      { box: "5", amount: 2000 },
      { box: "6a", amount: 3000 },
      { box: "6b", amount: 3000 },
      { box: "13", code: "H", amount: 3000 },
    ],
    holding: INVESTS,
    facts: itemizedFacts(9000),
    decisions: ITEMIZED,
  });

  it("limits the interest to net investment income and sends it to Schedule A line 9", () => {
    expect(result.value(LINE.interest)).toBe(3000);
    expect(result.value(LINE.netOfDividends)).toBe(2000);
    expect(result.value(LINE.allowed)).toBe(2000);
    expect(result.value(LINE.carried)).toBe(1000);
    expect(result.value(LINE.scheduleA)).toBe(2000);
  });

  it("puts nothing on Schedule E", () => {
    expect(result.files("schedule-e")).toBe(false);
  });
});

describe("a fund that trades, in which the filer does not work", () => {
  it("sends its interest to Schedule E and the filer's own margin interest to Schedule A", () => {
    const result = fundReturn({
      boxes: TRADING,
      holding: TRADES,
      facts: [...itemizedFacts(9000), stated(KEYS.expensePaid, 1000)],
      decisions: ITEMIZED,
    });
    expect(result.value(LINE.allowed)).toBe(3500);
    expect(result.value(LINE.rowB)).toBe(2500);
    expect(result.value(LINE.rowBName)).toBe("Tule Canyon Trend Fund LP, investment interest");
    expect(result.value(LINE.scheduleE)).toBe(-6500);
    expect(result.value(LINE.scheduleA)).toBe(1000);
  });

  it("allows it only up to net investment income", () => {
    const boxes = [...TRADING.slice(0, 2), { box: "13", code: "H", amount: 7000 }];
    const result = fundReturn({ boxes, holding: TRADES });
    expect(result.value(LINE.rowB)).toBe(6000);
    expect(result.value(LINE.scheduleE)).toBe(-10000);
    expect(result.value(LINE.carried)).toBe(1000);
  });

  it("is a gap when only part of both kinds is allowed: no text says which comes first", () => {
    const result = fundReturn({
      boxes: TRADING,
      holding: TRADES,
      facts: [stated(KEYS.expensePaid, 9000)],
    });
    expect(result.value(LINE.allowed)).toBe(6000);
    expect(result.gap(LINE.rowB)).toContain("No instruction says which is allowed first");
    expect(result.gap("schedule-e.1.line.32_total_partnership_s_corp_income")).toContain(
      "No instruction says which is allowed first",
    );
    expect(result.value(LINE.scheduleE)).toBeUndefined();
    expect(result.value("form-1040.line.9")).toBeUndefined();
  });

  it("asks how much of last year's disallowed interest came from such a fund", () => {
    const carryover = stated(KEYS.disallowedCarryover, 1000);
    const asked = fundReturn({ boxes: TRADING, holding: TRADES, facts: [carryover] });
    expect(asked.missing("form-4952")).toEqual([KEYS.tradingFundDisallowedCarryover]);
    expect(asked.value(LINE.rowB)).toBeUndefined();
    expect(asked.value(LINE.scheduleE)).toBeUndefined();

    const answered = fundReturn({
      boxes: TRADING,
      holding: TRADES,
      facts: [carryover, stated(KEYS.tradingFundDisallowedCarryover, 400)],
    });
    expect(answered.value(LINE.allowed)).toBe(3500);
    expect(answered.value(LINE.rowB)).toBe(2900);
  });

  it("gives the fund a row for the carryover alone, with no interest this year", () => {
    const result = fundReturn({
      boxes: [{ box: "5", amount: 6000 }],
      holding: TRADES,
      facts: [
        stated(KEYS.disallowedCarryover, 1000),
        stated(KEYS.tradingFundDisallowedCarryover, 1000),
      ],
    });
    expect(result.value("schedule-e.1.line.28_row_a_col_i_nonpassive_loss_allowed")).toBe(1000);
    expect(result.value(LINE.scheduleE)).toBe(-1000);
  });

  it("waits for the participation answer, and is a gap for an owner who works in it", () => {
    const waiting = fundReturn({ boxes: TRADING, holding: { tradesFinancialInstruments: true } });
    expect(waiting.missing("form-4952")).toContain(FUND_HOLDING_KEY);
    expect(waiting.value(LINE.scheduleE)).toBeUndefined();

    const working = { tradesFinancialInstruments: true, materiallyParticipated: true };
    const result = fundReturn({ boxes: TRADING, holding: working });
    expect(result.gap(LINE.interest)).toContain("163(d)(5)(A)");
    expect(result.value(LINE.scheduleE)).toBeUndefined();
  });
});

describe("codes A and B: the investment income and expenses the K-1 states", () => {
  const interest = { box: "13", code: "H", amount: 100 };

  it("adds only the income above the K-1's own boxes, and the expenses above code AE", () => {
    const result = fundReturn({
      boxes: [
        { box: "5", amount: 6000 },
        { box: "6a", amount: 3000 },
        { box: "13", code: "AE", amount: 1200 },
        { box: "20", code: "A", amount: 9700 },
        { box: "20", code: "B", amount: 1500 },
        interest,
      ],
      holding: INVESTS,
    });
    expect(result.value(LINE.income)).toBe(9700);
    expect(result.value(LINE.expenses)).toBe(300);
  });

  it("asks for a statement's amounts only while Form 4952 files", () => {
    const codes = [
      { box: "20", code: "A" },
      { box: "20", code: "B" },
    ];
    const asked = fundReturn({ boxes: [interest, ...codes], holding: INVESTS });
    expect(asked.missing("form-4952")).toEqual([FUND_KEY]);
    expect(asked.value(LINE.income)).toBeUndefined();
    expect(asked.value(LINE.expenses)).toBeUndefined();

    const income = { box: "5", amount: 6000 };
    const without = fundReturn({ boxes: [income, ...codes], holding: INVESTS });
    expect(without.files("form-4952")).toBe(false);
    expect(without.value("form-1040.line.9")).toBe(456000);
  });

  it("does not hold an S corporation K-1 with code A and no investment interest", () => {
    const result = fundReturn({
      sCorporation: true,
      boxes: [
        { box: "4", amount: 450 },
        { box: "17", code: "A", amount: 450 },
      ],
      holding: { materiallyParticipated: false },
    });
    expect(result.files("form-4952")).toBe(false);
    expect(result.value("form-1040.line.2b")).toBe(450);
    expect(result.value("form-1040.line.9")).toBe(450450);
  });

  it("takes an S corporation's code H and code A the same way", () => {
    const result = fundReturn({
      sCorporation: true,
      boxes: [
        { box: "4", amount: 450 },
        { box: "12", code: "H", amount: 300 },
        { box: "17", code: "A" },
      ],
      holding: INVESTS,
    });
    expect(result.value(LINE.interest)).toBe(300);
    expect(result.missing("form-4952")).toEqual([S_CORPORATION_KEY]);
  });
});
