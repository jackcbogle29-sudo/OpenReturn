/*
 * leilwin — expected values. The lines in the README's hand check were worked by
 * hand from the forms' instructions; the engine agreed with each. The other lines
 * are LOCKED engine output of 2026-12-23: they copy, add or subtract those lines.
 *
 * UNVERIFIED: no CPA return or filed-return check stands behind these values.
 * Change a value only after you verify it against the form instructions or a
 * filed return (scripts/compareFiled).
 */

import type { ExpectedResults } from "../../../types.js";

const EXPECTED: Record<string, Partial<ExpectedResults>> = {
  "form-8949": {
    engineFields: {
      // Row 1 — (d) Proceeds (sales price)
      "form-8949.0.part1.row1_proceeds": 14800,
      // Row 1 — (e) Cost or other basis
      "form-8949.0.part1.row1_cost_basis": 10200,
      // Row 1 — (g) Amount of adjustment
      "form-8949.0.part1.row1_adjustment_amount": -5800,
      // Row 1 — (h) Gain or (loss)
      "form-8949.0.part1.row1_gain_loss": -1200,
      // Line 2 Totals — (d) Proceeds (sales price)
      "form-8949.0.part1.totals_proceeds": 14800,
      // Line 2 Totals — (e) Cost or other basis
      "form-8949.0.part1.totals_cost_basis": 10200,
      // Line 2 Totals — (g) Amount of adjustment
      "form-8949.0.part1.totals_adjustment_amount": -5800,
      // Line 2 Totals — (h) Gain or (loss)
      "form-8949.0.part1.totals_gain_loss": -1200,
      // Row 1 — (d) Proceeds (sales price)
      "form-8949.1.part2.row1_proceeds": 21300,
      // Row 1 — (e) Cost or other basis
      "form-8949.1.part2.row1_cost_basis": 11220,
      // Row 1 — (g) Amount of adjustment
      "form-8949.1.part2.row1_adjustment_amount": -2250,
      // Row 1 — (h) Gain or (loss)
      "form-8949.1.part2.row1_gain_loss": 7830,
      // Line 2 Totals — (d) Proceeds (sales price)
      "form-8949.1.part2.totals_proceeds": 21300,
      // Line 2 Totals — (e) Cost or other basis
      "form-8949.1.part2.totals_cost_basis": 11220,
      // Line 2 Totals — (g) Amount of adjustment
      "form-8949.1.part2.totals_adjustment_amount": -2250,
      // Line 2 Totals — (h) Gain or (loss)
      "form-8949.1.part2.totals_gain_loss": 7830,
    },
    renderedText: {
      // Column (f): the basis shown is not the correct one.
      "form-8949.0.part1.row1_adjustment_code": "B",
      "form-8949.1.part2.row1_adjustment_code": "B",
    },
  },
  "schedule-d": {
    engineFields: {
      // Line 1b — Proceeds (sales price) — Totals for all transactions reported on Form(s) 8949 wi
      "schedule-d.0.line.1b_proceeds": 14800,
      // Line 1b — Cost (or other basis) — Totals for all transactions reported on Form(s) 8949 wit
      "schedule-d.0.line.1b_cost": 10200,
      // Line 1b — Adjustments to gain or loss from Form(s) 8949, Part I, line 2, column (g) — Tota
      "schedule-d.0.line.1b_adjustments": -5800,
      // Line 1b — Gain or (loss) — Totals for all transactions reported on Form(s) 8949 with Box A
      "schedule-d.0.line.1b_gain_loss": -1200,
      // Line 7 — Net short-term capital gain or (loss). Combine lines 1a through 6 in column (h)
      "schedule-d.0.line.7_net_short_term_gain_loss": -1200,
      // Line 8b — Proceeds (sales price) — Totals for all transactions reported on Form(s) 8949 wi
      "schedule-d.0.line.8b_proceeds": 21300,
      // Line 8b — Cost (or other basis) — Totals for all transactions reported on Form(s) 8949 wit
      "schedule-d.0.line.8b_cost": 11220,
      // Line 8b — Adjustments to gain or loss from Form(s) 8949, Part II, line 2, column (g) — Tot
      "schedule-d.0.line.8b_adjustments": -2250,
      // Line 8b — Gain or (loss) — Totals for all transactions reported on Form(s) 8949 with Box D
      "schedule-d.0.line.8b_gain_loss": 7830,
      // Line 15 — Net long-term capital gain or (loss). Combine lines 8a through 14 in column (h)
      "schedule-d.0.line.15_net_long_term_gain_loss": 7830,
      // Line 16 — Combine lines 7 and 15 and enter the result
      "schedule-d.1.line.16_combined_gain_loss": 6630,
    },
  },
  "schedule-1": {
    engineFields: {
      // Line 8k — Stock options
      "schedule-1.0.line.8k": 2250,
      // Line 9 — Total other income. Add lines 8a through 8z
      "schedule-1.0.line.9": 2250,
      // Line 10 — Combine lines 1 through 7 and 9. This is your additional income
      "schedule-1.0.line.10": 2250,
    },
  },
  "form-1040": {
    engineFields: {
      // Line 1a — Total amount from Form(s) W-2, box 1
      "form-1040.line.1a": 185800,
      // Line 1z — Add lines 1a through 1h
      "form-1040.line.1z": 185800,
      // Line 7a — Capital gain or (loss). Attach Schedule D if required
      "form-1040.line.7a": 6630,
      // Line 8 — Additional income from Schedule 1, line 10
      "form-1040.line.8": 2250,
      // Line 9 — Add lines 1z, 2b, 3b, 4b, 5b, 6b, 7a, and 8. This is your total income
      "form-1040.line.9": 194680,
      // Line 11a — Subtract line 10 from line 9. This is your adjusted gross income
      "form-1040.line.11a": 194680,
      // Line 11b — Amount from line 11a (adjusted gross income)
      "form-1040.line.11b": 194680,
      // Line 12e — Standard deduction or itemized deductions (from Schedule A)
      "form-1040.line.12e": 15750,
      // Line 14 — Add lines 12e, 13a, and 13b
      "form-1040.line.14": 15750,
      // Line 15 — Subtract line 14 from line 11b. Taxable income
      "form-1040.line.15": 178930,
      // Line 16 — Tax (see instructions)
      "form-1040.line.16": 35194,
      // Line 18 — Add lines 16 and 17
      "form-1040.line.18": 35194,
      // Line 22 — Subtract line 21 from line 18. If zero or less, enter -0-
      "form-1040.line.22": 35194,
      // Line 24 — Add lines 22 and 23. Total tax
      "form-1040.line.24": 35194,
      // Line 25a — Federal income tax withheld from Form(s) W-2
      "form-1040.line.25a": 34000,
      // Line 25d — Add lines 25a through 25c
      "form-1040.line.25d": 34000,
      // Line 33 — Add lines 25d, 26, and 32. Total payments
      "form-1040.line.33": 34000,
      // Line 37 — Amount you owe
      "form-1040.line.37": 1194,
    },
  },
  "schedule-ca": {
    engineFields: {
      // Part One. Income Adjustment Schedule. Section A. Income from federal Form 1040 or 1040-SR.
      "schedule-ca.0.line.1a_federal": 185800,
      // Line 1z. Add line 1a through line 1i. Column A. Federal Amounts.
      "schedule-ca.0.line.1z_federal": 185800,
      // Line 7a. Capital gain or (loss). See instructions. Column A. Federal Amounts.
      "schedule-ca.0.line.7a_federal": 6630,
      // Line 8k. Stock options. Column A. Federal Amounts.
      "schedule-ca.1.line.b8k_federal": 2250,
      // Line 9 a. Total other income. Add line 8a through line 8z. Column A. Federal Amounts.
      "schedule-ca.2.line.b9a_federal": 2250,
      // Line 10. Total. Add Section A, line 1z through line 7a, and Section B, line 1 through line
      "schedule-ca.2.line.b10_federal": 194680,
      // Line 27. Total. Subtract line 26 from line 10 in columns A, B, and C. See instructions. Co
      "schedule-ca.3.line.c27_federal": 194680,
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
      "form-540.line.12_state_wages": 185800,
      // Line 13. Enter federal adjusted gross income (A G I) from federal Form 1040 or 1040-SR, li
      "form-540.line.13_federal_agi": 194680,
      // Line 15. Subtract line 14 from line 13. If less than zero, enter the result in parentheses
      "form-540.line.15_ca_agi_before_additions": 194680,
      // Line 17. California adjusted gross income. Combine line 15 and line 16.
      "form-540.line.17_ca_agi": 194680,
      // Line 18. Enter the larger of your California itemized deductions from Schedule CA (540), P
      "form-540.line.18_deductions": 5706,
      // Line 19. Subtract line 18 from line 17. This is your taxable income. If less than zero, en
      "form-540.line.19_taxable_income": 188974,
      // Line 31. Tax amount.
      "form-540.line.31_tax_amount": 14013,
      // Line 32. Exemption credits. Enter the amount from line 11. If your federal adjusted gross
      "form-540.line.32_exemption_credits": 153,
      // Line 33. Subtract line 32 from line 31. If less than zero, enter 0.
      "form-540.line.33_tax_after_exemption_credits": 13860,
      // Line 35. Add line 33 and line 34.
      "form-540.line.35_total_tax_after_credits": 13860,
      // Line 48. Subtract line 47 from line 35. If less than zero, enter 0.
      "form-540.line.48_tax_after_credits": 13860,
      // Line 64. Add line 48, line 61, line 62, and line 63. This is your total tax.
      "form-540.line.64_total_tax": 13860,
      // Payments. Line 71. California income tax withheld. See instructions.
      "form-540.line.71_ca_income_tax_withheld": 14000,
      // Line 78. Add line 71 through line 77. These are your total payments. See instructions.
      "form-540.line.78_total_payments": 14000,
      // Overpaid Tax or Tax Due. Line 93 Payments balance. If line 78 is more than line 91, subtra
      "form-540.line.93_payments_balance": 14000,
      // Line 95. Payments after Individual Shared Responsibility penalty. If line 93 is more than
      "form-540.line.95_payments_after_isr_penalty": 14000,
      // Line 97. Overpaid tax. If line 95 is more than line 64, subtract line 64 from line 95.
      "form-540.line.97_overpaid_tax": 140,
      // Line 99. Overpaid tax available this year. Subtract line 98 from line 97.
      "form-540.line.99_overpaid_tax_available": 140,
      // Refund and Direct Deposit. Line 115. Refund or no amount due. Subtract the sum of line 110
      "form-540.line.115_refund_or_no_amount_due": 140,
    },
  },
};

export function leilwinExpected(formId: string): ExpectedResults {
  const expected = EXPECTED[formId] ?? {};
  return {
    engineFields: expected.engineFields ?? {},
    renderedText: expected.renderedText ?? {},
    renderedBlank: expected.renderedBlank ?? [],
    renderedChecked: expected.renderedChecked ?? [],
  };
}
