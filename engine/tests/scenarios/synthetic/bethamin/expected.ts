/*
 * bethamin — expected values, drafted from the engine's output on 2026-12-24
 * (scripts/draftExpected.ts).
 *
 * UNVERIFIED: no CPA return or filed-return check stands behind these
 * values. The main lines of Forms 7203, 8582, 8959, 8960, 8995 and 1040,
 * Schedule E, FTB 3801, Schedule CA and Form 540 are also worked by hand in the
 * README; the other lines copy a document or one of those lines.
 *
 * Edit by hand. Change a value only after you verify it against the form
 * instructions or a filed return (scripts/compareFiled).
 */

import type { ExpectedResults } from "../../../types.js";

const EXPECTED: Record<string, Partial<ExpectedResults>> = {
  "form-7203": {
    engineFields: {
      // Line 1 — Stock basis at the beginning of the corporation's tax year
      "form-7203.0.line.1_stock_basis_beginning": 60000,
      // Line 3a — Ordinary business income (enter losses in Part III)
      "form-7203.0.line.3a_ordinary_business_income": 20000,
      // Line 4 — Add lines 3a through 3m
      "form-7203.0.line.4_total_basis_increases": 20000,
      // Line 5 — Stock basis before distributions. Add lines 1, 2, and 4
      "form-7203.0.line.5_stock_basis_before_distributions": 80000,
      // Line 6 — Distributions (excluding dividend distributions)
      "form-7203.0.line.6_distributions": 5000,
      // Line 7 — Stock basis after distributions. Subtract line 6 from line 5
      "form-7203.0.line.7_stock_basis_after_distributions": 75000,
      // Line 10 — Stock basis before loss and deduction items. Subtract line 9 from line 7
      "form-7203.0.line.10_stock_basis_before_loss_items": 75000,
      // Line 15 — Stock basis at the end of the corporation's tax year. Subtract line 14 from line
      "form-7203.0.line.15_stock_basis_end": 75000,
    },
  },
  "form-8582": {
    engineFields: {
      // Line 1b — Rental real estate activities with active participation: activities with net los
      "form-8582.0.line.1b_rental_net_loss": 30000,
      // Line 1c — Rental real estate activities with active participation: prior years' unallowed 
      "form-8582.0.line.1c_rental_prior_unallowed": 4000,
      // Line 1d — Combine lines 1a, 1b, and 1c
      "form-8582.0.line.1d_rental_combined": -34000,
      // Line 2a — All other passive activities: activities with net income (enter the amount from 
      "form-8582.0.line.2a_other_net_income": 20000,
      // Line 2d — Combine lines 2a, 2b, and 2c
      "form-8582.0.line.2d_other_combined": 20000,
      // Line 3 — Combine lines 1d and 2d and subtract any prior year unallowed CRD
      "form-8582.0.line.3_combined": -14000,
      // Line 4 — Enter the smaller of the loss on line 1d or the loss on line 3
      "form-8582.0.line.4_smaller_loss_1d_or_3": 14000,
      // Line 5 — Enter $150,000. If married filing separately, see instructions
      "form-8582.0.line.5_allowance_threshold": 150000,
      // Line 6 — Enter modified adjusted gross income, but not less than zero
      "form-8582.0.line.6_modified_agi": 335300,
      // Line 10 — Add the income, if any, on lines 1a and 2a and enter the total
      "form-8582.0.line.10_income_lines_1a_2a": 20000,
      // Line 11 — Total losses allowed from all passive activities for 2025. Add lines 9 and 10
      "form-8582.0.line.11_total_losses_allowed": 20000,
      // Part IV Row 1 — (b) Current year net loss (line 1b)
      "form-8582.0.part4.row_1_col_b_net_loss": 30000,
      // Part IV Row 1 — (c) Prior years unallowed loss (line 1c)
      "form-8582.0.part4.row_1_col_c_unallowed_loss": 4000,
      // Part IV Row 1 — (e) Overall loss
      "form-8582.0.part4.row_1_col_e_loss": 34000,
      // Part IV Total — (b) Current year net loss (line 1b)
      "form-8582.0.part4.total_col_b_net_loss": 30000,
      // Part IV Total — (c) Prior years unallowed loss (line 1c)
      "form-8582.0.part4.total_col_c_unallowed_loss": 4000,
      // Part V, row 1 — (a) Current year net income (line 2a)
      "form-8582.1.part5.row_1_col_a_net_income": 20000,
      // Part V, row 1 — (d) Overall gain
      "form-8582.1.part5.row_1_col_d_gain": 20000,
      // Part V total — (a) Current year net income (line 2a)
      "form-8582.1.part5.total_col_a_net_income": 20000,
      // Part VII, row 1 — (a) Loss
      "form-8582.1.part7.row_1_col_a_loss": 34000,
      // Part VII, row 1 — (c) Unallowed loss
      "form-8582.1.part7.row_1_col_c_unallowed_loss": 14000,
      // Part VII total — (a) Loss
      "form-8582.1.part7.total_col_a_loss": 34000,
      // Part VII total — (c) Unallowed loss
      "form-8582.1.part7.total_col_c_unallowed_loss": 14000,
      // Part VIII, row 1 — (a) Loss
      "form-8582.1.part8.row_1_col_a_loss": 34000,
      // Part VIII, row 1 — (b) Unallowed loss
      "form-8582.1.part8.row_1_col_b_unallowed_loss": 14000,
      // Part VIII, row 1 — (c) Allowed loss
      "form-8582.1.part8.row_1_col_c_allowed_loss": 20000,
      // Part VIII total — (a) Loss
      "form-8582.1.part8.total_col_a_loss": 34000,
      // Part VIII total — (b) Unallowed loss
      "form-8582.1.part8.total_col_b_unallowed_loss": 14000,
      // Part VIII total — (c) Allowed loss
      "form-8582.1.part8.total_col_c_allowed_loss": 20000,
    },
  },
  "schedule-e": {
    engineFields: {
      // Line 28 row A — (g) Passive loss allowed (attach Form 8582 if required)
      "schedule-e.1.line.28_row_a_col_g_passive_loss_allowed": 20000,
      // Line 28 row B — (h) Passive income from Schedule K-1
      "schedule-e.1.line.28_row_b_col_h_passive_income": 20000,
      // Line 28 row C — (h) Passive income from Schedule K-1
      "schedule-e.1.line.28_row_c_col_h_passive_income": 3500,
      // Line 28 row C — (k) Nonpassive income from Schedule K-1
      "schedule-e.1.line.28_row_c_col_k_nonpassive_income": 4500,
      // Line 28 row D — (g) Passive loss allowed (attach Form 8582 if required)
      "schedule-e.1.line.28_row_d_col_g_passive_loss_allowed": 3500,
      // Line 29a — Totals, column (h) passive income
      "schedule-e.1.line.29a_totals_col_h": 23500,
      // Line 29a — Totals, column (k) nonpassive income
      "schedule-e.1.line.29a_totals_col_k": 4500,
      // Line 29b — Totals, column (g) passive loss allowed
      "schedule-e.1.line.29b_totals_col_g": 23500,
      // Line 30 — Add columns (h) and (k) of line 29a
      "schedule-e.1.line.30_add_income_columns": 28000,
      // Line 31 — Add columns (g), (i), and (j) of line 29b
      "schedule-e.1.line.31_add_loss_columns": 23500,
      // Line 32 — Total partnership and S corporation income or (loss). Combine lines 30 and 31
      "schedule-e.1.line.32_total_partnership_s_corp_income": 4500,
      // Line 41 — Total income or (loss). Combine lines 26, 32, 37, 39, and 40
      "schedule-e.1.line.41_total_income_or_loss": 4500,
    },
  },
  "schedule-1": {
    engineFields: {
      // Line 5 — Rental real estate, royalties, partnerships, S corporations, trusts, etc. Attach 
      "schedule-1.0.line.5": 4500,
      // Line 10 — Combine lines 1 through 7 and 9. This is your additional income
      "schedule-1.0.line.10": 4500,
    },
  },
  "form-8995": {
    engineFields: {
      // Line 1i — (c) Qualified business income or (loss)
      "form-8995.0.line.1i_c": 20000,
      // Line 2 — Total qualified business income or (loss). Combine lines 1i through 1v, column (c
      "form-8995.0.line.2": 20000,
      // Line 4 — Total qualified business income. Combine lines 2 and 3. If zero or less, enter -0
      "form-8995.0.line.4": 20000,
      // Line 5 — Qualified business income component. Multiply line 4 by 20% (0.20)
      "form-8995.0.line.5": 4000,
      // Line 10 — Qualified business income deduction before the income limitation. Add lines 5 an
      "form-8995.0.line.10": 4000,
      // Line 11 — Taxable income before qualified business income deduction
      "form-8995.0.line.11": 303800,
      // Line 13 — Subtract line 12 from line 11. If zero or less, enter -0-
      "form-8995.0.line.13": 303800,
      // Line 14 — Income limitation. Multiply line 13 by 20% (0.20)
      "form-8995.0.line.14": 60760,
      // Line 15 — Qualified business income deduction. Enter the smaller of line 10 or line 14
      "form-8995.0.line.15": 4000,
    },
  },
  "form-8959": {
    engineFields: {
      // Line 1 — Medicare wages and tips from Form W-2, box 5
      "form-8959.0.line.1_medicare_wages_tips": 330000,
      // Line 4 — Add lines 1 through 3
      "form-8959.0.line.4_total_medicare_wages": 330000,
      // Line 5 — Enter the following amount for your filing status
      "form-8959.0.line.5_filing_status_threshold_wages": 250000,
      // Line 6 — Subtract line 5 from line 4. If zero or less, enter -0-
      "form-8959.0.line.6_excess_medicare_wages": 80000,
      // Line 7 — Additional Medicare Tax on Medicare wages. Multiply line 6 by 0.9% (0.009)
      "form-8959.0.line.7_additional_medicare_tax_wages": 720,
      // Line 18 — Total Additional Medicare Tax. Add lines 7, 13, and 17
      "form-8959.0.line.18_total_additional_medicare_tax": 720,
      // Line 19 — Medicare tax withheld from Form W-2, box 6
      "form-8959.0.line.19_medicare_tax_withheld": 4875,
      // Line 20 — Enter the amount from line 1
      "form-8959.0.line.20_medicare_wages_from_line1": 330000,
      // Line 21 — Multiply line 20 by 1.45% (0.0145). Regular Medicare tax withholding on Medicare
      "form-8959.0.line.21_regular_medicare_tax_on_wages": 4785,
      // Line 22 — Subtract line 21 from line 19. If zero or less, enter -0-. Additional Medicare T
      "form-8959.0.line.22_additional_medicare_tax_withholding_wages": 90,
      // Line 24 — Total Additional Medicare Tax withholding. Add lines 22 and 23
      "form-8959.0.line.24_total_additional_medicare_tax_withholding": 90,
    },
  },
  "form-8960": {
    engineFields: {
      // Line 1 — Taxable interest (see instructions)
      "form-8960.0.line.1": 800,
      // Line 4a — Rental real estate, royalties, partnerships, S corporations, trusts, trades or b
      "form-8960.0.line.4a": 4500,
      // Line 4c — Combine lines 4a and 4b
      "form-8960.0.line.4c": 4500,
      // Line 8 — Total investment income. Combine lines 1, 2, 3, 4c, 5d, 6, and 7
      "form-8960.0.line.8": 5300,
      // Line 12 — Net investment income. Subtract Part II, line 11, from Part I, line 8. If zero o
      "form-8960.0.line.12": 5300,
      // Line 13 — Modified adjusted gross income (see instructions)
      "form-8960.0.line.13": 335300,
      // Line 14 — Threshold based on filing status (see instructions)
      "form-8960.0.line.14": 250000,
      // Line 15 — Subtract line 14 from line 13. If zero or less, enter -0-
      "form-8960.0.line.15": 85300,
      // Line 16 — Enter the smaller of line 12 or line 15
      "form-8960.0.line.16": 5300,
      // Line 17 — Net investment income tax for individuals. Multiply line 16 by 3.8% (0.038)
      "form-8960.0.line.17": 201,
    },
  },
  "schedule-2": {
    engineFields: {
      // Line 11 — Additional Medicare Tax. Attach Form 8959
      "schedule-2.0.line.11_additional_medicare_tax": 720,
      // Line 12 — Net investment income tax. Attach Form 8960
      "schedule-2.0.line.12_net_investment_income_tax": 201,
      // Line 21 — Add lines 4, 7 through 16, 18, and 19. Total other taxes. Enter here and on Form
      "schedule-2.1.line.21_total_other_taxes": 921,
    },
  },
  "form-1040": {
    engineFields: {
      // Line 1a — Total amount from Form(s) W-2, box 1
      "form-1040.line.1a": 330000,
      // Line 1z — Add lines 1a through 1h
      "form-1040.line.1z": 330000,
      // Line 2a — Tax-exempt interest
      "form-1040.line.2a": 12000,
      // Line 2b — Taxable interest
      "form-1040.line.2b": 800,
      // Line 8 — Additional income from Schedule 1, line 10
      "form-1040.line.8": 4500,
      // Line 9 — Add lines 1z, 2b, 3b, 4b, 5b, 6b, 7a, and 8. This is your total income
      "form-1040.line.9": 335300,
      // Line 11a — Subtract line 10 from line 9. This is your adjusted gross income
      "form-1040.line.11a": 335300,
      // Line 11b — Amount from line 11a (adjusted gross income)
      "form-1040.line.11b": 335300,
      // Line 12e — Standard deduction or itemized deductions (from Schedule A)
      "form-1040.line.12e": 31500,
      // Line 13a — Qualified business income deduction from Form 8995 or Form 8995-A
      "form-1040.line.13a": 4000,
      // Line 14 — Add lines 12e, 13a, and 13b
      "form-1040.line.14": 35500,
      // Line 15 — Subtract line 14 from line 11b. Taxable income
      "form-1040.line.15": 299800,
      // Line 16 — Tax (see instructions)
      "form-1040.line.16": 57646,
      // Line 18 — Add lines 16 and 17
      "form-1040.line.18": 57646,
      // Line 22 — Subtract line 21 from line 18. If zero or less, enter -0-
      "form-1040.line.22": 57646,
      // Line 23 — Other taxes, including self-employment tax, from Schedule 2, line 21
      "form-1040.line.23": 921,
      // Line 24 — Add lines 22 and 23. Total tax
      "form-1040.line.24": 58567,
      // Line 25a — Federal income tax withheld from Form(s) W-2
      "form-1040.line.25a": 60000,
      // Line 25c — Federal income tax withheld from other forms (see instructions)
      "form-1040.line.25c": 90,
      // Line 25d — Add lines 25a through 25c
      "form-1040.line.25d": 60090,
      // Line 33 — Add lines 25d, 26, and 32. Total payments
      "form-1040.line.33": 60090,
      // Line 34 — If line 33 is more than line 24, the amount you overpaid
      "form-1040.line.34": 1523,
      // Line 35a — Amount of line 34 you want refunded to you
      "form-1040.line.35a": 1523,
    },
  },
  "form-3801": {
    engineFields: {
      // Line 1 b. Activities with net loss from Part four, column (b).
      "form-3801.0.line.1b_rental_real_estate_net_loss": 24000,
      // Line 1 c. Prior year unallowed losses from Part four, column (c).
      "form-3801.0.line.1c_rental_real_estate_prior_unallowed_losses": 2500,
      // Line 1 d. Combine line 1 a, line 1 b, and line 1 c.
      "form-3801.0.line.1d_rental_real_estate_combined": -26500,
      // All Other Passive Activities. Line 2 a. Activities with net income from Part five, column 
      "form-3801.0.line.2a_other_passive_net_income": 19000,
      // Line 2 d. Combine line 2 a, line 2 b, and line 2 c.
      "form-3801.0.line.2d_other_passive_combined": 19000,
      // Line 3. Combine line 1 d and line 2 d. If the result is net income or zero, see the instru
      "form-3801.0.line.3_total_passive_income_or_loss": -7500,
      // Part two. Special Allowance for Rental Real Estate Activities with Active Participation. L
      "form-3801.0.line.4_smaller_of_1d_or_3_loss": 7500,
      // Line 5. Enter $150,000. If married/Registered Domestic Partner filing a separate tax retur
      "form-3801.0.line.5_special_allowance_income_limit": 150000,
      // Line 6. Enter federal modified adjusted gross income, but not less than zero. See instruct
      "form-3801.0.line.6_federal_modified_agi": 335300,
      // Part three. Total Losses Allowed. Line 10. Add the income, if any, from line 1 a and line 
      "form-3801.0.line.10_passive_income_total": 19000,
      // Line 11. Total losses allowed from all passive activities for 2025. Add line 9 and line 10
      "form-3801.0.line.11_total_losses_allowed": 19000,
      // Row 1. Column (c). California Amount.
      "form-3801.1.adjustment_worksheet.schedule_e_row1_california_amount_col_c": -19000,
      // Row 1. Column (d). Federal Amount.
      "form-3801.1.adjustment_worksheet.schedule_e_row1_federal_amount_col_d": -20000,
      // Row 2. Column (c). California Amount.
      "form-3801.1.adjustment_worksheet.schedule_e_row2_california_amount_col_c": 19000,
      // Row 2. Column (d). Federal Amount.
      "form-3801.1.adjustment_worksheet.schedule_e_row2_federal_amount_col_d": 20000,
      // Row 3. Column (c). California Amount.
      "form-3801.1.adjustment_worksheet.schedule_e_row3_california_amount_col_c": 2000,
      // Row 3. Column (d). Federal Amount.
      "form-3801.1.adjustment_worksheet.schedule_e_row3_federal_amount_col_d": 4500,
      // Row 8. Total. Column (c). California Amount. Line 2(c).
      "form-3801.1.adjustment_worksheet.2c_schedule_e_total_california_amount": 2000,
      // Row 8. Total. Column (d). Federal Amount. Line 2(d).**
      "form-3801.1.adjustment_worksheet.2d_schedule_e_total_federal_amount": 4500,
      // Row 8. Total. Column (e). California Adjustment. Line 2 (e). If the amount is positive, tr
      "form-3801.1.adjustment_worksheet.2e_schedule_e_california_adjustment": -2500,
      // Row 1. Current year. Column (b). Net loss (line 1 b).
      "form-3801.2.part4.row1_col_b_net_loss": 24000,
      // Row 1. Prior year. Column (c). Unallowed loss (line 1 c).
      "form-3801.2.part4.row1_col_c_prior_unallowed_loss": 2500,
      // Row 1. Overall gain or loss. Column (e). Loss.
      "form-3801.2.part4.row1_col_e_overall_loss": 26500,
      // Row 6. Total. Enter on Part one, line 1a, line 1 b, and line 1 c. Current year. Column (b)
      "form-3801.2.part4.total_col_b_net_loss": 24000,
      // Row 6. Total. Enter on Part one, line 1 a, line 1 b, and line 1 c. Prior year. Column (c).
      "form-3801.2.part4.total_col_c_prior_unallowed_loss": 2500,
      // Row 1. Current year. Column (a). Net income (line 2 a).
      "form-3801.2.part5.row1_col_a_net_income": 19000,
      // Row 1. Overall gain or loss. Column (d). Gain.
      "form-3801.2.part5.row1_col_d_overall_gain": 19000,
      // Row 6. Total. Enter on Part one, line 2 a, line 2 b, and line 2 c. Current year. Column (a
      "form-3801.2.part5.total_col_a_net_income": 19000,
      // Row 1. Column (a). Loss.
      "form-3801.2.part7.row1_col_a_loss": 26500,
      // Row 1. Column (c). Unallowed loss.
      "form-3801.2.part7.row1_col_c_unallowed_loss": 7500,
      // Row 7. Total. Column (a). Loss.
      "form-3801.2.part7.total_col_a_loss": 26500,
      // Row 7. Total. Column (c). Unallowed loss.
      "form-3801.2.part7.total_col_c_unallowed_loss": 7500,
      // Row 1. Column (a). Loss.
      "form-3801.2.part8.row1_col_a_loss": 26500,
      // Row 1. Column (b). Unallowed loss.
      "form-3801.2.part8.row1_col_b_unallowed_loss": 7500,
      // Row 1. Column (c). Allowed loss.
      "form-3801.2.part8.row1_col_c_allowed_loss": 19000,
      // Row 6. Total. Column (a). Loss.
      "form-3801.2.part8.total_col_a_loss": 26500,
      // Row 6. Total. Column (b). Unallowed loss.
      "form-3801.2.part8.total_col_b_unallowed_loss": 7500,
      // Row 6. Total. Column (c). Allowed loss.
      "form-3801.2.part8.total_col_c_allowed_loss": 19000,
    },
  },
  "schedule-ca": {
    engineFields: {
      // Part One. Income Adjustment Schedule. Section A. Income from federal Form 1040 or 1040-SR.
      "schedule-ca.0.line.1a_federal": 330000,
      // Line 1z. Add line 1a through line 1i. Column A. Federal Amounts.
      "schedule-ca.0.line.1z_federal": 330000,
      // Line 2. Taxable interest. Line 2 a.
      "schedule-ca.0.line.2a_federal": 12000,
      // Line 2. Taxable interest. Line 2b. Column A. Federal Amounts.
      "schedule-ca.0.line.2b_federal": 800,
      // Line 2b. Column B. Subtractions.
      "schedule-ca.0.line.2b_subtractions": 300,
      // Line 2b. Column C. Additions.
      "schedule-ca.0.line.2b_additions": 7000,
      // Line 5. Rental real estate, royalties, partnerships, S corporations, trusts, etcetera. Col
      "schedule-ca.0.line.b5_federal": 4500,
      // Line 5. Column B. Subtractions.
      "schedule-ca.0.line.b5_subtractions": 2500,
      // Line 10. Total. Add Section A, line 1z through line 7a, and Section B, line 1 through line
      "schedule-ca.2.line.b10_federal": 335300,
      // Line 10. Column B. Subtractions.
      "schedule-ca.2.line.b10_subtractions": 2800,
      // Line 10. Column C. Additions.
      "schedule-ca.2.line.b10_additions": 7000,
      // Line 27. Total. Subtract line 26 from line 10 in columns A, B, and C. See instructions. Co
      "schedule-ca.3.line.c27_federal": 335300,
      // Line 27. Column B. Subtractions.
      "schedule-ca.3.line.c27_subtractions": 2800,
      // Line 27. Column C. Additions.
      "schedule-ca.3.line.c27_additions": 7000,
      // Line 30. Enter the larger of the amount on line 29 or your standard deduction shown below:
      "schedule-ca.5.page2.total_itemized_30_standard_or_itemized": 11412,
    },
  },
  "form-540": {
    engineFields: {
      // Exemptions. For line 7, line 8, line 9, and line 10: Multiply the number you enter in the 
      "form-540.line.7_personal_exemption_count": 2,
      // Multiply the number you put in the line 7 box by $153. Enter this number into this field. 
      "form-540.line.7_personal_exemption_amount": 306,
      // Line 11. Exemption amount: Add line 7 through line 10. Transfer this amount to line 32. Wh
      "form-540.line.11_total_exemption_amount": 306,
      // Taxable Income. Line 12. State wages from your federal Form or Forms W-2, box 16 .
      "form-540.line.12_state_wages": 330000,
      // Line 13. Enter federal adjusted gross income (A G I) from federal Form 1040 or 1040-SR, li
      "form-540.line.13_federal_agi": 335300,
      // Line 14. California adjustments – subtractions. Enter the amount from Schedule CA (540), P
      "form-540.line.14_ca_adjustments_subtractions": 2800,
      // Line 15. Subtract line 14 from line 13. If less than zero, enter the result in parentheses
      "form-540.line.15_ca_agi_before_additions": 332500,
      // Line 16. California adjustments – additions. Enter the amount from Schedule CA (540), Part
      "form-540.line.16_ca_adjustments_additions": 7000,
      // Line 17. California adjusted gross income. Combine line 15 and line 16.
      "form-540.line.17_ca_agi": 339500,
      // Line 18. Enter the larger of your California itemized deductions from Schedule CA (540), P
      "form-540.line.18_deductions": 11412,
      // Line 19. Subtract line 18 from line 17. This is your taxable income. If less than zero, en
      "form-540.line.19_taxable_income": 328088,
      // Line 31. Tax amount.
      "form-540.line.31_tax_amount": 23389,
      // Line 32. Exemption credits. Enter the amount from line 11. If your federal adjusted gross 
      "form-540.line.32_exemption_credits": 306,
      // Line 33. Subtract line 32 from line 31. If less than zero, enter 0.
      "form-540.line.33_tax_after_exemption_credits": 23083,
      // Line 35. Add line 33 and line 34.
      "form-540.line.35_total_tax_after_credits": 23083,
      // Line 48. Subtract line 47 from line 35. If less than zero, enter 0.
      "form-540.line.48_tax_after_credits": 23083,
      // Line 64. Add line 48, line 61, line 62, and line 63. This is your total tax.
      "form-540.line.64_total_tax": 23083,
      // Payments. Line 71. California income tax withheld. See instructions.
      "form-540.line.71_ca_income_tax_withheld": 21000,
      // Line 78. Add line 71 through line 77. These are your total payments. See instructions.
      "form-540.line.78_total_payments": 21000,
      // Overpaid Tax or Tax Due. Line 93 Payments balance. If line 78 is more than line 91, subtra
      "form-540.line.93_payments_balance": 21000,
      // Line 95. Payments after Individual Shared Responsibility penalty. If line 93 is more than 
      "form-540.line.95_payments_after_isr_penalty": 21000,
      // Line 100. Tax due. If line 95 is less than line 64, subtract line 95 from line 64.
      "form-540.line.100_tax_due": 2083,
      // Amount You Owe. Line 111. Amount You Owe. If you do not have an amount on line 99, add lin
      "form-540.line.111_amount_you_owe": 2083,
      // Line 114. Total amount due. See instructions. Enclose, but do not staple, any payment.
      "form-540.line.114_total_amount_due": 2083,
    },
  },
};

export function bethaminExpected(formId: string): ExpectedResults {
  const expected = EXPECTED[formId] ?? {};
  return {
    engineFields: expected.engineFields ?? {},
    renderedText: expected.renderedText ?? {},
    renderedBlank: expected.renderedBlank ?? [],
    renderedChecked: expected.renderedChecked ?? [],
  };
}
