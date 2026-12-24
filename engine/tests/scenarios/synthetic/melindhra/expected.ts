/*
 * melindhra — expected values, drafted from the engine's output on 2026-12-24
 * (scripts/draftExpected.ts).
 *
 * UNVERIFIED: no CPA return or filed-return check stands behind these
 * values. The main lines of Schedules D and E, Forms 8582, 8995-A, 1116, 8959,
 * 8960 and 1040 are also worked by hand in the README; the other lines copy a
 * document or one of those lines.
 *
 * Edit by hand. Change a value only after you verify it against the form
 * instructions or a filed return (scripts/compareFiled).
 */

import type { ExpectedResults } from "../../../types.js";

const EXPECTED: Record<string, Partial<ExpectedResults>> = {
  "schedule-b": {
    engineFields: {
      // Line 1 — Amount (row 1)
      "schedule-b.0.line.1_amount_1": 10000,
      // Line 2 — Add the amounts on line 1
      "schedule-b.0.line.2_total_interest": 10000,
      // Line 4 — Subtract line 3 from line 2. Enter the result here and on Form 1040 or 1040-SR, l
      "schedule-b.0.line.4_taxable_interest": 10000,
      // Line 5 — Amount (row 1)
      "schedule-b.0.line.5_amount_1": 5000,
      // Line 6 — Add the amounts on line 5. Enter the total here and on Form 1040 or 1040-SR, line
      "schedule-b.0.line.6_total_ordinary_dividends": 5000,
    },
  },
  "schedule-d": {
    engineFields: {
      // Line 5 — Net short-term gain or (loss) from partnerships, S corporations, estates, and tru
      "schedule-d.0.line.5_net_short_term_passthrough": 1000,
      // Line 7 — Net short-term capital gain or (loss). Combine lines 1a through 6 in column (h)
      "schedule-d.0.line.7_net_short_term_gain_loss": 1000,
      // Line 12 — Net long-term gain or (loss) from partnerships, S corporations, estates, and tru
      "schedule-d.0.line.12_net_long_term_passthrough": 11000,
      // Line 15 — Net long-term capital gain or (loss). Combine lines 8a through 14 in column (h)
      "schedule-d.0.line.15_net_long_term_gain_loss": 11000,
      // Line 16 — Combine lines 7 and 15 and enter the result
      "schedule-d.1.line.16_combined_gain_loss": 12000,
    },
  },
  "form-8582": {
    engineFields: {
      // Line 2a — All other passive activities: activities with net income (enter the amount from
      "form-8582.0.line.2a_other_net_income": 10000,
      // Line 2b — All other passive activities: activities with net loss (enter the amount from Pa
      "form-8582.0.line.2b_other_net_loss": 20000,
      // Line 2d — Combine lines 2a, 2b, and 2c
      "form-8582.0.line.2d_other_combined": -10000,
      // Line 3 — Combine lines 1d and 2d and subtract any prior year unallowed CRD
      "form-8582.0.line.3_combined": -10000,
      // Line 10 — Add the income, if any, on lines 1a and 2a and enter the total
      "form-8582.0.line.10_income_lines_1a_2a": 10000,
      // Line 11 — Total losses allowed from all passive activities for 2025. Add lines 9 and 10
      "form-8582.0.line.11_total_losses_allowed": 10000,
      // Part V, row 1 — (a) Current year net income (line 2a)
      "form-8582.1.part5.row_1_col_a_net_income": 1000,
      // Part V, row 1 — (d) Overall gain
      "form-8582.1.part5.row_1_col_d_gain": 1000,
      // Part V, row 2 — (a) Current year net income (line 2a)
      "form-8582.1.part5.row_2_col_a_net_income": 2000,
      // Part V, row 2 — (d) Overall gain
      "form-8582.1.part5.row_2_col_d_gain": 2000,
      // Part V, row 3 — (a) Current year net income (line 2a)
      "form-8582.1.part5.row_3_col_a_net_income": 3000,
      // Part V, row 3 — (d) Overall gain
      "form-8582.1.part5.row_3_col_d_gain": 3000,
      // Part V, row 4 — (a) Current year net income (line 2a)
      "form-8582.1.part5.row_4_col_a_net_income": 4000,
      // Part V, row 4 — (d) Overall gain
      "form-8582.1.part5.row_4_col_d_gain": 4000,
      // Part V, row 5 — (b) Current year net loss (line 2b)
      "form-8582.1.part5.row_5_col_b_net_loss": 20000,
      // Part V, row 5 — (e) Overall loss
      "form-8582.1.part5.row_5_col_e_loss": 20000,
      // Part V total — (a) Current year net income (line 2a)
      "form-8582.1.part5.total_col_a_net_income": 10000,
      // Part V total — (b) Current year net loss (line 2b)
      "form-8582.1.part5.total_col_b_net_loss": 20000,
      // Part VII, row 1 — (a) Loss
      "form-8582.1.part7.row_1_col_a_loss": 20000,
      // Part VII, row 1 — (c) Unallowed loss
      "form-8582.1.part7.row_1_col_c_unallowed_loss": 10000,
      // Part VII total — (a) Loss
      "form-8582.1.part7.total_col_a_loss": 20000,
      // Part VII total — (c) Unallowed loss
      "form-8582.1.part7.total_col_c_unallowed_loss": 10000,
      // Part VIII, row 1 — (a) Loss
      "form-8582.1.part8.row_1_col_a_loss": 20000,
      // Part VIII, row 1 — (b) Unallowed loss
      "form-8582.1.part8.row_1_col_b_unallowed_loss": 10000,
      // Part VIII, row 1 — (c) Allowed loss
      "form-8582.1.part8.row_1_col_c_allowed_loss": 10000,
      // Part VIII total — (a) Loss
      "form-8582.1.part8.total_col_a_loss": 20000,
      // Part VIII total — (b) Unallowed loss
      "form-8582.1.part8.total_col_b_unallowed_loss": 10000,
      // Part VIII total — (c) Allowed loss
      "form-8582.1.part8.total_col_c_allowed_loss": 10000,
    },
  },
  "schedule-e": {
    engineFields: {
      // Line 28 row A — (h) Passive income from Schedule K-1
      "schedule-e.1.line.28_row_a_col_h_passive_income": 1000,
      // Line 28 row B — (h) Passive income from Schedule K-1
      "schedule-e.1.line.28_row_b_col_h_passive_income": 2000,
      // Line 28 row C — (h) Passive income from Schedule K-1
      "schedule-e.1.line.28_row_c_col_h_passive_income": 3000,
      // Line 28 row D — (h) Passive income from Schedule K-1
      "schedule-e.1.line.28_row_d_col_h_passive_income": 4000,
      // Line 29a — Totals, column (h) passive income
      "schedule-e.1.line.29a_totals_col_h": 10000,
      // Line 29a — Totals, column (k) nonpassive income
      "schedule-e.1.line.29a_totals_col_k": 5000,
      // Line 29b — Totals, column (g) passive loss allowed
      "schedule-e.1.line.29b_totals_col_g": 10000,
      // Line 30 — Add columns (h) and (k) of line 29a
      "schedule-e.1.line.30_add_income_columns": 15000,
      // Line 31 — Add columns (g), (i), and (j) of line 29b
      "schedule-e.1.line.31_add_loss_columns": 10000,
      // Line 32 — Total partnership and S corporation income or (loss). Combine lines 30 and 31
      "schedule-e.1.line.32_total_partnership_s_corp_income": 5000,
      // Line 41 — Total income or (loss). Combine lines 26, 32, 37, 39, and 40
      "schedule-e.1.line.41_total_income_or_loss": 5000,
    },
  },
  "schedule-1": {
    engineFields: {
      // Line 5 — Rental real estate, royalties, partnerships, S corporations, trusts, etc. Attach
      "schedule-1.0.line.5": 5000,
      // Line 10 — Combine lines 1 through 7 and 9. This is your additional income
      "schedule-1.0.line.10": 5000,
      // Line 24k — Excess deductions of section 67(e) expenses from Schedule K-1 (Form 1041)
      "schedule-1.1.line.24k": 4000,
      // Line 25 — Total other adjustments. Add lines 24a through 24z
      "schedule-1.1.line.25": 4000,
      // Line 26 — Adjustments to income. Add lines 11 through 23 and 25
      "schedule-1.1.line.26": 4000,
    },
  },
  "form-8995-a": {
    engineFields: {
      // Line 28 — Qualified REIT dividends and publicly traded partnership (PTP) income or (loss)
      "form-8995-a.1.line.28": 5000,
      // Line 30 — Total qualified REIT dividends and PTP income. Combine lines 28 and 29. If less
      "form-8995-a.1.line.30": 5000,
      // Line 31 — REIT and PTP component. Multiply line 30 by 20% (0.20)
      "form-8995-a.1.line.31": 1000,
      // Line 32 — Qualified business income deduction before the income limitation. Add lines 27 a
      "form-8995-a.1.line.32": 1000,
      // Line 33 — Taxable income before qualified business income deduction
      "form-8995-a.1.line.33": 496500,
      // Line 34 — Enter your net capital gain, if any, increased by any qualified dividends
      "form-8995-a.1.line.34": 15000,
      // Line 35 — Subtract line 34 from line 33. If zero or less, enter -0-
      "form-8995-a.1.line.35": 481500,
      // Line 36 — Income limitation. Multiply line 35 by 20% (0.20)
      "form-8995-a.1.line.36": 96300,
      // Line 37 — Qualified business income deduction before the domestic production activities de
      "form-8995-a.1.line.37": 1000,
      // Line 39 — Total qualified business income deduction. Add lines 37 and 38
      "form-8995-a.1.line.39": 1000,
    },
  },
  "form-1116": {
    engineFields: {
      // Line 1a — Gross income from sources within country shown above and of the type checked abo
      "form-1116.0.line.1a_gross_foreign_income_col_a": 8000,
      // Line 1a — Gross income from sources within country shown above and of the type checked abo
      "form-1116.0.line.1a_gross_foreign_income_total": 8000,
      // Line 3a — Certain itemized deductions or standard deduction, column A
      "form-1116.0.line.3a_itemized_or_standard_deduction_col_a": 31500,
      // Line 3b — Other deductions (attach statement), column A
      "form-1116.0.line.3b_other_deductions_col_a": 4000,
      // Line 3c — Add lines 3a and 3b, column A
      "form-1116.0.line.3c_add_lines_3a_3b_col_a": 35500,
      // Line 3d — Gross foreign source income, column A
      "form-1116.0.line.3d_gross_foreign_source_income_col_a": 8000,
      // Line 3e — Gross income from all sources, column A
      "form-1116.0.line.3e_gross_income_all_sources_col_a": 709000,
      // Line 3g — Multiply line 3c by line 3f, column A
      "form-1116.0.line.3g_multiply_3c_by_3f_col_a": 401,
      // Line 6 — Add lines 2, 3g, 4a, 4b, and 5, column A
      "form-1116.0.line.6_total_deductions_and_losses_col_a": 401,
      // Line 6 — Add lines 2, 3g, 4a, 4b, and 5, Total (add cols. A, B, and C)
      "form-1116.0.line.6_total_deductions_and_losses_total": 401,
      // Line 7 — Subtract line 6 from line 1a
      "form-1116.0.line.7_net_foreign_source_income": 7599,
      // Country A — In U.S. dollars, taxes withheld at source on: (s) Interest
      "form-1116.0.line.row_a_usd_withheld_interest_col_s": 800,
      // Country A — (u) Total foreign taxes paid or accrued (add cols. (q) through (t))
      "form-1116.0.line.row_a_total_foreign_taxes_col_u": 800,
      // Line 8 — Add lines A through C, column (u)
      "form-1116.0.line.8_total_foreign_taxes_paid": 800,
      // Line 9 — Enter the amount from line 8. These are your total foreign taxes paid or accrued
      "form-1116.1.line.9_foreign_taxes_from_line_8": 800,
      // Line 11 — Add lines 9 and 10
      "form-1116.1.line.11_add_lines_9_10": 800,
      // Line 14 — Combine lines 11, 12, and 13. This is the total amount of foreign taxes availabl
      "form-1116.1.line.14_foreign_taxes_available_for_credit": 800,
      // Line 15 — Enter the amount from line 7. This is your taxable income or (loss) from sources
      "form-1116.1.line.15_foreign_taxable_income_from_line_7": 7599,
      // Line 17 — Combine the amounts on lines 15 and 16. This is your net foreign source taxable
      "form-1116.1.line.17_net_foreign_source_taxable_income": 7599,
      // Line 18 — Individuals: Enter the sum of (i) Form 1040, 1040-SR, or 1040-NR, line 11b, minu
      "form-1116.1.line.18_taxable_income_all_sources": 486581,
      // Line 20 — Individuals: Enter the total of Form 1040, 1040-SR, or 1040-NR, line 16, and Sch
      "form-1116.1.line.20_tax_before_credits": 110136,
      // Line 21 — Multiply line 20 by line 19 (maximum amount of credit)
      "form-1116.1.line.21_maximum_amount_of_credit": 1718,
      // Line 23 — Add lines 21 and 22
      "form-1116.1.line.23_add_lines_21_22": 1718,
      // Line 24 — Enter the smaller of line 14 or line 23
      "form-1116.1.line.24_smaller_of_line_14_or_23": 800,
      // Line 27 — Credit for taxes on passive category income
      "form-1116.1.line.27_credit_passive_category_income": 800,
      // Line 32 — Add lines 25 through 31
      "form-1116.1.line.32_add_lines_25_through_31": 800,
      // Line 33 — Enter the smaller of line 20 or line 32
      "form-1116.1.line.33_smaller_of_line_20_or_32": 800,
      // Line 35 — Subtract line 34 from line 33. This is your foreign tax credit
      "form-1116.1.line.35_foreign_tax_credit": 800,
    },
  },
  "schedule-3": {
    engineFields: {
      // Line 1 — Foreign tax credit. Attach Form 1116 if required
      "schedule-3.0.line.1": 800,
      // Line 8 — Add lines 1 through 4, 5a, 5b, and 7. Enter here and on Form 1040, line 20
      "schedule-3.0.line.8": 800,
    },
  },
  "form-8959": {
    engineFields: {
      // Line 1 — Medicare wages and tips from Form W-2, box 5
      "form-8959.0.line.1_medicare_wages_tips": 500000,
      // Line 4 — Add lines 1 through 3
      "form-8959.0.line.4_total_medicare_wages": 500000,
      // Line 5 — Enter the following amount for your filing status
      "form-8959.0.line.5_filing_status_threshold_wages": 250000,
      // Line 6 — Subtract line 5 from line 4. If zero or less, enter -0-
      "form-8959.0.line.6_excess_medicare_wages": 250000,
      // Line 7 — Additional Medicare Tax on Medicare wages. Multiply line 6 by 0.9% (0.009)
      "form-8959.0.line.7_additional_medicare_tax_wages": 2250,
      // Line 18 — Total Additional Medicare Tax. Add lines 7, 13, and 17
      "form-8959.0.line.18_total_additional_medicare_tax": 2250,
      // Line 19 — Medicare tax withheld from Form W-2, box 6
      "form-8959.0.line.19_medicare_tax_withheld": 8330,
      // Line 20 — Enter the amount from line 1
      "form-8959.0.line.20_medicare_wages_from_line1": 500000,
      // Line 21 — Multiply line 20 by 1.45% (0.0145). Regular Medicare tax withholding on Medicare
      "form-8959.0.line.21_regular_medicare_tax_on_wages": 7250,
      // Line 22 — Subtract line 21 from line 19. If zero or less, enter -0-. Additional Medicare T
      "form-8959.0.line.22_additional_medicare_tax_withholding_wages": 1080,
      // Line 24 — Total Additional Medicare Tax withholding. Add lines 22 and 23
      "form-8959.0.line.24_total_additional_medicare_tax_withholding": 1080,
    },
  },
  "form-8960": {
    engineFields: {
      // Line 1 — Taxable interest (see instructions)
      "form-8960.0.line.1": 10000,
      // Line 2 — Ordinary dividends (see instructions)
      "form-8960.0.line.2": 5000,
      // Line 4a — Rental real estate, royalties, partnerships, S corporations, trusts, trades or b
      "form-8960.0.line.4a": 5000,
      // Line 4c — Combine lines 4a and 4b
      "form-8960.0.line.4c": 5000,
      // Line 5a — Net gain or loss from disposition of property (see instructions)
      "form-8960.0.line.5a": 12000,
      // Line 5d — Combine lines 5a through 5c
      "form-8960.0.line.5d": 12000,
      // Line 8 — Total investment income. Combine lines 1, 2, 3, 4c, 5d, 6, and 7
      "form-8960.0.line.8": 32000,
      // Line 10 — Additional modifications (see instructions)
      "form-8960.0.line.10": 3000,
      // Line 11 — Total deductions and modifications. Add lines 9d and 10
      "form-8960.0.line.11": 3000,
      // Line 12 — Net investment income. Subtract Part II, line 11, from Part I, line 8. If zero o
      "form-8960.0.line.12": 29000,
      // Line 13 — Modified adjusted gross income (see instructions)
      "form-8960.0.line.13": 528000,
      // Line 14 — Threshold based on filing status (see instructions)
      "form-8960.0.line.14": 250000,
      // Line 15 — Subtract line 14 from line 13. If zero or less, enter -0-
      "form-8960.0.line.15": 278000,
      // Line 16 — Enter the smaller of line 12 or line 15
      "form-8960.0.line.16": 29000,
      // Line 17 — Net investment income tax for individuals. Multiply line 16 by 3.8% (0.038)
      "form-8960.0.line.17": 1102,
    },
  },
  "schedule-2": {
    engineFields: {
      // Line 11 — Additional Medicare Tax. Attach Form 8959
      "schedule-2.0.line.11_additional_medicare_tax": 2250,
      // Line 12 — Net investment income tax. Attach Form 8960
      "schedule-2.0.line.12_net_investment_income_tax": 1102,
      // Line 21 — Add lines 4, 7 through 16, 18, and 19. Total other taxes. Enter here and on Form
      "schedule-2.1.line.21_total_other_taxes": 3352,
    },
  },
  "form-1040": {
    engineFields: {
      // Line 1a — Total amount from Form(s) W-2, box 1
      "form-1040.line.1a": 500000,
      // Line 1z — Add lines 1a through 1h
      "form-1040.line.1z": 500000,
      // Line 2a — Tax-exempt interest
      "form-1040.line.2a": 700,
      // Line 2b — Taxable interest
      "form-1040.line.2b": 10000,
      // Line 3a — Qualified dividends
      "form-1040.line.3a": 4000,
      // Line 3b — Ordinary dividends
      "form-1040.line.3b": 5000,
      // Line 7a — Capital gain or (loss). Attach Schedule D if required
      "form-1040.line.7a": 12000,
      // Line 8 — Additional income from Schedule 1, line 10
      "form-1040.line.8": 5000,
      // Line 9 — Add lines 1z, 2b, 3b, 4b, 5b, 6b, 7a, and 8. This is your total income
      "form-1040.line.9": 532000,
      // Line 10 — Adjustments to income from Schedule 1, line 26
      "form-1040.line.10": 4000,
      // Line 11a — Subtract line 10 from line 9. This is your adjusted gross income
      "form-1040.line.11a": 528000,
      // Line 11b — Amount from line 11a (adjusted gross income)
      "form-1040.line.11b": 528000,
      // Line 12e — Standard deduction or itemized deductions (from Schedule A)
      "form-1040.line.12e": 31500,
      // Line 13a — Qualified business income deduction from Form 8995 or Form 8995-A
      "form-1040.line.13a": 1000,
      // Line 14 — Add lines 12e, 13a, and 13b
      "form-1040.line.14": 32500,
      // Line 15 — Subtract line 14 from line 11b. Taxable income
      "form-1040.line.15": 495500,
      // Line 16 — Tax (see instructions)
      "form-1040.line.16": 110136,
      // Line 18 — Add lines 16 and 17
      "form-1040.line.18": 110136,
      // Line 20 — Amount from Schedule 3, line 8
      "form-1040.line.20": 800,
      // Line 21 — Add lines 19 and 20
      "form-1040.line.21": 800,
      // Line 22 — Subtract line 21 from line 18. If zero or less, enter -0-
      "form-1040.line.22": 109336,
      // Line 23 — Other taxes, including self-employment tax, from Schedule 2, line 21
      "form-1040.line.23": 3352,
      // Line 24 — Add lines 22 and 23. Total tax
      "form-1040.line.24": 112688,
      // Line 25a — Federal income tax withheld from Form(s) W-2
      "form-1040.line.25a": 108000,
      // Line 25c — Federal income tax withheld from other forms (see instructions)
      "form-1040.line.25c": 1200,
      // Line 25d — Add lines 25a through 25c
      "form-1040.line.25d": 109200,
      // Line 26 — 2025 estimated tax payments and amount applied from 2024 return
      "form-1040.line.26": 5000,
      // Line 33 — Add lines 25d, 26, and 32. Total payments
      "form-1040.line.33": 114200,
      // Line 34 — If line 33 is more than line 24, the amount you overpaid
      "form-1040.line.34": 1512,
      // Line 35a — Amount of line 34 you want refunded to you
      "form-1040.line.35a": 1512,
    },
  },
};

export function melindhraExpected(formId: string): ExpectedResults {
  const expected = EXPECTED[formId] ?? {};
  return {
    engineFields: expected.engineFields ?? {},
    renderedText: expected.renderedText ?? {},
    renderedBlank: expected.renderedBlank ?? [],
    renderedChecked: expected.renderedChecked ?? [],
  };
}
