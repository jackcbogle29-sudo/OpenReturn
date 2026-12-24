/*
 * ryma — expected values, drafted from the engine's output on 2026-12-23
 * (scripts/draftExpected.ts).
 *
 * UNVERIFIED: no CPA return or filed-return check stands behind these
 * values. The main lines of Form 6781, Schedule D, Form 4952, Schedule E, Form
 * 8960, Form 8959 and Form 1040 are also worked by
 * hand in the README; the other lines copy a document or one of those lines.
 *
 * Edit by hand. Change a value only after you verify it against the form
 * instructions or a filed return (scripts/compareFiled).
 */

import type { ExpectedResults } from "../../../types.js";

const EXPECTED: Record<string, Partial<ExpectedResults>> = {
  "schedule-b": {
    engineFields: {
      // Line 1 — Amount (row 1)
      "schedule-b.0.line.1_amount_1": 6000,
      // Line 2 — Add the amounts on line 1
      "schedule-b.0.line.2_total_interest": 6000,
      // Line 4 — Subtract line 3 from line 2. Enter the result here and on Form 1040, line 2b
      "schedule-b.0.line.4_taxable_interest": 6000,
      // Line 5 — Amount (row 1)
      "schedule-b.0.line.5_amount_1": 3000,
      // Line 6 — Add the amounts on line 5. Enter the total here and on Form 1040, line 3b
      "schedule-b.0.line.6_total_ordinary_dividends": 3000,
    },
  },
  "form-6781": {
    engineFields: {
      // Line 1, row 1 — (c) Gain
      "form-6781.0.line.1_row1_col_c": 10000,
      // Line 2 — Add the amounts on line 1 in columns (b) and (c): (c) Gain
      "form-6781.0.line.2_total_col_c": 10000,
      // Line 3 — Net gain or (loss). Combine line 2, columns (b) and (c)
      "form-6781.0.line.3_net_gain_or_loss": 10000,
      // Line 5 — Combine lines 3 and 4
      "form-6781.0.line.5_combine_lines_3_and_4": 10000,
      // Line 7 — Combine lines 5 and 6
      "form-6781.0.line.7_combine_lines_5_and_6": 10000,
      // Line 8 — Short-term capital gain or (loss). Multiply line 7 by 40% (0.40)
      "form-6781.0.line.8_short_term_capital_gain_loss": 4000,
      // Line 9 — Long-term capital gain or (loss). Multiply line 7 by 60% (0.60)
      "form-6781.0.line.9_long_term_capital_gain_loss": 6000,
    },
  },
  "schedule-d": {
    engineFields: {
      // Line 4 — Short-term gain or (loss) from Form 6781
      "schedule-d.0.line.4_short_term_gain_other_forms": 4000,
      // Line 5 — Net short-term gain or (loss) from Schedule K-1
      "schedule-d.0.line.5_net_short_term_passthrough": -1500,
      // Line 7 — Net short-term capital gain or (loss). Combine lines 1a through 6 in column (h)
      "schedule-d.0.line.7_net_short_term_gain_loss": 2500,
      // Line 11 — Long-term gain or (loss) from Form 6781
      "schedule-d.0.line.11_long_term_gain_other_forms": 6000,
      // Line 12 — Net long-term gain or (loss) from Schedule K-1
      "schedule-d.0.line.12_net_long_term_passthrough": 5000,
      // Line 15 — Net long-term capital gain or (loss). Combine lines 8a through 14 in column (h)
      "schedule-d.0.line.15_net_long_term_gain_loss": 11000,
      // Line 16 — Combine lines 7 and 15 and enter the result
      "schedule-d.1.line.16_combined_gain_loss": 13500,
    },
  },
  "form-4952": {
    engineFields: {
      // Line 1 — Investment interest expense paid or accrued in 2025
      "form-4952.0.line.1_investment_interest_paid": 2500,
      // Line 3 — Total investment interest expense. Add lines 1 and 2
      "form-4952.0.line.3_total_investment_interest": 2500,
      // Line 4a — Gross income from property held for investment
      "form-4952.0.line.4a_gross_investment_income": 9000,
      // Line 4b — Qualified dividends included on line 4a
      "form-4952.0.line.4b_qualified_dividends": 2000,
      // Line 4c — Subtract line 4b from line 4a
      "form-4952.0.line.4c_income_less_qualified_dividends": 7000,
      // Line 4d — Net gain from the disposition of property held for investment
      "form-4952.0.line.4d_net_gain_investment_property": 13500,
      // Line 4e — The smaller of line 4d or the net capital gain
      "form-4952.0.line.4e_smaller_net_gain_or_capital_gain": 11000,
      // Line 4f — Subtract line 4e from line 4d
      "form-4952.0.line.4f_net_gain_less_capital_gain": 2500,
      // Line 4h — Investment income. Add lines 4c, 4f, and 4g
      "form-4952.0.line.4h_investment_income": 9500,
      // Line 5 — Investment expenses: box 1's trading loss; box 20 code B is all code AE of box 13, which nobody deducts
      "form-4952.0.line.5_investment_expenses": 4000,
      // Line 6 — Net investment income. Subtract line 5 from line 4h. If zero or less, enter -0-
      "form-4952.0.line.6_net_investment_income": 5500,
      // Line 7 — Disallowed investment interest expense to be carried forward
      "form-4952.0.line.7_disallowed_interest_carryforward": 0,
      // Line 8 — Investment interest expense deduction. Enter the smaller of line 3 or line 6
      "form-4952.0.line.8_investment_interest_deduction": 2500,
    },
  },
  "schedule-e": {
    engineFields: {
      // Line 28 row A — (i) Nonpassive loss allowed (see Schedule K-1)
      "schedule-e.1.line.28_row_a_col_i_nonpassive_loss_allowed": 4000,
      // Line 28 row B — (i) Nonpassive loss allowed (see Schedule K-1)
      "schedule-e.1.line.28_row_b_col_i_nonpassive_loss_allowed": 2500,
      // Line 29b — Totals, column (i) nonpassive loss allowed
      "schedule-e.1.line.29b_totals_col_i": 6500,
      // Line 31 — Add columns (g), (i), and (j) of line 29b
      "schedule-e.1.line.31_add_loss_columns": 6500,
      // Line 32 — Total partnership and S corporation income or (loss). Combine lines 30 and 31
      "schedule-e.1.line.32_total_partnership_s_corp_income": -6500,
      // Line 41 — Total income or (loss). Combine lines 26, 32, 37, 39, and 40
      "schedule-e.1.line.41_total_income_or_loss": -6500,
    },
    renderedText: {
      "schedule-e.1.line.28_row_a_col_a_name": "Tule Canyon Trend Fund LP",
      "schedule-e.1.line.28_row_b_col_a_name": "Tule Canyon Trend Fund LP, investment interest",
    },
    renderedChecked: ["schedule-e.1.line.27_no"],
  },
  "schedule-1": {
    engineFields: {
      // Line 5 — Schedule E line 41
      "schedule-1.0.line.5": -6500,
      // Line 10 — Combine lines 1 through 7 and 9. This is your additional income
      "schedule-1.0.line.10": -6500,
    },
  },
  "form-8959": {
    engineFields: {
      // Line 1 — Medicare wages and tips from Form W-2, box 5
      "form-8959.0.line.1_medicare_wages_tips": 450000,
      // Line 4 — Add lines 1 through 3
      "form-8959.0.line.4_total_medicare_wages": 450000,
      // Line 5 — Enter the following amount for your filing status
      "form-8959.0.line.5_filing_status_threshold_wages": 200000,
      // Line 6 — Subtract line 5 from line 4. If zero or less, enter -0-
      "form-8959.0.line.6_excess_medicare_wages": 250000,
      // Line 7 — Additional Medicare Tax on Medicare wages. Multiply line 6 by 0.9% (0.009)
      "form-8959.0.line.7_additional_medicare_tax_wages": 2250,
      // Line 18 — Total Additional Medicare Tax. Add lines 7, 13, and 17
      "form-8959.0.line.18_total_additional_medicare_tax": 2250,
      // Line 19 — Medicare tax withheld from Form W-2, box 6
      "form-8959.0.line.19_medicare_tax_withheld": 8775,
      // Line 20 — Enter the amount from line 1
      "form-8959.0.line.20_medicare_wages_from_line1": 450000,
      // Line 21 — Regular Medicare tax withholding: 1.45% of line 20
      "form-8959.0.line.21_regular_medicare_tax_on_wages": 6525,
      // Line 22 — Additional Medicare Tax withholding: line 19 less line 21
      "form-8959.0.line.22_additional_medicare_tax_withholding_wages": 2250,
      // Line 24 — Total Additional Medicare Tax withholding. Add lines 22 and 23
      "form-8959.0.line.24_total_additional_medicare_tax_withholding": 2250,
    },
  },
  "form-8960": {
    engineFields: {
      // Line 1 — Taxable interest (see instructions)
      "form-8960.0.line.1": 6000,
      // Line 2 — Ordinary dividends (see instructions)
      "form-8960.0.line.2": 3000,
      // Line 4a — Schedule 1 line 5
      "form-8960.0.line.4a": -6500,
      // Line 4c — Combine lines 4a and 4b
      "form-8960.0.line.4c": -6500,
      // Line 5a — Net gain or loss from disposition of property (see instructions)
      "form-8960.0.line.5a": 13500,
      // Line 5d — Combine lines 5a through 5c
      "form-8960.0.line.5d": 13500,
      // Line 8 — Total investment income. Combine lines 1, 2, 3, 4c, 5d, 6, and 7
      "form-8960.0.line.8": 16000,
      // Line 12 — Net investment income: line 8 less line 11
      "form-8960.0.line.12": 16000,
      // Line 13 — Modified adjusted gross income (see instructions)
      "form-8960.0.line.13": 466000,
      // Line 14 — Threshold based on filing status (see instructions)
      "form-8960.0.line.14": 200000,
      // Line 15 — Subtract line 14 from line 13. If zero or less, enter -0-
      "form-8960.0.line.15": 266000,
      // Line 16 — Enter the smaller of line 12 or line 15
      "form-8960.0.line.16": 16000,
      // Line 17 — Net investment income tax for individuals. Multiply line 16 by 3.8% (0.038)
      "form-8960.0.line.17": 608,
    },
  },
  "schedule-2": {
    engineFields: {
      // Line 11 — Additional Medicare Tax. Attach Form 8959
      "schedule-2.0.line.11_additional_medicare_tax": 2250,
      // Line 12 — Net investment income tax. Attach Form 8960
      "schedule-2.0.line.12_net_investment_income_tax": 608,
      // Line 21 — Total other taxes
      "schedule-2.1.line.21_total_other_taxes": 2858,
    },
  },
  "form-1040": {
    engineFields: {
      // Line 1a — Total amount from Form(s) W-2, box 1
      "form-1040.line.1a": 450000,
      // Line 1z — Add lines 1a through 1h
      "form-1040.line.1z": 450000,
      // Line 2b — Taxable interest
      "form-1040.line.2b": 6000,
      // Line 3a — Qualified dividends
      "form-1040.line.3a": 2000,
      // Line 3b — Ordinary dividends
      "form-1040.line.3b": 3000,
      // Line 7a — Capital gain or (loss). Attach Schedule D if required
      "form-1040.line.7a": 13500,
      // Line 8 — Additional income from Schedule 1, line 10
      "form-1040.line.8": -6500,
      // Line 9 — Add lines 1z, 2b, 3b, 4b, 5b, 6b, 7a, and 8. This is your total income
      "form-1040.line.9": 466000,
      // Line 11a — Subtract line 10 from line 9. This is your adjusted gross income
      "form-1040.line.11a": 466000,
      // Line 11b — Amount from line 11a (adjusted gross income)
      "form-1040.line.11b": 466000,
      // Line 12e — Standard deduction or itemized deductions (from Schedule A)
      "form-1040.line.12e": 15750,
      // Line 14 — Add lines 12e, 13a, and 13b
      "form-1040.line.14": 15750,
      // Line 15 — Subtract line 14 from line 11b. Taxable income
      "form-1040.line.15": 450250,
      // Line 16 — Tax (see instructions)
      "form-1040.line.16": 124535,
      // Line 18 — Add lines 16 and 17
      "form-1040.line.18": 124535,
      // Line 22 — Subtract line 21 from line 18. If zero or less, enter -0-
      "form-1040.line.22": 124535,
      // Line 23 — Other taxes, including self-employment tax, from Schedule 2, line 21
      "form-1040.line.23": 2858,
      // Line 24 — Add lines 22 and 23. Total tax
      "form-1040.line.24": 127393,
      // Line 25a — Federal income tax withheld from Form(s) W-2
      "form-1040.line.25a": 126000,
      // Line 25c — Federal income tax withheld from other forms (see instructions)
      "form-1040.line.25c": 2250,
      // Line 25d — Add lines 25a through 25c
      "form-1040.line.25d": 128250,
      // Line 33 — Add lines 25d, 26, and 32. Total payments
      "form-1040.line.33": 128250,
      // Line 34 — If line 33 is more than line 24, the amount you overpaid
      "form-1040.line.34": 857,
      // Line 35a — Amount of line 34 you want refunded to you
      "form-1040.line.35a": 857,
    },
  },
};

export function rymaExpected(formId: string): ExpectedResults {
  const expected = EXPECTED[formId] ?? {};
  return {
    engineFields: expected.engineFields ?? {},
    renderedText: expected.renderedText ?? {},
    renderedBlank: expected.renderedBlank ?? [],
    renderedChecked: expected.renderedChecked ?? [],
  };
}
