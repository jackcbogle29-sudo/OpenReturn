/*
 * theodrin — LOCKED expected values, drafted from the engine's
 * output on 2026-12-23 (scripts/draftExpected.ts).
 *
 * UNVERIFIED: no CPA return or filed-return check stands behind these
 * values. They are engine output, checked by hand, so a failure means
 * "the engine changed", not "the engine is wrong".
 *
 * Edit by hand. Change a value only after you verify it against the form
 * instructions or a filed return (scripts/compareFiled).
 */

import type { ExpectedResults } from "../../../types.js";

const EXPECTED: Record<string, Partial<ExpectedResults>> = {
  "form-4797": {
    engineFields: {
      // Line 1a — Enter the gross proceeds from sales or exchanges reported to you for 2025 on For
      "form-4797.0.line.1a_gross_proceeds_1099b_1099s": 600000,
      // Line 2, row 1 — (d) Gross sales price
      "form-4797.0.line.2_row1_col_d": 200000,
      // Line 2, row 1 — (f) Cost or other basis, plus improvements and expense of sale
      "form-4797.0.line.2_row1_col_f": 92000,
      // Line 2, row 1 — (g) Gain or (loss). Subtract (f) from the sum of (d) and (e)
      "form-4797.0.line.2_row1_col_g": 108000,
      // Line 6 — Gain, if any, from line 32, from other than casualty or theft
      "form-4797.0.line.6_gain_from_line_32": 236000,
      // Line 7 — Combine lines 2 through 6. Enter the gain or (loss) here and on the appropriate l
      "form-4797.0.line.7_net_section_1231_gain_loss": 344000,
      // Line 20 — Gross sales price — Property A
      "form-4797.1.line.20_gross_sales_price_col_a": 400000,
      // Line 21 — Cost or other basis plus expense of sale — Property A
      "form-4797.1.line.21_cost_basis_plus_expense_col_a": 264000,
      // Line 22 — Depreciation (or depletion) allowed or allowable — Property A
      "form-4797.1.line.22_depreciation_allowed_col_a": 100000,
      // Line 23 — Adjusted basis. Subtract line 22 from line 21 — Property A
      "form-4797.1.line.23_adjusted_basis_col_a": 164000,
      // Line 24 — Total gain. Subtract line 23 from line 20 — Property A
      "form-4797.1.line.24_total_gain_col_a": 236000,
      // Line 30 — Total gains for all properties. Add property columns A through D, line 24
      "form-4797.1.line.30_total_gains_all_properties": 236000,
      // Line 32 — Subtract line 31 from line 30
      "form-4797.1.line.32_gain_less_recapture": 236000,
    },
  },
  "schedule-d": {
    engineFields: {
      // Line 11 — Gain from Form 4797, Part I; long-term gain from Forms 2439 and 6252; and long-t
      "schedule-d.0.line.11_long_term_gain_other_forms": 344000,
      // Line 15 — Net long-term capital gain or (loss). Combine lines 8a through 14 in column (h)
      "schedule-d.0.line.15_net_long_term_gain_loss": 344000,
      // Line 16 — Combine lines 7 and 15 and enter the result
      "schedule-d.1.line.16_combined_gain_loss": 344000,
      // Line 19 — If you are required to complete the Unrecaptured Section 1250 Gain Worksheet, en
      "schedule-d.1.line.19_unrecaptured_sec1250_gain": 100000,
    },
  },
  "form-8582": {
    engineFields: {
      // Line 1a — Rental real estate activities with active participation: activities with net inc
      "form-8582.0.line.1a_rental_net_income": 344000,
      // Line 1b — Rental real estate activities with active participation: activities with net los
      "form-8582.0.line.1b_rental_net_loss": 5000,
      // Line 1c — Rental real estate activities with active participation: prior years' unallowed 
      "form-8582.0.line.1c_rental_prior_unallowed": 20000,
      // Line 1d — Combine lines 1a, 1b, and 1c
      "form-8582.0.line.1d_rental_combined": 319000,
      // Line 3 — Combine lines 1d and 2d and subtract any prior year unallowed CRD
      "form-8582.0.line.3_combined": 319000,
      // Part IV Row 1 — (a) Current year net income (line 1a)
      "form-8582.0.part4.row_1_col_a_net_income": 344000,
      // Part IV Row 1 — (b) Current year net loss (line 1b)
      "form-8582.0.part4.row_1_col_b_net_loss": 5000,
      // Part IV Row 1 — (c) Prior years unallowed loss (line 1c)
      "form-8582.0.part4.row_1_col_c_unallowed_loss": 20000,
      // Part IV Row 1 — (d) Overall gain
      "form-8582.0.part4.row_1_col_d_gain": 319000,
      // Part IV Total — (a) Current year net income (line 1a)
      "form-8582.0.part4.total_col_a_net_income": 344000,
      // Part IV Total — (b) Current year net loss (line 1b)
      "form-8582.0.part4.total_col_b_net_loss": 5000,
      // Part IV Total — (c) Prior years unallowed loss (line 1c)
      "form-8582.0.part4.total_col_c_unallowed_loss": 20000,
    },
  },
  "schedule-e": {
    engineFields: {
      // Line 2 — Fair Rental Days (Property A)
      "schedule-e.0.line.2_fair_rental_days_a": 212,
      // Line 3 — Rents received (Property A)
      "schedule-e.0.line.3_rents_received_a": 12000,
      // Line 9 — Insurance (Property A)
      "schedule-e.0.line.9_insurance_a": 1100,
      // Line 12 — Mortgage interest paid to banks, etc. (Property A)
      "schedule-e.0.line.12_mortgage_interest_a": 5200,
      // Line 14 — Repairs (Property A)
      "schedule-e.0.line.14_repairs_a": 2400,
      // Line 16 — Taxes (Property A)
      "schedule-e.0.line.16_taxes_a": 3300,
      // Line 18 — Depreciation expense or depletion (Property A)
      "schedule-e.0.line.18_depreciation_or_depletion_a": 5000,
      // Line 20 — Total expenses. Add lines 5 through 19 (Property A)
      "schedule-e.0.line.20_total_expenses_a": 17000,
      // Line 21 — Subtract line 20 from line 3 (rents) and/or 4 (royalties) (Property A)
      "schedule-e.0.line.21_income_or_loss_a": -5000,
      // Line 22 — Deductible rental real estate loss after limitation, if any, on Form 8582 (Prope
      "schedule-e.0.line.22_deductible_loss_a": 25000,
      // Line 23a — Total of all amounts reported on line 3 for all rental properties
      "schedule-e.0.line.23a_total_rents": 12000,
      // Line 23c — Total of all amounts reported on line 12 for all properties
      "schedule-e.0.line.23c_total_mortgage_interest": 5200,
      // Line 23d — Total of all amounts reported on line 18 for all properties
      "schedule-e.0.line.23d_total_depreciation": 5000,
      // Line 23e — Total of all amounts reported on line 20 for all properties
      "schedule-e.0.line.23e_total_expenses": 17000,
      // Line 25 — Losses. Add royalty losses from line 21 and rental real estate losses from line 
      "schedule-e.0.line.25_losses": 25000,
      // Line 26 — Total rental real estate and royalty income or (loss). Combine lines 24 and 25
      "schedule-e.0.line.26_total_income_or_loss": -25000,
      // Line 41 — Total income or (loss). Combine lines 26, 32, 37, 39, and 40
      "schedule-e.1.line.41_total_income_or_loss": -25000,
    },
  },
  "schedule-1": {
    engineFields: {
      // Line 5 — Rental real estate, royalties, partnerships, S corporations, trusts, etc. Attach 
      "schedule-1.0.line.5": -25000,
      // Line 10 — Combine lines 1 through 7 and 9. This is your additional income
      "schedule-1.0.line.10": -25000,
    },
  },
  "form-8960": {
    engineFields: {
      // Line 4a — Rental real estate, royalties, partnerships, S corporations, trusts, trades or b
      "form-8960.0.line.4a": -25000,
      // Line 4c — Combine lines 4a and 4b
      "form-8960.0.line.4c": -25000,
      // Line 5a — Net gain or loss from disposition of property (see instructions)
      "form-8960.0.line.5a": 344000,
      // Line 5d — Combine lines 5a through 5c
      "form-8960.0.line.5d": 344000,
      // Line 8 — Total investment income. Combine lines 1, 2, 3, 4c, 5d, 6, and 7
      "form-8960.0.line.8": 319000,
      // Line 12 — Net investment income. Subtract Part II, line 11, from Part I, line 8. If zero o
      "form-8960.0.line.12": 319000,
      // Line 13 — Modified adjusted gross income (see instructions)
      "form-8960.0.line.13": 519000,
      // Line 14 — Threshold based on filing status (see instructions)
      "form-8960.0.line.14": 200000,
      // Line 15 — Subtract line 14 from line 13. If zero or less, enter -0-
      "form-8960.0.line.15": 319000,
      // Line 16 — Enter the smaller of line 12 or line 15
      "form-8960.0.line.16": 319000,
      // Line 17 — Net investment income tax for individuals. Multiply line 16 by 3.8% (0.038)
      "form-8960.0.line.17": 12122,
    },
  },
  "schedule-2": {
    engineFields: {
      // Line 12 — Net investment income tax. Attach Form 8960
      "schedule-2.0.line.12_net_investment_income_tax": 12122,
      // Line 21 — Add lines 4, 7 through 16, 18, and 19. Total other taxes. Enter here and on Form
      "schedule-2.1.line.21_total_other_taxes": 12122,
    },
  },
  "form-1040": {
    engineFields: {
      // Line 1a — Total amount from Form(s) W-2, box 1
      "form-1040.line.1a": 200000,
      // Line 1z — Add lines 1a through 1h
      "form-1040.line.1z": 200000,
      // Line 7a — Capital gain or (loss). Attach Schedule D if required
      "form-1040.line.7a": 344000,
      // Line 8 — Additional income from Schedule 1, line 10
      "form-1040.line.8": -25000,
      // Line 9 — Add lines 1z, 2b, 3b, 4b, 5b, 6b, 7a, and 8. This is your total income
      "form-1040.line.9": 519000,
      // Line 11a — Subtract line 10 from line 9. This is your adjusted gross income
      "form-1040.line.11a": 519000,
      // Line 11b — Amount from line 11a (adjusted gross income)
      "form-1040.line.11b": 519000,
      // Line 12e — Standard deduction or itemized deductions (from Schedule A)
      "form-1040.line.12e": 15750,
      // Line 14 — Add lines 12e, 13a, and 13b
      "form-1040.line.14": 15750,
      // Line 15 — Subtract line 14 from line 11b. Taxable income
      "form-1040.line.15": 503250,
      // Line 16 — Tax (see instructions)
      "form-1040.line.16": 92287,
      // Line 18 — Add lines 16 and 17
      "form-1040.line.18": 92287,
      // Line 22 — Subtract line 21 from line 18. If zero or less, enter -0-
      "form-1040.line.22": 92287,
      // Line 23 — Other taxes, including self-employment tax, from Schedule 2, line 21
      "form-1040.line.23": 12122,
      // Line 24 — Add lines 22 and 23. Total tax
      "form-1040.line.24": 104409,
      // Line 25a — Federal income tax withheld from Form(s) W-2
      "form-1040.line.25a": 95000,
      // Line 25d — Add lines 25a through 25c
      "form-1040.line.25d": 95000,
      // Line 33 — Add lines 25d, 26, and 32. Total payments
      "form-1040.line.33": 95000,
      // Line 37 — Amount you owe
      "form-1040.line.37": 9409,
    },
  },
  "form-3801": {
    engineFields: {
      // Part one. 2025 Passive Activity Loss. Rental Real Estate Activities with Active Participat
      "form-3801.0.line.1a_rental_real_estate_net_income": 344000,
      // Line 1 b. Activities with net loss from Part four, column (b).
      "form-3801.0.line.1b_rental_real_estate_net_loss": 5000,
      // Line 1 c. Prior year unallowed losses from Part four, column (c).
      "form-3801.0.line.1c_rental_real_estate_prior_unallowed_losses": 20000,
      // Line 1 d. Combine line 1 a, line 1 b, and line 1 c.
      "form-3801.0.line.1d_rental_real_estate_combined": 319000,
      // Line 3. Combine line 1 d and line 2 d. If the result is net income or zero, see the instru
      "form-3801.0.line.3_total_passive_income_or_loss": 319000,
      // Row 1. Column (d) Federal Amount. Enter your current year federal net income (loss) before
      "form-3801.1.passive_worksheet.row1_federal_amount_col_d": -5000,
      // Row 1. Column (f). California Amount. Combine column (d) and column (e).
      "form-3801.1.passive_worksheet.row1_california_amount_col_f": -5000,
      // Row 1. Column (c). California Amount.
      "form-3801.1.adjustment_worksheet.schedule_e_row1_california_amount_col_c": -25000,
      // Row 1. Column (d). Federal Amount.
      "form-3801.1.adjustment_worksheet.schedule_e_row1_federal_amount_col_d": -25000,
      // Row 8. Total. Column (c). California Amount. Line 2(c).
      "form-3801.1.adjustment_worksheet.2c_schedule_e_total_california_amount": -25000,
      // Row 8. Total. Column (d). Federal Amount. Line 2(d).**
      "form-3801.1.adjustment_worksheet.2d_schedule_e_total_federal_amount": -25000,
      // Line 2(e): the two amounts are the same, so Schedule CA has no adjustment.
      "form-3801.1.adjustment_worksheet.2e_schedule_e_california_adjustment": 0,
      // Row 1. Current year. Column (a). Net income (line 1 a).
      "form-3801.2.part4.row1_col_a_net_income": 344000,
      // Row 1. Current year. Column (b). Net loss (line 1 b).
      "form-3801.2.part4.row1_col_b_net_loss": 5000,
      // Row 1. Prior year. Column (c). Unallowed loss (line 1 c).
      "form-3801.2.part4.row1_col_c_prior_unallowed_loss": 20000,
      // Row 1. Overall gain or loss. Column (d). Gain.
      "form-3801.2.part4.row1_col_d_overall_gain": 319000,
      // Row 6. Total. Enter on Part one, line 1 a, line 1 b, and line 1 c. Current year. Column (a
      "form-3801.2.part4.total_col_a_net_income": 344000,
      // Row 6. Total. Enter on Part one, line 1a, line 1 b, and line 1 c. Current year. Column (b)
      "form-3801.2.part4.total_col_b_net_loss": 5000,
      // Row 6. Total. Enter on Part one, line 1 a, line 1 b, and line 1 c. Prior year. Column (c).
      "form-3801.2.part4.total_col_c_prior_unallowed_loss": 20000,
    },
  },
  "schedule-ca": {
    engineFields: {
      // Part One. Income Adjustment Schedule. Section A. Income from federal Form 1040 or 1040-SR.
      "schedule-ca.0.line.1a_federal": 200000,
      // Line 1z. Add line 1a through line 1i. Column A. Federal Amounts.
      "schedule-ca.0.line.1z_federal": 200000,
      // Line 7a. Capital gain or (loss). See instructions. Column A. Federal Amounts.
      "schedule-ca.0.line.7a_federal": 344000,
      // Line 5. Rental real estate, royalties, partnerships, S corporations, trusts, etcetera. Col
      "schedule-ca.0.line.b5_federal": -25000,
      // Line 10. Total. Add Section A, line 1z through line 7a, and Section B, line 1 through line
      "schedule-ca.2.line.b10_federal": 519000,
      // Line 27. Total. Subtract line 26 from line 10 in columns A, B, and C. See instructions. Co
      "schedule-ca.3.line.c27_federal": 519000,
      // Line 30. Enter the larger of the amount on line 29 or your standard deduction shown below:
      "schedule-ca.5.page2.total_itemized_30_standard_or_itemized": 5706,
    },
  },
  "form-540": {
    engineFields: {
      // Exemptions. For line 7, line 8, line 9, and line 10: Multiply the number you enter in the 
      "form-540.line.7_personal_exemption_count": 1,
      // Multiply the number you put in the line 7 box by $153. Enter this number into this field. 
      "form-540.line.7_personal_exemption_amount": 153,
      // Line 11. Exemption amount: Add line 7 through line 10. Transfer this amount to line 32. Wh
      "form-540.line.11_total_exemption_amount": 153,
      // Taxable Income. Line 12. State wages from your federal Form or Forms W-2, box 16 .
      "form-540.line.12_state_wages": 200000,
      // Line 13. Enter federal adjusted gross income (A G I) from federal Form 1040 or 1040-SR, li
      "form-540.line.13_federal_agi": 519000,
      // Line 15. Subtract line 14 from line 13. If less than zero, enter the result in parentheses
      "form-540.line.15_ca_agi_before_additions": 519000,
      // Line 17. California adjusted gross income. Combine line 15 and line 16.
      "form-540.line.17_ca_agi": 519000,
      // Line 18. Enter the larger of your California itemized deductions from Schedule CA (540), P
      "form-540.line.18_deductions": 5706,
      // Line 19. Subtract line 18 from line 17. This is your taxable income. If less than zero, en
      "form-540.line.19_taxable_income": 513294,
      // Line 31. Tax amount.
      "form-540.line.31_tax_amount": 46268,
      // Line 32: California AGI over the limit takes all of the exemption credit.
      "form-540.line.32_exemption_credits": 0,
      // Line 33. Subtract line 32 from line 31. If less than zero, enter 0.
      "form-540.line.33_tax_after_exemption_credits": 46268,
      // Line 35. Add line 33 and line 34.
      "form-540.line.35_total_tax_after_credits": 46268,
      // Line 48. Subtract line 47 from line 35. If less than zero, enter 0.
      "form-540.line.48_tax_after_credits": 46268,
      // Line 64. Add line 48, line 61, line 62, and line 63. This is your total tax.
      "form-540.line.64_total_tax": 46268,
      // Payments. Line 71. California income tax withheld. See instructions.
      "form-540.line.71_ca_income_tax_withheld": 26000,
      // Line 73. Withholding (Form 592-B and/or Form 593). See instructions
      "form-540.line.73_withholding_592b_593": 19980,
      // Line 78. Add line 71 through line 77. These are your total payments. See instructions.
      "form-540.line.78_total_payments": 45980,
      // Overpaid Tax or Tax Due. Line 93 Payments balance. If line 78 is more than line 91, subtra
      "form-540.line.93_payments_balance": 45980,
      // Line 95. Payments after Individual Shared Responsibility penalty. If line 93 is more than 
      "form-540.line.95_payments_after_isr_penalty": 45980,
      // Line 100. Tax due. If line 95 is less than line 64, subtract line 95 from line 64.
      "form-540.line.100_tax_due": 288,
      // Amount You Owe. Line 111. Amount You Owe. If you do not have an amount on line 99, add lin
      "form-540.line.111_amount_you_owe": 288,
      // Line 114. Total amount due. See instructions. Enclose, but do not staple, any payment.
      "form-540.line.114_total_amount_due": 288,
    },
  },
};

export function theodrinExpected(formId: string): ExpectedResults {
  const expected = EXPECTED[formId] ?? {};
  return {
    engineFields: expected.engineFields ?? {},
    renderedText: expected.renderedText ?? {},
    renderedBlank: expected.renderedBlank ?? [],
    renderedChecked: expected.renderedChecked ?? [],
  };
}
