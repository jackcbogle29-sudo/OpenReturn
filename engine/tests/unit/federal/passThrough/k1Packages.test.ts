/*
 * K-1s whose items meet on one form: royalties (Schedule E Part I), a fund's
 * investment income and interest (Form 4952), a publicly traded partnership's net
 * income, and a passive business's section 1231 gain (Forms 8582 and 4797).
 * Single, Florida, wages of 400,000; made-up entities. Every amount was worked by
 * hand before the engine ran, in the comment next to it.
 */

import { describe, expect, it } from "vitest";
import {
  INVESTMENT_INTEREST_KEYS,
  SECTION_1231_KEYS,
  type K1Box,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { decisionsWith, evaluateK1s, limitedPartner, row, shareholder } from "./k1Return.js";

const itemized = decisionsWith("decisions.itemize_vs_standard", "itemized");

/* An itemized return's gifts, and the investment interest the filer paid outside the K-1s. */
const investor = (interestPaid: number): TaxFactRow[] => [
  row("investment_income", INVESTMENT_INTEREST_KEYS.expensePaid, interestPaid),
  row("investment_income", INVESTMENT_INTEREST_KEYS.disallowedCarryover, 0),
  row("investment_income", INVESTMENT_INTEREST_KEYS.electedQualifiedDividendsAndGain, 0),
  row("investment_income", INVESTMENT_INTEREST_KEYS.investmentExpenses, 0),
  row("charitable", "charitable.cash", 30000),
  row("charitable", "charitable.all_to_fifty_percent_organizations", true),
];

type Run = ReturnType<typeof evaluateK1s>;
/* The amounts of a form's lines, "0.line." left out. */
const lines = (run: Run, formId: string, names: string[]) =>
  Object.fromEntries(names.map((name) => [name, run.value(formId, `0.line.${name}`)]));
const partII = (run: Run, line: string) => run.value("schedule-e", `1.line.${line}`);
const agi = (run: Run) => run.value("form-1040", "line.11a");

const FORM_4952 = [
  "1_investment_interest_paid",
  "4a_gross_investment_income",
  "5_investment_expenses",
  "6_net_investment_income",
  "8_investment_interest_deduction",
];

describe("a fund with royalties, expenses and investment interest", () => {
  const royalties: K1Box = { box: "7", amount: 12000 };
  const expenses: K1Box = { box: "13", code: "I", amount: 2000 };

  it("one that invests: each amount once on Forms 4952 and 8960", () => {
    const run = evaluateK1s(
      [
        ...limitedPartner([
          { box: "5", amount: 3000 },
          { box: "6a", amount: 2000 },
          { box: "6b", amount: 2000 },
          royalties,
          { box: "11", code: "ZZ", kind: "ordinary_portfolio", amount: 1000 },
          { box: "13", code: "H", amount: 15000 },
          expenses,
          { box: "13", code: "AE", amount: 1000 },
          // 3,000 + 2,000 + 12,000 + 1,000, and 2,000 + 1,000.
          { box: "20", code: "A", amount: 18000 },
          { box: "20", code: "B", amount: 3000 },
        ]),
        ...investor(0),
      ],
      itemized,
    );
    // 18,000 less 2,000 of qualified dividends less 2,000 of code I; code AE is never deducted.
    expect(lines(run, "form-4952", FORM_4952)).toEqual({
      "1_investment_interest_paid": 15000,
      "4a_gross_investment_income": 18000,
      "5_investment_expenses": 2000,
      "6_net_investment_income": 14000,
      "8_investment_interest_deduction": 14000,
    });
    expect(run.value("schedule-a", "0.line.9_investment_interest")).toBe(14000);
    expect(run.value("schedule-1", "0.line.8z")).toBe(1000);
    // 400,000 + 3,000 + 2,000 + (12,000 − 2,000) + 1,000.
    expect(agi(run)).toBe(416000);
    // 3,000 + 2,000 + 10,000 + 1,000 = 16,000, less 14,000; 3.8% of 2,000.
    expect(lines(run, "form-8960", ["1", "2", "4a", "7", "8", "12", "17"])).toEqual({
      "1": 3000,
      "2": 2000,
      "4a": 10000,
      "7": 1000,
      "8": 16000,
      "12": 2000,
      "17": 76,
    });
  });

  it("one that trades: its interest and expenses on Schedule E, line 5 counts code I once", () => {
    const run = evaluateK1s([
      ...limitedPartner(
        [
          { box: "7", amount: 1000 },
          { box: "11", code: "ZZ", kind: "trading", amount: 20000 },
          { box: "13", code: "ZZ", kind: "trading", amount: 5000 },
          { box: "13", code: "H", amount: 4000 },
          { box: "13", code: "I", amount: 300 },
          { box: "20", code: "A", amount: 21000 },
          { box: "20", code: "B", amount: 5300 },
        ],
        { tradesFinancialInstruments: true },
      ),
      ...investor(0),
    ]);
    // Code A repeats the royalties and the trading gain, which is on line 4d; 5,000 + 300.
    expect(run.value("form-4952", "0.line.4d_net_gain_investment_property")).toBe(20000);
    expect(lines(run, "form-4952", FORM_4952)).toEqual({
      "1_investment_interest_paid": 4000,
      "4a_gross_investment_income": 1000,
      "5_investment_expenses": 5300,
      "6_net_investment_income": 15700,
      "8_investment_interest_deduction": 4000,
    });
    expect(partII(run, "29a_totals_col_k")).toBe(20000);
    // 5,000 + 4,000.
    expect(partII(run, "29b_totals_col_i")).toBe(9000);
    // 11,000 + (1,000 − 300).
    expect(partII(run, "41_total_income_or_loss")).toBe(11700);
    expect(agi(run)).toBe(411700);
    // Trading income is net investment income; 3.8% of 11,700.
    expect(lines(run, "form-8960", ["4a", "4b", "12", "17"])).toEqual({
      "4a": 11700,
      "4b": undefined,
      "12": 11700,
      "17": 445,
    });
  });
});

describe("a publicly traded partnership next to a passive business", () => {
  it("its net income is investment income once, and frees no loss of the other", () => {
    const run = evaluateK1s(
      [
        ...limitedPartner(
          [
            { box: "1", amount: 6000 },
            { box: "2", amount: -2000 },
            { box: "5", amount: 500 },
            { box: "7", amount: 1000 },
            { box: "20", code: "A", amount: 6000 },
          ],
          { netIncomeSource: undefined, realEstateProfessional: false },
          { publiclyTraded: true },
        ),
        ...shareholder([{ box: "1", amount: -3000 }], { materiallyParticipated: false }),
        ...investor(5000),
      ],
      itemized,
    );
    // Net gain of the partnership: 6,000 − 2,000 = 4,000. Code A's 6,000 is 500 + 1,000 + 4,000 and 500 more.
    expect(lines(run, "form-4952", FORM_4952)).toEqual({
      "1_investment_interest_paid": 5000,
      "4a_gross_investment_income": 6000,
      "5_investment_expenses": 0,
      "6_net_investment_income": 6000,
      "8_investment_interest_deduction": 5000,
    });
    expect(partII(run, "29a_totals_col_k")).toBe(4000);
    expect(partII(run, "29a_totals_col_h")).toBe(2000);
    // The partnership's own 2,000; nothing of the shareholder's 3,000.
    expect(partII(run, "29b_totals_col_g")).toBe(2000);
    expect(lines(run, "form-8582", ["2a_other_net_income", "2b_other_net_loss"])).toEqual({
      "2a_other_net_income": undefined,
      "2b_other_net_loss": 3000,
    });
    // 400,000 + 500 + 1,000 + 4,000.
    expect(agi(run)).toBe(405500);
    // 500 + 5,000 − 5,000 of interest; 3.8% of 500.
    expect(lines(run, "form-8960", ["1", "4a", "8", "12", "17"])).toEqual({
      "1": 500,
      "4a": 5000,
      "8": 5500,
      "12": 500,
      "17": 19,
    });
  });
});

describe("a passive business with a section 1231 gain and royalties", () => {
  it("the gain frees its own loss first, then another K-1's; the royalty frees none", () => {
    const run = evaluateK1s([
      ...limitedPartner([
        { box: "1", amount: -2000 },
        { box: "7", amount: 1000 },
        { box: "10", amount: 9000 },
        { box: "13", code: "I", amount: 200 },
      ]),
      ...shareholder([{ box: "1", amount: -10000 }], { materiallyParticipated: false }),
      row("business_property_sale", SECTION_1231_KEYS.nonrecapturedLosses, 0),
    ]);
    // Line 2: 9,000 of gain, 2,000 + 10,000 of losses.
    expect(lines(run, "form-8582", ["2a_other_net_income", "2b_other_net_loss"])).toEqual({
      "2a_other_net_income": 9000,
      "2b_other_net_loss": 12000,
    });
    expect(run.value("form-8582", "0.line.3_combined")).toBe(-3000);
    // 2,000, and 10,000 less the 3,000 held back.
    expect(partII(run, "28_row_a_col_g_passive_loss_allowed")).toBe(2000);
    expect(partII(run, "28_row_b_col_g_passive_loss_allowed")).toBe(7000);
    // (1,000 − 200) − 9,000.
    expect(partII(run, "41_total_income_or_loss")).toBe(-8200);
    expect(run.value("form-4797", "0.line.7_net_section_1231_gain_loss")).toBe(9000);
    // 400,000 − 8,200 + 9,000.
    expect(agi(run)).toBe(400800);
    // −8,200 + 9,000: a passive business's gain stays in; 3.8% of 800.
    expect(lines(run, "form-8960", ["4a", "4b", "5a", "5b", "12", "17"])).toEqual({
      "4a": -8200,
      "4b": undefined,
      "5a": 9000,
      "5b": undefined,
      "12": 800,
      "17": 30,
    });
  });
});
