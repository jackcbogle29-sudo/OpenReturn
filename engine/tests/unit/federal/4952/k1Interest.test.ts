/*
 * A fund's investment interest, investment income and expenses on Form 4952:
 * line 1 (box 13 code H, box 12 code H), line 4a (code A of box 20 or 17), line
 * 5 (code B less box 13 code AE), and where line 8 goes: "enter that part on the
 * schedule where you report other expenses for that trade or business"
 * (irs-4952-form-2025::sec::part-iii-investment-interest-expense::b01).
 */

import { describe, expect, it } from "vitest";
import {
  INVESTMENT_INTEREST_KEYS as KEYS,
  makeInterestFactKey,
  type K1Box,
} from "../../../../src/facts/index.js";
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
  gains: "form-4952.0.line.4d_net_gain_investment_property",
  expenses: "form-4952.0.line.5_investment_expenses",
  carried: "form-4952.0.line.7_disallowed_interest_carryforward",
  allowed: "form-4952.0.line.8_investment_interest_deduction",
  scheduleA: "schedule-a.0.line.9_investment_interest",
  rowB: "schedule-e.1.line.28_row_b_col_i_nonpassive_loss_allowed",
  rowBName: "schedule-e.1.line.28_row_b_col_a_name",
  scheduleE: "schedule-e.1.line.41_total_income_or_loss",
};

const stated = (key: string, amount: number) => fundFact("deductions", key, amount);

/* A $4,000 trading loss, $8,000 of interest and $2,500 of investment interest: line 6 is 4,000. */
const TRADING = [
  { box: "1", amount: -4000 },
  { box: "5", amount: 8000 },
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
    expect(result.value(LINE.rowB)).toBe(4000);
    expect(result.value(LINE.scheduleE)).toBe(-8000);
    expect(result.value(LINE.carried)).toBe(3000);
  });

  /*
   * Line 3 is 2,500 + 9,000 = 11,500 and line 8 4,000 (decision 4952-2): the fund's part is
   * 4,000 x 2,500 / 11,500 = 870. Total income 450,000 + 8,000 - 4,000 - 870 = 453,130.
   */
  it("shares what is allowed by the interest of each kind", () => {
    const given = { boxes: TRADING, holding: TRADES };
    const own = stated(KEYS.expensePaid, 9000);
    const result = fundReturn({ ...given, facts: [own] });
    expect(result.value(LINE.allowed)).toBe(4000);
    expect(result.value(LINE.rowB)).toBe(870);
    expect(result.value(LINE.scheduleE)).toBe(-4870);
    expect(result.value("form-1040.line.9")).toBe(453130);
    const facts = [...itemizedFacts(9000), own];
    const itemized = fundReturn({ ...given, facts, decisions: ITEMIZED });
    expect(itemized.value(LINE.rowB)).toBe(870);
    expect(itemized.value(LINE.scheduleA)).toBe(3130);
  });

  /*
   * "Allocate the investment interest expense allowed on line 8 of the AMT Form 4952 in the
   * same way" (irs-6251-inst-2025::sec::line-2c-investment-interest::b03). $1,000 of private
   * activity bond interest makes the AMT line 8 5,000: 870 - 5,000 x 2,500 / 11,500 = -217.
   */
  it("shares the AMT line 8 the same way for Form 6251 line 2c", () => {
    const amtItem = { box: "17", code: "A", amount: 200000 };
    const bond = fundFact("investment_income", makeInterestFactKey("bonds"), {
      payerName: "Bond Fund",
      box8: 1000,
      box9: 1000,
    });
    const lineOf = (...facts: ReturnType<typeof stated>[]) => {
      const own = stated(KEYS.expensePaid, 9000);
      const boxes = [...TRADING, amtItem];
      return fundReturn({ boxes, holding: TRADES, facts: [own, ...facts] });
    };
    const line2c = "form-6251.0.line.2c_investment_interest_expense";
    expect(lineOf(bond).value(line2c)).toBe(-217);
    expect(lineOf().value(line2c)).toBeUndefined();
    expect(lineOf().gap(line2c)).toBeUndefined();
  });

  /* A bad year: the $30,000 trading loss is more than the $8,000 of interest, so line 6 and line 8 are 0. */
  it("is no gap when nothing of either kind is allowed", () => {
    const result = fundReturn({
      boxes: [{ box: "1", amount: -30000 }, ...TRADING.slice(1)],
      holding: TRADES,
      facts: [...itemizedFacts(9000), stated(KEYS.expensePaid, 9000)],
      decisions: ITEMIZED,
    });
    expect(result.value(LINE.allowed)).toBe(0);
    expect(result.value(LINE.scheduleE)).toBe(-30000);
    expect(result.value(LINE.scheduleA)).toBe(0);
    expect(result.value("form-1040.line.11a")).toBe(428000);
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

/*
 * The fund's trade is property held for investment for an owner who does no work in
 * it (usc-26-2025::sec::s163::d-5, (A)(ii)): its losses are on line 5, its gains on
 * line 4d (decision 4952-1).
 */
describe("a trading fund's own losses and gains, for an owner who does not work in it", () => {
  const BAD_YEAR = [
    { box: "1", amount: -38000 },
    { box: "5", amount: 22000 },
    { box: "6a", amount: 9000 },
    { box: "6b", amount: 3500 },
    { box: "8", amount: -6000 },
    { box: "9a", amount: -2000 },
    { box: "11", code: "C", amount: -4000 },
    { box: "13", code: "H", amount: 31000 },
    { box: "20", code: "A", amount: 31000 },
  ];

  it("takes box 1's loss off: no interest is allowed in a bad year", () => {
    const result = fundReturn({ boxes: BAD_YEAR, holding: TRADES });
    // Line 4h: 31,000 less 3,500 of qualified dividends; the capital gains net to a loss.
    expect(result.value(LINE.netOfDividends)).toBe(27500);
    expect(result.value(LINE.gains)).toBe(0);
    expect(result.value(LINE.expenses)).toBe(38000);
    expect(result.value(LINE.allowed)).toBe(0);
    expect(result.value(LINE.carried)).toBe(31000);
    // 450,000 + 22,000 + 9,000 - 3,000 - 38,000
    expect(result.value("form-1040.line.11a")).toBe(440000);
  });

  it("counts a loss that code B repeats once, and a trading expense of box 13", () => {
    const repeated = [...BAD_YEAR, { box: "20", code: "B", amount: 38000 }];
    expect(fundReturn({ boxes: repeated, holding: TRADES }).value(LINE.expenses)).toBe(38000);

    const boxes = [
      { box: "5", amount: 22000 },
      { box: "13", code: "ZZ", amount: 15000, kind: "trading" as const },
      { box: "13", code: "H", amount: 9000 },
    ];
    const result = fundReturn({ boxes, holding: TRADES });
    expect(result.value(LINE.expenses)).toBe(15000);
    expect(result.value(LINE.allowed)).toBe(7000);
  });

  it("puts a trading gain on line 4d, once when code A has it too", () => {
    const boxes = (investmentIncome: number) => [
      { box: "1", amount: -20000 },
      { box: "5", amount: 10000 },
      { box: "11", code: "ZZ", amount: 120000, kind: "trading" as const },
      { box: "13", code: "H", amount: 31000 },
      { box: "20", code: "A", amount: investmentIncome },
    ];
    for (const investmentIncome of [10000, 130000]) {
      const result = fundReturn({ boxes: boxes(investmentIncome), holding: TRADES });
      expect(result.value(LINE.income)).toBe(10000);
      expect(result.value(LINE.gains)).toBe(120000);
      expect(result.value(LINE.expenses)).toBe(20000);
      expect(result.value(LINE.allowed)).toBe(31000);
      // 450,000 + 10,000 + 120,000 - 20,000 - 31,000
      expect(result.value("form-1040.line.11a")).toBe(529000);
    }
  });

  it("nets a trading gain with a capital loss: line 4d is total gains over total losses", () => {
    const boxes = [
      { box: "8", amount: -45000 },
      { box: "11", code: "ZZ", amount: 50000, kind: "trading" as const },
      { box: "13", code: "H", amount: 31000 },
    ];
    const result = fundReturn({ boxes, holding: TRADES });
    expect(result.value(LINE.gains)).toBe(5000);
    expect(result.value(LINE.allowed)).toBe(5000);
  });

  it("files Form 4952 for the filer's own interest: the loss is an investment expense", () => {
    const own = [
      fundFact("investment_income", makeInterestFactKey("lamesa-savings"), {
        payerName: "Lamesa Savings Bank",
        box1: 20000,
      }),
      stated(KEYS.expensePaid, 5000),
      stated(KEYS.disallowedCarryover, 0),
      stated(KEYS.investmentExpenses, 0),
    ];
    const loss = [{ box: "1", amount: -38000 }];
    const facts = [...itemizedFacts(9000), ...own];
    const result = fundReturn({ boxes: loss, holding: TRADES, facts, decisions: ITEMIZED });
    expect(result.files("form-4952")).toBe(true);
    expect(result.value(LINE.allowed)).toBe(0);
    expect(result.value(LINE.scheduleA)).toBe(0);
    // An owner who works in the fund, or a passive business: not an investment expense.
    const working = { tradesFinancialInstruments: true, materiallyParticipated: true };
    for (const holding of [working, INVESTS]) {
      const other = fundReturn({ boxes: loss, holding, facts, decisions: ITEMIZED });
      expect(other.files("form-4952")).toBe(false);
      expect(other.value(LINE.scheduleA)).toBe(5000);
    }
  });

  it("asks whether the filer works in a fund with a trading gain only", () => {
    const result = fundReturn({
      boxes: [{ box: "11", code: "ZZ", amount: 50000, kind: "trading" }],
      holding: { tradesFinancialInstruments: true, materiallyParticipated: undefined },
      facts: [stated(KEYS.expensePaid, 5000)],
    });
    expect(result.missing("form-4952")).toContain(FUND_HOLDING_KEY);
    expect(result.value(LINE.gains)).toBeUndefined();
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

  /* Code A is lines 5, 6, 7 and 11 of the K-1's own form: no gain of boxes 8 and 9a (decision passThrough-6). */
  it("takes no gain of boxes 8 and 9a off code A", () => {
    const boxes = [
      { box: "5", amount: 6000 },
      { box: "8", amount: 1500 },
      { box: "9a", amount: 5000 },
      { box: "20", code: "A", amount: 8000 },
      interest,
    ];
    expect(fundReturn({ boxes, holding: INVESTS }).value(LINE.income)).toBe(8000);
  });

  it("counts a box 11 gain that code A has too once: on line 4d", () => {
    const boxes = (investmentIncome: number) => [
      { box: "1", amount: -4000 },
      { box: "5", amount: 6000 },
      { box: "6a", amount: 3000 },
      { box: "6b", amount: 2000 },
      { box: "8", amount: -1500 },
      { box: "9a", amount: 5000 },
      { box: "11", code: "C", amount: 40000 },
      { box: "13", code: "H", amount: 60000 },
      { box: "20", code: "A", amount: investmentIncome },
    ];
    for (const investmentIncome of [9000, 49000]) {
      const result = fundReturn({ boxes: boxes(investmentIncome), holding: TRADES });
      expect(result.value(LINE.income)).toBe(9000);
      // 40% of 40,000 less 1,500 is short term; 24,000 and 5,000 are net capital gain, not elected.
      expect(result.value(LINE.gains)).toBe(43500);
      // 7,000 + 14,500 less the 4,000 trading loss
      expect(result.value(LINE.allowed)).toBe(17500);
      expect(result.value(LINE.carried)).toBe(42500);
    }
  });

  it("does the same for a gain that the statement of box 11 code ZZ names", () => {
    const boxes = [
      { box: "5", amount: 6000 },
      { box: "11", code: "ZZ", amount: 8000, kind: "short_term_gain" as const },
      interest,
      { box: "20", code: "A", amount: 14500 },
    ];
    const result = fundReturn({ boxes, holding: INVESTS });
    expect(result.value(LINE.income)).toBe(6500);
    expect(result.value(LINE.gains)).toBe(8000);
  });

  /* $1,000 of interest and $5,000 of ordinary income from a fund's investments, box 11 code A. */
  it("counts ordinary portfolio income once, with or without code A", () => {
    const boxes = [
      { box: "5", amount: 1000 },
      { box: "11", code: "A", amount: 5000, kind: "ordinary_portfolio" as const },
      { box: "13", code: "H", amount: 4000 },
    ];
    const lineOf = (...more: K1Box[]) => {
      const result = fundReturn({ boxes: [...boxes, ...more], holding: INVESTS });
      return [result.value(LINE.income), result.value(LINE.allowed)];
    };
    expect(lineOf()).toEqual([6000, 4000]);
    expect(lineOf({ box: "20", code: "A", amount: 6000 })).toEqual([6000, 4000]);
    // Code A can hold the gain too: 13,000 less the 7,000 that is on line 4d.
    const gain = { box: "11", code: "ZZ", amount: 7000, kind: "long_term_gain" as const };
    expect(lineOf({ box: "20", code: "A", amount: 6000 }, gain)).toEqual([6000, 4000]);
    expect(lineOf({ box: "20", code: "A", amount: 13000 }, gain)).toEqual([6000, 4000]);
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
