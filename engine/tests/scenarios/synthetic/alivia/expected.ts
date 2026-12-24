/*
 * alivia — LOCKED expected values, drafted from the engine's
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
  "form-8949": {
    engineFields: {
      // Row 1 — (d) Proceeds (sales price)
      "form-8949.1.part2.row1_proceeds": 1610000,
      // Row 1 — (e) Cost or other basis
      "form-8949.1.part2.row1_cost_basis": 896600,
      // Row 1 — (g) Amount of adjustment
      "form-8949.1.part2.row1_adjustment_amount": -590400,
      // Row 1 — (h) Gain or (loss)
      "form-8949.1.part2.row1_gain_loss": 123000,
      // Row 2 — (d) Proceeds (sales price)
      "form-8949.1.part2.row2_proceeds": 240000,
      // Row 2 — (e) Cost or other basis
      "form-8949.1.part2.row2_cost_basis": 205000,
      // Row 2 — (g) Amount of adjustment
      "form-8949.1.part2.row2_adjustment_amount": -15600,
      // Row 2 — (h) Gain or (loss)
      "form-8949.1.part2.row2_gain_loss": 19400,
      // Row 3 — (d) Proceeds (sales price)
      "form-8949.1.part2.row3_proceeds": 240000,
      // Row 3 — (g) Amount of adjustment
      "form-8949.1.part2.row3_adjustment_amount": -240000,
      // Row 3 — (h) Gain or (loss): the brother's half counts for nothing
      "form-8949.1.part2.row3_gain_loss": 0,
      // Line 2 Totals — (d) Proceeds (sales price)
      "form-8949.1.part2.totals_proceeds": 2090000,
      // Line 2 Totals — (e) Cost or other basis
      "form-8949.1.part2.totals_cost_basis": 1101600,
      // Line 2 Totals — (g) Amount of adjustment
      "form-8949.1.part2.totals_adjustment_amount": -846000,
      // Line 2 Totals — (h) Gain or (loss)
      "form-8949.1.part2.totals_gain_loss": 142400,
    },
    renderedText: {
      // Row 1 — (f): E (selling expenses not on the form) and H (exclusion)
      "form-8949.1.part2.row1_adjustment_code": "EH",
      // Row 2 — (f)
      "form-8949.1.part2.row2_adjustment_code": "E",
      // Row 3 — (f): an amount on the form that belongs to someone else
      "form-8949.1.part2.row3_adjustment_code": "N",
    },
    renderedChecked: ["form-8949.1.part2.box_f_long_term_not_on_1099b"],
  },
  "schedule-d": {
    engineFields: {
      // Line 10 — Proceeds (sales price) — Totals for all transactions reported on Form(s) 8949 wi
      "schedule-d.0.line.10_proceeds": 2090000,
      // Line 10 — Cost (or other basis) — Totals for all transactions reported on Form(s) 8949 wit
      "schedule-d.0.line.10_cost": 1101600,
      // Line 10 — Adjustments to gain or loss from Form(s) 8949, Part II, line 2, column (g) — Tot
      "schedule-d.0.line.10_adjustments": -846000,
      // Line 10 — Gain or (loss) — Totals for all transactions reported on Form(s) 8949 with Box F
      "schedule-d.0.line.10_gain_loss": 142400,
      // Line 15 — Net long-term capital gain or (loss). Combine lines 8a through 14 in column (h)
      "schedule-d.0.line.15_net_long_term_gain_loss": 142400,
      // Line 16 — Combine lines 7 and 15 and enter the result
      "schedule-d.1.line.16_combined_gain_loss": 142400,
      // Line 19 — If you are required to complete the Unrecaptured Section 1250 Gain Worksheet, en
      "schedule-d.1.line.19_unrecaptured_sec1250_gain": 18400,
    },
  },
  "schedule-a": {
    engineFields: {
      // Line 2 — Enter amount from Form 1040 or 1040-SR, line 11b
      "schedule-a.0.line.2_agi_from_1040": 502400,
      // Line 3 — Multiply line 2 by 7.5% (0.075)
      "schedule-a.0.line.3_agi_multiplied": 37680,
      // Line 5a — State and local income taxes or general sales taxes
      "schedule-a.0.line.5a_state_local_income_or_sales_tax": 37992,
      // Line 5b — State and local real estate taxes (see instructions)
      "schedule-a.0.line.5b_real_estate_taxes": 11850,
      // Line 5d — Add lines 5a through 5c
      "schedule-a.0.line.5d_total_state_local_taxes": 49842,
      // Line 5e — Enter the smaller of line 5d or $40,000 ($20,000 if married filing separately)
      "schedule-a.0.line.5e_salt_cap": 39280,
      // Line 7 — Add lines 5e and 6
      "schedule-a.0.line.7_total_taxes": 39280,
      // Line 8a — Home mortgage interest and points reported to you on Form 1098
      "schedule-a.0.line.8a_mortgage_interest_form1098": 21000,
      // Line 8e — Add lines 8a through 8c
      "schedule-a.0.line.8e_total_mortgage_interest_points": 21000,
      // Line 10 — Add lines 8e and 9
      "schedule-a.0.line.10_total_interest": 21000,
      // Line 17 — Total Itemized Deductions. Add the amounts in the far right column for lines 4 t
      "schedule-a.0.line.17_total_itemized_deductions": 60280,
    },
  },
  "form-8959": {
    engineFields: {
      // Line 1 — Medicare wages and tips from Form W-2, box 5
      "form-8959.0.line.1_medicare_wages_tips": 360000,
      // Line 4 — Add lines 1 through 3
      "form-8959.0.line.4_total_medicare_wages": 360000,
      // Line 5 — Enter the following amount for your filing status
      "form-8959.0.line.5_filing_status_threshold_wages": 250000,
      // Line 6 — Subtract line 5 from line 4. If zero or less, enter -0-
      "form-8959.0.line.6_excess_medicare_wages": 110000,
      // Line 7 — Additional Medicare Tax on Medicare wages. Multiply line 6 by 0.9% (0.009)
      "form-8959.0.line.7_additional_medicare_tax_wages": 990,
      // Line 18 — Total Additional Medicare Tax. Add lines 7, 13, and 17
      "form-8959.0.line.18_total_additional_medicare_tax": 990,
      // Line 19 — Medicare tax withheld from Form W-2, box 6
      "form-8959.0.line.19_medicare_tax_withheld": 5220,
      // Line 20 — Enter the amount from line 1
      "form-8959.0.line.20_medicare_wages_from_line1": 360000,
      // Line 21 — Multiply line 20 by 1.45% (0.0145). Regular Medicare tax withholding on Medicare
      "form-8959.0.line.21_regular_medicare_tax_on_wages": 5220,
    },
  },
  "form-8960": {
    engineFields: {
      // Line 5a — Net gain or loss from disposition of property (see instructions)
      "form-8960.0.line.5a": 142400,
      // Line 5d — Combine lines 5a through 5c
      "form-8960.0.line.5d": 142400,
      // Line 8 — Total investment income. Combine lines 1, 2, 3, 4c, 5d, 6, and 7
      "form-8960.0.line.8": 142400,
      // Line 12 — Net investment income. Subtract Part II, line 11, from Part I, line 8. If zero o
      "form-8960.0.line.12": 142400,
      // Line 13 — Modified adjusted gross income (see instructions)
      "form-8960.0.line.13": 502400,
      // Line 14 — Threshold based on filing status (see instructions)
      "form-8960.0.line.14": 250000,
      // Line 15 — Subtract line 14 from line 13. If zero or less, enter -0-
      "form-8960.0.line.15": 252400,
      // Line 16 — Enter the smaller of line 12 or line 15
      "form-8960.0.line.16": 142400,
      // Line 17 — Net investment income tax for individuals. Multiply line 16 by 3.8% (0.038)
      "form-8960.0.line.17": 5411,
    },
  },
  "schedule-2": {
    engineFields: {
      // Line 11 — Additional Medicare Tax. Attach Form 8959
      "schedule-2.0.line.11_additional_medicare_tax": 990,
      // Line 12 — Net investment income tax. Attach Form 8960
      "schedule-2.0.line.12_net_investment_income_tax": 5411,
      // Line 21 — Add lines 4, 7 through 16, 18, and 19. Total other taxes. Enter here and on Form
      "schedule-2.1.line.21_total_other_taxes": 6401,
    },
  },
  "form-1040": {
    engineFields: {
      // Line 1a — Total amount from Form(s) W-2, box 1
      "form-1040.line.1a": 360000,
      // Line 1z — Add lines 1a through 1h
      "form-1040.line.1z": 360000,
      // Line 7a — Capital gain or (loss). Attach Schedule D if required
      "form-1040.line.7a": 142400,
      // Line 9 — Add lines 1z, 2b, 3b, 4b, 5b, 6b, 7a, and 8. This is your total income
      "form-1040.line.9": 502400,
      // Line 11a — Subtract line 10 from line 9. This is your adjusted gross income
      "form-1040.line.11a": 502400,
      // Line 11b — Amount from line 11a (adjusted gross income)
      "form-1040.line.11b": 502400,
      // Line 12e — Standard deduction or itemized deductions (from Schedule A)
      "form-1040.line.12e": 60280,
      // Line 14 — Add lines 12e, 13a, and 13b
      "form-1040.line.14": 60280,
      // Line 15 — Subtract line 14 from line 11b. Taxable income
      "form-1040.line.15": 442120,
      // Line 16 — Tax (see instructions)
      "form-1040.line.16": 80643,
      // Line 18 — Add lines 16 and 17
      "form-1040.line.18": 80643,
      // Line 22 — Subtract line 21 from line 18. If zero or less, enter -0-
      "form-1040.line.22": 80643,
      // Line 23 — Other taxes, including self-employment tax, from Schedule 2, line 21
      "form-1040.line.23": 6401,
      // Line 24 — Add lines 22 and 23. Total tax
      "form-1040.line.24": 87044,
      // Line 25a — Federal income tax withheld from Form(s) W-2
      "form-1040.line.25a": 82000,
      // Line 25d — Add lines 25a through 25c
      "form-1040.line.25d": 82000,
      // Line 33 — Add lines 25d, 26, and 32. Total payments
      "form-1040.line.33": 82000,
      // Line 37 — Amount you owe
      "form-1040.line.37": 5044,
    },
  },
  "schedule-ca": {
    engineFields: {
      // Part One. Income Adjustment Schedule. Section A. Income from federal Form 1040 or 1040-SR.
      "schedule-ca.0.line.1a_federal": 360000,
      // Line 1z. Add line 1a through line 1i. Column A. Federal Amounts.
      "schedule-ca.0.line.1z_federal": 360000,
      // Line 7a. Capital gain or (loss). See instructions. Column A. Federal Amounts.
      "schedule-ca.0.line.7a_federal": 142400,
      // Line 10. Total. Add Section A, line 1z through line 7a, and Section B, line 1 through line
      "schedule-ca.2.line.b10_federal": 502400,
      // Line 27. Total. Subtract line 26 from line 10 in columns A, B, and C. See instructions. Co
      "schedule-ca.3.line.c27_federal": 502400,
      // Line 2. Enter amount from federal Form 1040 or 1040-SR, line 11b.
      "schedule-ca.4.page2.medical_agi_line11b": 502400,
      // Line 3. Multiply line 2 by 7.5% (0.075).
      "schedule-ca.4.page2.medical_agi_threshold": 37680,
      // Taxes You Paid. Line 5a. State and local income tax or general sales taxes. Column A. Fede
      "schedule-ca.4.page2.taxes_5a_federal": 37992,
      // Line 5a. Column B. Subtractions.
      "schedule-ca.4.page2.taxes_5a_subtractions": 37992,
      // Line 5b. State and local real estate taxes. Column A. Federal Amounts.
      "schedule-ca.4.page2.taxes_5b_federal": 11850,
      // Line 5d. Add line 5a through line 5c. Column A. Federal Amounts.
      "schedule-ca.4.page2.taxes_5d_federal": 49842,
      // Line 5e. Enter the smaller of line 5d or $40,000 ($20,000 if married filing separately) in
      "schedule-ca.4.page2.taxes_5e_federal": 39280,
      // Line 5e. Column B. Subtractions.
      "schedule-ca.4.page2.taxes_5e_subtractions": 37992,
      // Line 5e. Column C. Additions.
      "schedule-ca.4.page2.taxes_5e_additions": 10562,
      // Line 7. Add line 5e and line 6. Column A. Federal Amounts.
      "schedule-ca.4.page2.taxes_7_federal": 39280,
      // Line 7. Column B. Subtractions.
      "schedule-ca.4.page2.taxes_7_subtractions": 37992,
      // Line 7. Column C. Additions.
      "schedule-ca.4.page2.taxes_7_additions": 10562,
      // Interest You Paid. Line 8a. Home mortgage interest and points reported to you on federal F
      "schedule-ca.4.page2.interest_8a_federal": 21000,
      // Line 8e. Add line 8a through line 8c. Column A. Federal Amounts.
      "schedule-ca.4.page2.interest_8e_federal": 21000,
      // Line 10. Add line 8 e and line 9. Column A. Federal Amounts.
      "schedule-ca.4.page2.interest_10_federal": 21000,
      // Line 17. Add lines 4, 7, 10, 14, 15, and 16 in columns A, B, and C. Column A. Federal Amou
      "schedule-ca.5.page2.total_itemized_17_federal": 60280,
      // Line 17. Column B. Subtractions.
      "schedule-ca.5.page2.total_itemized_17_subtractions": 37992,
      // Line 17. Column C. Additions.
      "schedule-ca.5.page2.total_itemized_17_additions": 10562,
      // Line 18. Total. Combine line 17 column A less column B plus column C.
      "schedule-ca.5.page2.total_itemized_18_combined": 32850,
      // Line 23. Enter amount from federal Form 1040 or 1040-SR, line 11b .
      "schedule-ca.5.page2.job_expenses_23_agi": 502400,
      // Line 24. Multiply line 23 by 2% (0.02). If less than zero, enter 0.
      "schedule-ca.5.page2.job_expenses_24_threshold": 10048,
      // Line 26. Total Itemized Deductions. Add line 18 and line 25.
      "schedule-ca.5.page2.total_itemized_26": 32850,
      // Line 28. Combine line 26 and line 27.
      "schedule-ca.5.page2.total_itemized_28": 32850,
      // Line 29. Is your federal adjusted gross income (Form 540, line 13) more than the amount sh
      "schedule-ca.5.page2.total_itemized_29": 32850,
      // Line 30. Enter the larger of the amount on line 29 or your standard deduction shown below:
      "schedule-ca.5.page2.total_itemized_30_standard_or_itemized": 32850,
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
      "form-540.line.12_state_wages": 360000,
      // Line 13. Enter federal adjusted gross income (A G I) from federal Form 1040 or 1040-SR, li
      "form-540.line.13_federal_agi": 502400,
      // Line 15. Subtract line 14 from line 13. If less than zero, enter the result in parentheses
      "form-540.line.15_ca_agi_before_additions": 502400,
      // Line 17. California adjusted gross income. Combine line 15 and line 16.
      "form-540.line.17_ca_agi": 502400,
      // Line 18. Enter the larger of your California itemized deductions from Schedule CA (540), P
      "form-540.line.18_deductions": 32850,
      // Line 19. Subtract line 18 from line 17. This is your taxable income. If less than zero, en
      "form-540.line.19_taxable_income": 469550,
      // Line 31. Tax amount.
      "form-540.line.31_tax_amount": 36545,
      // Line 32. Exemption credits. Enter the amount from line 11. If your federal adjusted gross
      "form-540.line.32_exemption_credits": 306,
      // Line 33. Subtract line 32 from line 31. If less than zero, enter 0.
      "form-540.line.33_tax_after_exemption_credits": 36239,
      // Line 35. Add line 33 and line 34.
      "form-540.line.35_total_tax_after_credits": 36239,
      // Line 48. Subtract line 47 from line 35. If less than zero, enter 0.
      "form-540.line.48_tax_after_credits": 36239,
      // Line 64. Add line 48, line 61, line 62, and line 63. This is your total tax.
      "form-540.line.64_total_tax": 36239,
      // Payments. Line 71. California income tax withheld. See instructions.
      "form-540.line.71_ca_income_tax_withheld": 30000,
      // Line 73. Withholding (Form 592-B and/or Form 593). See instructions
      "form-540.line.73_withholding_592b_593": 7992,
      // Line 78. Add line 71 through line 77. These are your total payments. See instructions.
      "form-540.line.78_total_payments": 37992,
      // Overpaid Tax or Tax Due. Line 93 Payments balance. If line 78 is more than line 91, subtra
      "form-540.line.93_payments_balance": 37992,
      // Line 95. Payments after Individual Shared Responsibility penalty. If line 93 is more than
      "form-540.line.95_payments_after_isr_penalty": 37992,
      // Line 97. Overpaid tax. If line 95 is more than line 64, subtract line 64 from line 95.
      "form-540.line.97_overpaid_tax": 1753,
      // Line 99. Overpaid tax available this year. Subtract line 98 from line 97.
      "form-540.line.99_overpaid_tax_available": 1753,
      // Refund and Direct Deposit. Line 115. Refund or no amount due. Subtract the sum of line 110
      "form-540.line.115_refund_or_no_amount_due": 1753,
    },
  },
};

export function aliviaExpected(formId: string): ExpectedResults {
  const expected = EXPECTED[formId] ?? {};
  return {
    engineFields: expected.engineFields ?? {},
    renderedText: expected.renderedText ?? {},
    renderedBlank: expected.renderedBlank ?? [],
    renderedChecked: expected.renderedChecked ?? [],
  };
}
