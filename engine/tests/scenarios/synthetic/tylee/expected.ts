/*
 * tylee — LOCKED expected values, drafted from the engine's
 * output on 2026-12-23 (scripts/draftExpected.ts).
 *
 * UNVERIFIED: no CPA return or filed-return check stands behind these
 * values. The main lines were worked by hand (README.md, "Hand check"); the
 * others are engine output, so a failure there means "the engine changed".
 *
 * Edit by hand. Change a value only after you verify it against the form
 * instructions or a filed return (scripts/compareFiled).
 */

import type { ExpectedResults } from "../../../types.js";

const EXPECTED: Record<string, Partial<ExpectedResults>> = {
  "form-1040": {
    engineFields: {
      // Line 1a — Total amount from Form(s) W-2, box 1
      "form-1040.line.1a": 412000,
      // Line 1z — Add lines 1a through 1h
      "form-1040.line.1z": 412000,
      // Line 2a — Tax-exempt interest
      "form-1040.line.2a": 750,
      // Line 2b — Taxable interest
      "form-1040.line.2b": 4684,
      // Line 9 — Add lines 1z, 2b, 3b, 4b, 5b, 6b, 7a, and 8. This is your total income
      "form-1040.line.9": 416684,
      // Line 10 — Adjustments to income from Schedule 1, line 26
      "form-1040.line.10": 118,
      // Line 11a — Subtract line 10 from line 9. This is your adjusted gross income
      "form-1040.line.11a": 416566,
      // Line 11b — Amount from line 11a (adjusted gross income)
      "form-1040.line.11b": 416566,
      // Line 12e — Standard deduction or itemized deductions (from Schedule A)
      "form-1040.line.12e": 15750,
      // Line 14 — Add lines 12e, 13a, and 13b
      "form-1040.line.14": 15750,
      // Line 15 — Subtract line 14 from line 11b. Taxable income
      "form-1040.line.15": 400816,
      // Line 16 — Tax (see instructions)
      "form-1040.line.16": 109833,
      // Line 18 — Add lines 16 and 17
      "form-1040.line.18": 109833,
      // Line 22 — Subtract line 21 from line 18. If zero or less, enter -0-
      "form-1040.line.22": 109833,
      // Line 23 — Other taxes, including self-employment tax, from Schedule 2, line 21
      "form-1040.line.23": 2082,
      // Line 24 — Add lines 22 and 23. Total tax
      "form-1040.line.24": 111915,
      // Line 25a — Federal income tax withheld from Form(s) W-2
      "form-1040.line.25a": 104000,
      // Line 25b — Federal income tax withheld from Form(s) 1099
      "form-1040.line.25b": 35,
      // Line 25c — Federal income tax withheld from other forms (see instructions)
      "form-1040.line.25c": 1908,
      // Line 25d — Add lines 25a through 25c
      "form-1040.line.25d": 105943,
      // Line 33 — Add lines 25d, 26, and 32. Total payments
      "form-1040.line.33": 105943,
      // Line 37 — Amount you owe
      "form-1040.line.37": 5972,
    },
  },
  "schedule-1": {
    engineFields: {
      // Line 18 — Penalty on early withdrawal of savings
      "schedule-1.1.line.18": 118,
      // Line 26 — Adjustments to income. Add lines 11 through 23 and 25
      "schedule-1.1.line.26": 118,
    },
  },
  "schedule-2": {
    engineFields: {
      // Line 11 — Additional Medicare Tax. Attach Form 8959
      "schedule-2.0.line.11_additional_medicare_tax": 1908,
      // Line 12 — Net investment income tax. Attach Form 8960
      "schedule-2.0.line.12_net_investment_income_tax": 174,
      // Line 21 — Add lines 4, 7 through 16, 18, and 19. Total other taxes. Enter here and on Form
      "schedule-2.1.line.21_total_other_taxes": 2082,
    },
  },
  "schedule-b": {
    engineFields: {
      // Line 1 — Amount (row 1)
      "schedule-b.0.line.1_amount_1": 1406,
      // Line 1 — Amount (row 2)
      "schedule-b.0.line.1_amount_2": 4625,
      // Line 1 — Amount (row 3)
      "schedule-b.0.line.1_amount_3": 640,
      // Line 1 — Amount (row 4)
      "schedule-b.0.line.1_amount_4": 6671,
      // Line 1 — Amount (row 5)
      "schedule-b.0.line.1_amount_5": 84,
      // Line 1 — Amount (row 6)
      "schedule-b.0.line.1_amount_6": 1903,
      // Line 2 — Add the amounts on line 1
      "schedule-b.0.line.2_total_interest": 4684,
      // Line 4 — Subtract line 3 from line 2. Enter the result here and on Form 1040 or 1040-SR, l
      "schedule-b.0.line.4_taxable_interest": 4684,
    },
  },
  "form-8959": {
    engineFields: {
      // Line 1 — Medicare wages and tips from Form W-2, box 5
      "form-8959.0.line.1_medicare_wages_tips": 412000,
      // Line 4 — Add lines 1 through 3
      "form-8959.0.line.4_total_medicare_wages": 412000,
      // Line 5 — Enter the following amount for your filing status
      "form-8959.0.line.5_filing_status_threshold_wages": 200000,
      // Line 6 — Subtract line 5 from line 4. If zero or less, enter -0-
      "form-8959.0.line.6_excess_medicare_wages": 212000,
      // Line 7 — Additional Medicare Tax on Medicare wages. Multiply line 6 by 0.9% (0.009)
      "form-8959.0.line.7_additional_medicare_tax_wages": 1908,
      // Line 18 — Total Additional Medicare Tax. Add lines 7, 13, and 17
      "form-8959.0.line.18_total_additional_medicare_tax": 1908,
      // Line 19 — Medicare tax withheld from Form W-2, box 6
      "form-8959.0.line.19_medicare_tax_withheld": 7882,
      // Line 20 — Enter the amount from line 1
      "form-8959.0.line.20_medicare_wages_from_line1": 412000,
      // Line 21 — Multiply line 20 by 1.45% (0.0145). Regular Medicare tax withholding on Medicare
      "form-8959.0.line.21_regular_medicare_tax_on_wages": 5974,
      // Line 22 — Subtract line 21 from line 19. If zero or less, enter -0-. Additional Medicare T
      "form-8959.0.line.22_additional_medicare_tax_withholding_wages": 1908,
      // Line 24 — Total Additional Medicare Tax withholding. Add lines 22 and 23
      "form-8959.0.line.24_total_additional_medicare_tax_withholding": 1908,
    },
  },
  "form-8960": {
    engineFields: {
      // Line 1 — Taxable interest (see instructions)
      "form-8960.0.line.1": 4684,
      // Line 8 — Total investment income. Combine lines 1, 2, 3, 4c, 5d, 6, and 7
      "form-8960.0.line.8": 4684,
      // Line 10 — Additional modifications (see instructions)
      "form-8960.0.line.10": 118,
      // Line 11 — Total deductions and modifications. Add lines 9d and 10
      "form-8960.0.line.11": 118,
      // Line 12 — Net investment income. Subtract Part II, line 11, from Part I, line 8. If zero o
      "form-8960.0.line.12": 4566,
      // Line 13 — Modified adjusted gross income (see instructions)
      "form-8960.0.line.13": 416566,
      // Line 14 — Threshold based on filing status (see instructions)
      "form-8960.0.line.14": 200000,
      // Line 15 — Subtract line 14 from line 13. If zero or less, enter -0-
      "form-8960.0.line.15": 216566,
      // Line 16 — Enter the smaller of line 12 or line 15
      "form-8960.0.line.16": 4566,
      // Line 17 — Net investment income tax for individuals. Multiply line 16 by 3.8% (0.038)
      "form-8960.0.line.17": 174,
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
      "form-540.line.12_state_wages": 412000,
      // Line 13. Enter federal adjusted gross income (A G I) from federal Form 1040 or 1040-SR, li
      "form-540.line.13_federal_agi": 416566,
      // Line 14. California adjustments – subtractions. Enter the amount from Schedule CA (540), P
      "form-540.line.14_ca_adjustments_subtractions": 2199,
      // Line 15. Subtract line 14 from line 13. If less than zero, enter the result in parentheses
      "form-540.line.15_ca_agi_before_additions": 414367,
      // Line 16. California adjustments – additions. Enter the amount from Schedule CA (540), Part
      "form-540.line.16_ca_adjustments_additions": 750,
      // Line 17. California adjusted gross income. Combine line 15 and line 16.
      "form-540.line.17_ca_agi": 415117,
      // Line 18. Enter the larger of your California itemized deductions from Schedule CA (540), P
      "form-540.line.18_deductions": 5706,
      // Line 19. Subtract line 18 from line 17. This is your taxable income. If less than zero, en
      "form-540.line.19_taxable_income": 409411,
      // Line 31. Tax amount.
      "form-540.line.31_tax_amount": 34893,
      // Line 33. Subtract line 32 from line 31. If less than zero, enter 0.
      "form-540.line.33_tax_after_exemption_credits": 34893,
      // Line 35. Add line 33 and line 34.
      "form-540.line.35_total_tax_after_credits": 34893,
      // Line 48. Subtract line 47 from line 35. If less than zero, enter 0.
      "form-540.line.48_tax_after_credits": 34893,
      // Line 64. Add line 48, line 61, line 62, and line 63. This is your total tax.
      "form-540.line.64_total_tax": 34893,
      // Payments. Line 71. California income tax withheld. See instructions.
      "form-540.line.71_ca_income_tax_withheld": 34012,
      // Line 78. Add line 71 through line 77. These are your total payments. See instructions.
      "form-540.line.78_total_payments": 34012,
      // Overpaid Tax or Tax Due. Line 93 Payments balance. If line 78 is more than line 91, subtra
      "form-540.line.93_payments_balance": 34012,
      // Line 95. Payments after Individual Shared Responsibility penalty. If line 93 is more than
      "form-540.line.95_payments_after_isr_penalty": 34012,
      // Line 100. Tax due. If line 95 is less than line 64, subtract line 95 from line 64.
      "form-540.line.100_tax_due": 881,
      // Amount You Owe. Line 111. Amount You Owe. If you do not have an amount on line 99, add lin
      "form-540.line.111_amount_you_owe": 881,
      // Line 114. Total amount due. See instructions. Enclose, but do not staple, any payment.
      "form-540.line.114_total_amount_due": 881,
    },
  },
  "schedule-ca": {
    engineFields: {
      // Part One. Income Adjustment Schedule. Section A. Income from federal Form 1040 or 1040-SR.
      "schedule-ca.0.line.1a_federal": 412000,
      // Line 1z. Add line 1a through line 1i. Column A. Federal Amounts.
      "schedule-ca.0.line.1z_federal": 412000,
      // Line 2. Taxable interest. Line 2 a.
      "schedule-ca.0.line.2a_federal": 750,
      // Line 2. Taxable interest. Line 2b. Column A. Federal Amounts.
      "schedule-ca.0.line.2b_federal": 4684,
      // Line 2b. Column B. Subtractions.
      "schedule-ca.0.line.2b_subtractions": 2199,
      // Line 2b. Column C. Additions.
      "schedule-ca.0.line.2b_additions": 750,
      // Line 10. Total. Add Section A, line 1z through line 7a, and Section B, line 1 through line
      "schedule-ca.2.line.b10_federal": 416684,
      // Line 10. Column B. Subtractions.
      "schedule-ca.2.line.b10_subtractions": 2199,
      // Line 10. Column C. Additions.
      "schedule-ca.2.line.b10_additions": 750,
      // Line 18. Penalty on early withdrawal of savings. Column A. Federal Amounts.
      "schedule-ca.2.line.c18_federal": 118,
      // Line 26. Add line 11 through line 23 and line 25 in columns A, B, and C. See instructions.
      "schedule-ca.3.line.c26_federal": 118,
      // Line 27. Total. Subtract line 26 from line 10 in columns A, B, and C. See instructions. Co
      "schedule-ca.3.line.c27_federal": 416566,
      // Line 27. Column B. Subtractions.
      "schedule-ca.3.line.c27_subtractions": 2199,
      // Line 27. Column C. Additions.
      "schedule-ca.3.line.c27_additions": 750,
      // Line 30. Enter the larger of the amount on line 29 or your standard deduction shown below:
      "schedule-ca.5.page2.total_itemized_30_standard_or_itemized": 5706,
    },
  },
};

export function tyleeExpected(formId: string): ExpectedResults {
  const expected = EXPECTED[formId] ?? {};
  return {
    engineFields: expected.engineFields ?? {},
    renderedText: expected.renderedText ?? {},
    renderedBlank: expected.renderedBlank ?? [],
    renderedChecked: expected.renderedChecked ?? [],
  };
}
