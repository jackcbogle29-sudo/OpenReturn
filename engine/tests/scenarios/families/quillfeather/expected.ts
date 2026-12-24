import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the five documents, the answers and the 2024 return, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree. None of them knows
 * Form 8801, form FTB 3510 or the 2025 gift of shares: those lines rest on the text alone, each
 * worked twice, once in whole dollars and once with all cents.
 * { cite, work } is a hand calculation from the text it names. A line that adds or subtracts other
 * lines takes them in whole dollars, as the form prints them.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const SCHEDULE_A = "irs-1040sa-face-2025::sec::face-page-";
const SCHEDULE_D = "irs-1040sd-face-2025::sec::face-part-";
const SCHEDULE_2 = "irs-1040s2-face-2025::sec::face-part-";
const SCHEDULE_3 = "irs-1040s3-face-2025::sec::face-part-";
const FORM_6251 = "irs-6251-face-2025::sec::face-part-";
const FORM_8801 = "irs-8801-face-2025::sec::face-part-";
const FORM_8959 = "irs-8959-face-2025::sec::face-part-";
const FORM_8960 = "irs-8960-face-2025::sec::face-part-";
const FORM_540 = "ca-540-face-2025::sec::face-page-";
const SCHEDULE_CA = "ca-540-sched-ca-face-2025::sec::face-part-";
const SCHEDULE_CA_TEXT = "ca-540-sched-ca-inst-2025::sec::";
const SCHEDULE_P = "ca-540-sched-p-face-2025::sec::face-part-";
const FORM_3510 = "ca-3510-face-2025::sec::face-part-";

export const expected: FamilyExpected = {
  /*
   * Schedule A: state tax up to a limit that her income lowers, and gifts. Schedule B: interest and
   * dividends over $1,500, the trust's too. Schedule D and Form 8949: the ferry shares, fund gains
   * and the trust's gain. (The sale has a reported basis and no adjustment, so Schedule D line 8a
   * alone would do as well.)
   * Schedule 2: Form 8959, box 5 of the W-2 is over $200,000, and Form 8960, investment income over
   * $200,000 in all. Schedule 3: the credit of Form 8801.
   * Form 6251: who takes the credit of Form 8801 attaches it, also when no minimum tax is due
   * (irs-6251-inst-2025::sec::who-must-file::b01, 3).
   * Form 8801: the 2024 tax on the options comes back in part.
   * Form 8283: a gift of shares over $500. Section A, because an exchange lists them.
   * No Schedule 1 and no Schedule E: the trust passes on interest, dividends and a gain, and nothing
   * of a business or a rental. No Form 8995: no fund paid a section 199A dividend. No Form 2210: what
   * was withheld, 96,630, is over 90% of the tax, 95,232.
   *
   * Form 540. Schedule CA: California takes no state tax as a deduction, and its limit on itemized
   * deductions leaves less than the standard one. Schedule P (540) and form FTB 3510: the same
   * options and the same credit in California. The credit is one of Schedule P's Section A2, so the
   * schedule is attached (ca-540-sched-p-inst-2025::sec::b-who-must-file::b01). No form FTB 5805:
   * 33,884 withheld is over 90% of 36,886.
   */
  files: [
    "form-1040",
    "schedule-2",
    "schedule-3",
    "schedule-a",
    "schedule-b",
    "schedule-d",
    "form-6251",
    "form-8283",
    "form-8801",
    "form-8949",
    "form-8959",
    "form-8960",
    "form-540",
    "schedule-ca",
    "schedule-p",
    "form-3510",
  ],
  lines: {
    "form-1040.line.1a": [
      367_726,
      { cite: `${FORM_1040}1::b03`, work: "box 1 of the W-2: 367,726.32" },
    ],
    "form-1040.line.1z": [
      367_726,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2a": [
      2047,
      { cite: "irs-1040-inst-2025::sec::line-2a::b01", work: "box 12 of Form 1099-DIV: 2,046.88" },
    ],
    "form-1040.line.2b": [
      9783,
      {
        cite: "irs-1040-inst-2025::sec::line-2b::b01",
        work: "8,512.37 + 84.21 + the trust's 1,186 = 9,782.58",
      },
    ],
    "form-1040.line.3a": [
      9912,
      {
        cite: "irs-1040-inst-2025::sec::line-3a::b01",
        work: "3,702.15 + the trust's 6,210 = 9,912.15",
      },
    ],
    "form-1040.line.3b": [
      11_464,
      {
        cite: "irs-1040-inst-2025::sec::line-3b::b01",
        work: "4,318.66 + the trust's 7,145 = 11,463.66",
      },
    ],
    "schedule-b.0.line.2_total_interest": [
      9783,
      { cite: "irs-1040sb-face-2025::sec::face-part-i::b01", work: "9,782.58" },
    ],
    "schedule-b.0.line.4_taxable_interest": [
      9783,
      { cite: "irs-1040sb-face-2025::sec::face-part-i::b01", work: "9,783 - 0" },
    ],
    "schedule-b.0.line.6_total_ordinary_dividends": [
      11_464,
      { cite: "irs-1040sb-face-2025::sec::face-part-ii::b01", work: "11,463.66" },
    ],
    "form-8949.1.part2.totals_proceeds": [
      139_214,
      { cite: "irs-8949-face-2025::sec::face-part-ii::b02", work: "the ferry shares: 139,214.36" },
    ],
    "form-8949.1.part2.totals_cost_basis": [
      21_460,
      { cite: "irs-8949-face-2025::sec::face-part-ii::b02", work: "21,460.30" },
    ],
    "form-8949.1.part2.totals_gain_loss": [
      117_754,
      {
        cite: "irs-8949-face-2025::sec::face-part-ii::b02",
        work: "139,214 - 21,460; with cents 117,754.06",
      },
    ],
    "schedule-d.0.line.8b_proceeds": [
      139_214,
      { cite: `${SCHEDULE_D}ii::b01`, work: "Form 8949, box D" },
    ],
    "schedule-d.0.line.8b_cost": [
      21_460,
      { cite: `${SCHEDULE_D}ii::b01`, work: "Form 8949, box D" },
    ],
    "schedule-d.0.line.8b_gain_loss": [
      117_754,
      { cite: `${SCHEDULE_D}ii::b01`, work: "139,214 - 21,460" },
    ],
    "schedule-d.0.line.12_net_long_term_passthrough": [
      4480,
      { cite: `${SCHEDULE_D}ii::b02`, work: "box 4a of the trust's Schedule K-1" },
    ],
    "schedule-d.0.line.13_capital_gain_distributions": [
      612,
      { cite: `${SCHEDULE_D}ii::b02`, work: "box 2a of Form 1099-DIV: 612.40" },
    ],
    "schedule-d.0.line.15_net_long_term_gain_loss": [
      122_846,
      "tenforty",
      { cite: `${SCHEDULE_D}ii::b02`, work: "117,754 + 4,480 + 612; with cents 122,846.46" },
    ],
    "schedule-d.1.line.16_combined_gain_loss": [
      122_846,
      "tenforty",
      { cite: `${SCHEDULE_D}iii::b01`, work: "line 15, no short-term sale" },
    ],
    "form-1040.line.7a": [
      122_846,
      "taxcalc",
      "tenforty",
      { cite: "irs-1040-inst-2025::sec::line-7a::b01", work: "Schedule D line 16" },
    ],
    "form-1040.line.9": [
      511_819,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "367,726 + 9,783 + 11,464 + 122,846" },
    ],
    "form-1040.line.11a": [
      511_819,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}1::b04`, work: "no adjustments" },
    ],
    "form-1040.line.11b": [
      511_819,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "line 11a" },
    ],
    "schedule-a.0.line.5a_state_local_income_or_sales_tax": [
      47_053,
      {
        cite: "irs-1040sa-inst-2025::sec::state-and-local-income-taxes::b01",
        work: "box 17 33,884.40 + SDI 4,694.72 + 8,474 paid with the 2024 Form 540 = 47,053.12",
      },
    ],
    "schedule-a.0.line.5c_personal_property_taxes": [
      298,
      { cite: `${SCHEDULE_A}1::b01`, work: "her answer: the car's fee" },
    ],
    "schedule-a.0.line.5d_total_state_local_taxes": [
      47_351,
      "tenforty",
      { cite: `${SCHEDULE_A}1::b01`, work: "47,053 + 298" },
    ],
    "schedule-a.0.line.5e_salt_cap": [
      36_454,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: "irs-1040sa-inst-2025::sec::interest-you-paid::b03",
        work: "40,000 - 30% x (511,819 - 500,000) = 40,000 - 3,546",
      },
    ],
    "schedule-a.0.line.7_total_taxes": [
      36_454,
      "tenforty",
      { cite: `${SCHEDULE_A}1::b02`, work: "36,454 + 0" },
    ],
    "schedule-a.0.line.11_gifts_cash_check": [
      1875,
      { cite: `${SCHEDULE_A}1::b03`, work: "her answer" },
    ],
    "schedule-a.0.line.12_gifts_other_than_cash": [
      9647,
      {
        cite: `${SCHEDULE_A}1::b03`,
        work: "160 shares held six years, at the average price of the day: 9,647.20, under 30% of 511,819",
      },
    ],
    "schedule-a.0.line.14_total_gifts": [
      11_522,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_A}1::b03`, work: "1,875 + 9,647" },
    ],
    "schedule-a.0.line.17_total_itemized_deductions": [
      47_976,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_A}1::b03`, work: "36,454 + 11,522" },
    ],
    "form-8283.0.line.1_row_a_col_h_fair_market_value": [
      9647,
      { cite: "irs-8283-inst-2025::sec::line-1::b04", work: "160 shares: 9,647.20" },
    ],
    "form-1040.line.12e": [
      47_976,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "Schedule A, over the standard deduction of 15,750" },
    ],
    "form-1040.line.14": [
      47_976,
      "tenforty",
      {
        cite: `${FORM_1040}2::b01`,
        work: "47,976 + 0: no section 199A dividend, nothing on Schedule 1-A",
      },
    ],
    "form-1040.line.15": [
      463_843,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "511,819 - 47,976" },
    ],
    "form-1040.line.16": [
      105_341,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: "irs-1040-inst-2025::sec::2025-tax-computation-worksheet-line-16::b02",
        work: "9,912 + 122,846 = 132,758 x 15% = 19,913.70, all under 533,400. The rest, 331,085 x 35% - 30,452.75 = 85,427. Sum 105,340.70",
      },
    ],
    "form-6251.0.line.1a_deductions_less_schedule_1a": [
      47_976,
      { cite: `${FORM_6251}i::b01`, work: "47,976 - 0" },
    ],
    "form-6251.0.line.1b_taxable_income_start": [
      463_843,
      { cite: `${FORM_6251}i::b01`, work: "511,819 - 47,976" },
    ],
    "form-6251.0.line.2a_taxes_or_standard_deduction": [
      36_454,
      { cite: `${FORM_6251}i::b01`, work: "Schedule A line 7" },
    ],
    "form-6251.0.line.2g_private_activity_bond_interest": [
      119,
      { cite: `${FORM_6251}i::b01`, work: "box 13 of Form 1099-DIV: 118.72" },
    ],
    "form-6251.0.line.2i_incentive_stock_options": [
      18_600,
      {
        cite: "irs-6251-inst-2025::sec::line-2i-exercise-of-incentive-stock-options::b02",
        work: "480 x (57.20 - 18.45), all kept",
      },
    ],
    "form-6251.0.line.4_alternative_minimum_taxable_income": [
      519_016,
      { cite: `${FORM_6251}i::b02`, work: "463,843 + 36,454 + 119 + 18,600" },
    ],
    "form-6251.0.line.5_exemption": [
      88_100,
      { cite: `${FORM_6251}ii::b01`, work: "single, not over 626,350" },
    ],
    "form-6251.0.line.6_amti_less_exemption": [
      430_916,
      { cite: `${FORM_6251}ii::b01`, work: "519,016 - 88,100" },
    ],
    "form-6251.1.line.13_qualified_dividends_gain_amount": [
      132_758,
      { cite: `${FORM_6251}iii::b01`, work: "9,912 + 122,846" },
    ],
    "form-6251.1.line.17_line_12_minus_16": [
      298_158,
      { cite: `${FORM_6251}iii::b02`, work: "430,916 - 132,758" },
    ],
    "form-6251.1.line.18_tax_on_line_17": [
      78_702,
      { cite: `${FORM_6251}iii::b02`, work: "298,158 x 28% - 4,782 = 78,702.24" },
    ],
    "form-6251.1.line.20_regular_tax_taxable_income": [
      331_085,
      { cite: `${FORM_6251}iii::b03`, work: "463,843 - 132,758" },
    ],
    "form-6251.1.line.23_amount_taxed_at_zero": [
      0,
      { cite: `${FORM_6251}iii::b03`, work: "331,085 is over 48,350" },
    ],
    "form-6251.1.line.29_line_25_minus_28": [
      202_315,
      { cite: `${FORM_6251}iii::b04`, work: "533,400 - 331,085" },
    ],
    "form-6251.1.line.31_tax_at_fifteen_percent": [
      19_914,
      { cite: `${FORM_6251}iii::b04`, work: "132,758 x 15% = 19,913.70" },
    ],
    "form-6251.1.line.38_add_lines_18_31_34_37": [
      98_616,
      { cite: `${FORM_6251}iii::b04`, work: "78,702 + 19,914" },
    ],
    "form-6251.1.line.39_tax_on_line_12": [
      115_874,
      { cite: `${FORM_6251}iii::b05`, work: "430,916 x 28% - 4,782 = 115,874.48" },
    ],
    "form-6251.0.line.7_tax_on_line_6": [
      98_616,
      { cite: `${FORM_6251}iii::b05`, work: "the smaller of 98,616 and 115,874" },
    ],
    "form-6251.0.line.9_tentative_minimum_tax": [
      98_616,
      { cite: `${FORM_6251}ii::b02`, work: "98,616 - 0" },
    ],
    "form-6251.0.line.10_regular_tax_less_credits": [
      105_341,
      { cite: `${FORM_6251}ii::b02`, work: "Form 1040 line 16" },
    ],
    "form-6251.0.line.11_amt": [
      0,
      { cite: `${FORM_6251}ii::b02`, work: "98,616 is under 105,341" },
    ],
    "form-8801.0.line.1_prior_year_form_6251_lines_1_2e": [
      329_392,
      { cite: `${FORM_8801}i::b01`, work: "2024 Form 6251: 329,392 + 0" },
    ],
    "form-8801.0.line.2_exclusion_item_adjustments_preferences": [
      10_104,
      {
        cite: "irs-8801-inst-2025::sec::line-2::b01",
        work: "2024 Form 6251 lines 2a and 2g: 10,000 + 104. The options, line 2i, are not on the list",
      },
    ],
    "form-8801.0.line.4_combine_lines_1_2_3": [
      339_496,
      { cite: `${FORM_8801}i::b01`, work: "329,392 + 10,104" },
    ],
    "form-8801.0.line.9_reduced_exemption": [
      85_700,
      { cite: `${FORM_8801}i::b01`, work: "339,496 is under 609,350" },
    ],
    "form-8801.0.line.10_amount_after_exemption": [
      253_796,
      { cite: `${FORM_8801}i::b01`, work: "339,496 - 85,700" },
    ],
    "form-8801.2.line.28_qualified_dividends_worksheet_amount": [
      16_448,
      { cite: `${FORM_8801}iii::b01`, work: "2024: 9,423 + 7,025" },
    ],
    "form-8801.2.line.32_subtract_line_31_from_27": [
      237_348,
      { cite: `${FORM_8801}iii::b02`, work: "253,796 - 16,448" },
    ],
    "form-8801.2.line.33_tax_at_26_or_28_percent": [
      61_805,
      { cite: `${FORM_8801}iii::b02`, work: "237,348 x 28% - 4,652 = 61,805.44" },
    ],
    "form-8801.2.line.35_ordinary_taxable_income": [
      312_944,
      { cite: `${FORM_8801}iii::b03`, work: "2024: 329,392 - 16,448" },
    ],
    "form-8801.3.line.46_tax_at_15_percent": [
      2467,
      { cite: `${FORM_8801}iii-2::b01`, work: "16,448 x 15% = 2,467.20" },
    ],
    "form-8801.0.line.11_tax_on_line_10": [
      64_272,
      {
        cite: `${FORM_8801}iii-2::b01`,
        work: "61,805 + 2,467, under 253,796 x 28% - 4,652 = 66,411",
      },
    ],
    "form-8801.0.line.14_prior_year_form_6251_line_10": [
      82_372,
      { cite: `${FORM_8801}i::b02`, work: "2024 Form 6251 line 10" },
    ],
    "form-8801.0.line.15_net_minimum_tax_exclusion_items": [
      0,
      {
        cite: `${FORM_8801}i::b02`,
        work: "64,272 is under 82,372: all of the 2024 minimum tax came from the options",
      },
    ],
    "form-8801.1.line.16_prior_year_tentative_minimum_tax_base": [
      41_843,
      { cite: `${FORM_8801}ii::b01`, work: "2024 Form 6251 line 11: 124,215 - 82,372" },
    ],
    "form-8801.1.line.18_line_16_minus_line_17": [
      41_843,
      { cite: `${FORM_8801}ii::b01`, work: "41,843 - 0" },
    ],
    "form-8801.1.line.21_combine_lines_18_through_20": [
      41_843,
      { cite: `${FORM_8801}ii::b01`, work: "41,843 + 0 + 0" },
    ],
    "form-8801.1.line.22_regular_tax_minus_credits": [
      105_341,
      { cite: "irs-8801-inst-2025::sec::line-22::b01", work: "Form 1040 line 16, no other credit" },
    ],
    "form-8801.1.line.23_current_year_tentative_minimum_tax": [
      98_616,
      { cite: `${FORM_8801}ii::b01`, work: "Form 6251 line 9" },
    ],
    "form-8801.1.line.24_line_22_minus_line_23": [
      6725,
      { cite: `${FORM_8801}ii::b01`, work: "105,341 - 98,616" },
    ],
    "form-8801.1.line.25_minimum_tax_credit": [
      6725,
      { cite: `${FORM_8801}ii::b01`, work: "the smaller of 41,843 and 6,725" },
    ],
    "form-8801.1.line.26_credit_carryforward_next_year": [
      35_118,
      { cite: `${FORM_8801}ii::b01`, work: "41,843 - 6,725" },
    ],
    "schedule-3.0.line.6b": [6725, { cite: `${SCHEDULE_3}i::b01`, work: "Form 8801 line 25" }],
    "schedule-3.0.line.7": [6725, { cite: `${SCHEDULE_3}i::b02`, work: "line 6b alone" }],
    "schedule-3.0.line.8": [6725, { cite: `${SCHEDULE_3}i::b02`, work: "line 7 alone" }],
    "form-1040.line.18": [
      105_341,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "105,341 + 0" },
    ],
    "form-1040.line.20": [6725, { cite: `${FORM_1040}2::b01`, work: "Schedule 3 line 8" }],
    "form-1040.line.21": [6725, { cite: `${FORM_1040}2::b01`, work: "0 + 6,725" }],
    "form-1040.line.22": [
      98_616,
      { cite: `${FORM_1040}2::b01`, work: "105,341 - 6,725: exactly the tentative minimum tax" },
    ],
    "form-8959.0.line.1_medicare_wages_tips": [
      391_226,
      { cite: `${FORM_8959}i::b01`, work: "box 5 of the W-2: 391,226.32" },
    ],
    "form-8959.0.line.4_total_medicare_wages": [
      391_226,
      { cite: `${FORM_8959}i::b01`, work: "line 1 alone" },
    ],
    "form-8959.0.line.5_filing_status_threshold_wages": [
      200_000,
      { cite: `${FORM_8959}i::b01`, work: "single" },
    ],
    "form-8959.0.line.6_excess_medicare_wages": [
      191_226,
      { cite: `${FORM_8959}i::b01`, work: "391,226 - 200,000" },
    ],
    "form-8959.0.line.7_additional_medicare_tax_wages": [
      1721,
      { cite: `${FORM_8959}i::b01`, work: "191,226 x 0.9% = 1,721.03" },
    ],
    "form-8959.0.line.18_total_additional_medicare_tax": [
      1721,
      "taxcalc",
      "policyengine",
      { cite: `${FORM_8959}iv::b01`, work: "line 7 alone" },
    ],
    "form-8959.0.line.19_medicare_tax_withheld": [
      7394,
      { cite: `${FORM_8959}v::b01`, work: "box 6: 7,393.82" },
    ],
    "form-8959.0.line.20_medicare_wages_from_line1": [
      391_226,
      { cite: `${FORM_8959}v::b01`, work: "line 1" },
    ],
    "form-8959.0.line.21_regular_medicare_tax_on_wages": [
      5673,
      { cite: `${FORM_8959}v::b01`, work: "391,226 x 1.45% = 5,672.78" },
    ],
    "form-8959.0.line.22_additional_medicare_tax_withholding_wages": [
      1721,
      { cite: `${FORM_8959}v::b01`, work: "7,394 - 5,673" },
    ],
    "form-8959.0.line.24_total_additional_medicare_tax_withholding": [
      1721,
      { cite: `${FORM_8959}v::b01`, work: "line 22 alone" },
    ],
    "form-8960.0.line.1": [
      9783,
      {
        cite: `${FORM_8960}i::b01`,
        work: "Form 1040 line 2b; the exempt 2,047 is no investment income",
      },
    ],
    "form-8960.0.line.2": [11_464, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 3b" }],
    "form-8960.0.line.5a": [122_846, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 7a" }],
    "form-8960.0.line.5d": [122_846, { cite: `${FORM_8960}i::b01`, work: "line 5a alone" }],
    "form-8960.0.line.8": [
      144_093,
      { cite: `${FORM_8960}i::b01`, work: "9,783 + 11,464 + 122,846" },
    ],
    "form-8960.0.line.12": [
      144_093,
      {
        cite: `${FORM_8960}iii::b01`,
        work: "144,093 - 0: she takes no part of the state tax against it",
      },
    ],
    "form-8960.0.line.13": [511_819, { cite: `${FORM_8960}iii::b01`, work: "Form 1040 line 11a" }],
    "form-8960.0.line.14": [200_000, { cite: `${FORM_8960}iii::b01`, work: "single" }],
    "form-8960.0.line.15": [311_819, { cite: `${FORM_8960}iii::b01`, work: "511,819 - 200,000" }],
    "form-8960.0.line.16": [
      144_093,
      { cite: `${FORM_8960}iii::b01`, work: "the smaller of 144,093 and 311,819" },
    ],
    "form-8960.0.line.17": [
      5476,
      "taxcalc",
      "policyengine",
      { cite: `${FORM_8960}iii::b01`, work: "144,093 x 3.8% = 5,475.53" },
    ],
    "schedule-2.0.line.11_additional_medicare_tax": [
      1721,
      "taxcalc",
      "policyengine",
      { cite: `${SCHEDULE_2}ii::b01`, work: "Form 8959 line 18" },
    ],
    "schedule-2.0.line.12_net_investment_income_tax": [
      5476,
      "taxcalc",
      "policyengine",
      { cite: `${SCHEDULE_2}ii::b01`, work: "Form 8960 line 17" },
    ],
    "schedule-2.1.line.21_total_other_taxes": [
      7197,
      "taxcalc",
      "tenforty",
      { cite: `${SCHEDULE_2}ii-2::b02`, work: "1,721 + 5,476" },
    ],
    "form-1040.line.23": [
      7197,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "Schedule 2 line 21" },
    ],
    "form-1040.line.24": [105_813, { cite: `${FORM_1040}2::b02`, work: "98,616 + 7,197" }],
    "form-1040.line.25a": [
      94_909,
      { cite: `${FORM_1040}2::b02`, work: "box 2 of the W-2: 94,909.08" },
    ],
    "form-1040.line.25c": [1721, { cite: `${FORM_8959}v::b01`, work: "Form 8959 line 24" }],
    "form-1040.line.25d": [
      96_630,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "94,909 + 1,721" },
    ],
    "form-1040.line.33": [
      96_630,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25d alone" },
    ],
    "form-1040.line.37": [9183, { cite: `${FORM_1040}2::b03`, work: "105,813 - 96,630" }],
    "schedule-ca.2.line.b10_federal": [
      511_819,
      "tenforty",
      { cite: `${SCHEDULE_CA}i::b05`, work: "as Form 1040 line 9" },
    ],
    "schedule-ca.3.line.c27_federal": [
      511_819,
      "tenforty",
      { cite: `${SCHEDULE_CA}i::b08`, work: "as Form 1040 line 11a" },
    ],
    "schedule-ca.4.page2.taxes_5a_federal": [
      47_053,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 5a" },
    ],
    "schedule-ca.4.page2.taxes_5a_subtractions": [
      47_053,
      {
        cite: `${SCHEDULE_CA_TEXT}line-5a-state-and-local-taxes::b01`,
        work: "all of it is state income tax and SDI",
      },
    ],
    "schedule-ca.4.page2.taxes_5c_federal": [
      298,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 5c" },
    ],
    "schedule-ca.4.page2.taxes_5d_federal": [
      47_351,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii::b01`, work: "47,053 + 298" },
    ],
    "schedule-ca.4.page2.taxes_5e_federal": [
      36_454,
      {
        cite: `${SCHEDULE_CA_TEXT}line-1-through-line-16::b01`,
        work: "the same amount as on Schedule A line 5e",
      },
    ],
    "schedule-ca.4.page2.taxes_5e_subtractions": [
      47_053,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5a, column B" },
    ],
    "schedule-ca.4.page2.taxes_5e_additions": [
      10_897,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "47,351 - 36,454" },
    ],
    "schedule-ca.4.page2.taxes_7_federal": [
      36_454,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5e" },
    ],
    "schedule-ca.4.page2.taxes_7_subtractions": [
      47_053,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5e" },
    ],
    "schedule-ca.4.page2.taxes_7_additions": [
      10_897,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5e" },
    ],
    "schedule-ca.5.page2.charity_11_federal": [
      1875,
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "Schedule A line 11" },
    ],
    "schedule-ca.5.page2.charity_12_federal": [
      9647,
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "Schedule A line 12" },
    ],
    "schedule-ca.5.page2.charity_14_federal": [
      11_522,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "1,875 + 9,647" },
    ],
    "schedule-ca.5.page2.total_itemized_17_federal": [
      47_976,
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "36,454 + 11,522" },
    ],
    "schedule-ca.5.page2.total_itemized_17_subtractions": [
      47_053,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "line 7" },
    ],
    "schedule-ca.5.page2.total_itemized_17_additions": [
      10_897,
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "line 7" },
    ],
    "schedule-ca.5.page2.total_itemized_18_combined": [
      11_820,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "47,976 - 47,053 + 10,897 = 298 + 11,522" },
    ],
    "schedule-ca.5.page2.total_itemized_26": [
      11_820,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b02`, work: "11,820 + 0" },
    ],
    "schedule-ca.5.page2.total_itemized_28": [
      11_820,
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_CA}ii-2::b02`, work: "11,820 + 0" },
    ],
    "schedule-ca.5.page2.total_itemized_29": [
      2364,
      "tenforty",
      "policyengine",
      {
        cite: `${SCHEDULE_CA_TEXT}itemized-deductions-worksheet::b01`,
        work: "6% x (511,819 - 252,203) = 15,577 is over 80% x 11,820 = 9,456: 11,820 - 9,456",
      },
    ],
    "schedule-ca.5.page2.total_itemized_30_standard_or_itemized": [
      5706,
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_CA}ii-2::b02`, work: "the larger of 2,364 and 5,706" },
    ],
    "form-540.line.12_state_wages": [
      367_726,
      { cite: `${FORM_540}2::b01`, work: "box 16 of the W-2: 367,726.32" },
    ],
    "form-540.line.13_federal_agi": [
      511_819,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b01`, work: "Form 1040 line 11b" },
    ],
    "form-540.line.17_ca_agi": [
      511_819,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "no difference: the fund holds California bonds only" },
    ],
    "form-540.line.18_deductions": [
      5706,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b01`, work: "Schedule CA line 30" },
    ],
    "form-540.line.19_taxable_income": [
      506_113,
      "tenforty",
      { cite: `${FORM_540}2::b02`, work: "511,819 - 5,706" },
    ],
    "form-540.line.31_tax_amount": [
      45_457,
      "tenforty",
      {
        cite: "ca-540nr-booklet-2025::sec::schedule-x::b01",
        work: "38,638.27 + 11.3% x (506,113 - 445,771) = 45,456.92",
      },
    ],
    "form-540.line.32_exemption_credits": [
      0,
      {
        cite: "ca-540-inst-2025::sec::agi-limitation-worksheet::b01",
        work: "259,616 / 2,500 is 104 steps of 6: 624, more than her 153",
      },
    ],
    "form-540.line.35_total_tax_after_credits": [
      45_457,
      "tenforty",
      { cite: `${FORM_540}2::b02`, work: "45,457 - 0" },
    ],
    "schedule-p.0.line.1_standard_deduction": [
      5706,
      { cite: `${SCHEDULE_P}i::b01`, work: "Form 540 line 18" },
    ],
    "schedule-p.0.line.10_iso_cqso": [
      18_600,
      { cite: `${SCHEDULE_P}i::b01`, work: "480 x (57.20 - 18.45)" },
    ],
    "schedule-p.0.line.14_total_adjustments_preferences": [
      24_306,
      { cite: `${SCHEDULE_P}i::b02`, work: "5,706 + 18,600" },
    ],
    "schedule-p.0.line.15_taxable_income": [
      506_113,
      { cite: `${SCHEDULE_P}i::b02`, work: "Form 540 line 19" },
    ],
    "schedule-p.1.line.21_alternative_minimum_taxable_income": [
      530_419,
      { cite: `${SCHEDULE_P}i::b03`, work: "24,306 + 506,113" },
    ],
    "schedule-p.1.line.22_exemption_amount": [
      47_096,
      {
        cite: "ca-540-sched-p-inst-2025::sec::exemption-worksheet::b01",
        work: "92,749 - 25% x (530,419 - 347,808) = 92,749 - 45,653",
      },
    ],
    "schedule-p.1.line.23_amti_less_exemption": [
      483_323,
      { cite: `${SCHEDULE_P}ii::b01`, work: "530,419 - 47,096" },
    ],
    "schedule-p.1.line.24_tentative_minimum_tax": [
      33_833,
      { cite: `${SCHEDULE_P}ii::b01`, work: "483,323 x 7% = 33,832.61" },
    ],
    "schedule-p.1.line.25_regular_tax_before_credits": [
      45_457,
      { cite: `${SCHEDULE_P}ii::b01`, work: "Form 540 line 31" },
    ],
    "schedule-p.1.line.26_alternative_minimum_tax": [
      0,
      { cite: `${SCHEDULE_P}ii::b01`, work: "33,833 is under 45,457" },
    ],
    "schedule-p.1.part3.1_tax_from_form_540_line_35": [
      45_457,
      { cite: `${SCHEDULE_P}iii::b01`, work: "Form 540 line 35" },
    ],
    "schedule-p.1.part3.2_tentative_minimum_tax": [
      33_833,
      { cite: `${SCHEDULE_P}iii::b01`, work: "line 24" },
    ],
    "schedule-p.1.part3.3_excess_tax_offset_by_credits_col_c": [
      11_624,
      { cite: `${SCHEDULE_P}iii::b01`, work: "45,457 - 33,833" },
    ],
    "schedule-p.2.part3.10_prior_year_amt_credit_amount_col_a": [
      8571,
      {
        cite: "ca-3510-inst-2025::sec::specific-line-instructions::b04",
        work: "form FTB 3510 line 32",
      },
    ],
    "schedule-p.2.part3.10_prior_year_amt_credit_used_col_b": [
      8571,
      { cite: `${FORM_3510}ii::b01`, work: "form FTB 3510 line 38" },
    ],
    "schedule-p.2.part3.10_prior_year_amt_tax_balance_col_c": [
      3053,
      { cite: `${SCHEDULE_P}iii::b02`, work: "11,624 - 8,571" },
    ],
    "form-3510.0.line.1_prior_year_schedule_p_amounts": [
      343_702,
      { cite: `${FORM_3510}i::b01`, work: "2024 Schedule P line 15; lines 16 to 18 are blank" },
    ],
    "form-3510.0.line.2_exclusion_adjustments_preferences": [
      5540,
      {
        cite: "ca-3510-inst-2025::sec::specific-line-instructions::b01",
        work: "2024 Schedule P line 1, the standard deduction",
      },
    ],
    "form-3510.0.line.4_combine_lines_1_through_3": [
      349_242,
      { cite: `${FORM_3510}i::b01`, work: "343,702 + 5,540" },
    ],
    "form-3510.0.line.5_exemption_worksheet_line_1": [
      90_048,
      {
        cite: `${FORM_3510}i::b01`,
        work: "2024 Schedule P (540) instructions, Exemption Worksheet line 1, single",
      },
    ],
    "form-3510.0.line.6_exemption_worksheet_line_3": [
      337_678,
      { cite: `${FORM_3510}i::b01`, work: "the same worksheet, line 3" },
    ],
    "form-3510.0.line.8_exemption_phaseout_amount": [
      2891,
      { cite: `${FORM_3510}i::b01`, work: "25% x (349,242 - 337,678) = 25% x 11,564" },
    ],
    "form-3510.0.line.9_exemption_after_phaseout": [
      87_157,
      { cite: `${FORM_3510}i::b02`, work: "90,048 - 2,891" },
    ],
    "form-3510.0.line.10_line_4_minus_line_9": [
      262_085,
      { cite: `${FORM_3510}i::b02`, work: "349,242 - 87,157" },
    ],
    "form-3510.0.line.11_tentative_minimum_tax_exclusions": [
      18_346,
      { cite: `${FORM_3510}i::b02`, work: "262,085 x 7% = 18,345.95" },
    ],
    "form-3510.0.line.12_regular_tax_before_credits": [
      28_507,
      { cite: `${FORM_3510}i::b02`, work: "2024 Schedule P line 25" },
    ],
    "form-3510.0.line.13_net_amt_on_exclusions": [
      0,
      { cite: `${FORM_3510}i::b02`, work: "18,346 is under 28,507" },
    ],
    "form-3510.0.line.28_prior_year_amt": [
      8571,
      { cite: `${FORM_3510}ii::b01`, work: "2024 Schedule P line 26: 37,078 - 28,507" },
    ],
    "form-3510.0.line.32_combine_lines_30_and_31": [
      8571,
      { cite: `${FORM_3510}ii::b01`, work: "8,571 - 0 + 0" },
    ],
    "form-3510.0.line.33_current_year_regular_tax": [
      45_457,
      { cite: `${FORM_3510}ii::b01`, work: "Form 540 line 31" },
    ],
    "form-3510.0.line.36_current_year_tentative_minimum_tax": [
      33_833,
      { cite: `${FORM_3510}ii::b01`, work: "Schedule P line 24" },
    ],
    "form-3510.0.line.37_line_35_minus_line_36": [
      11_624,
      { cite: `${FORM_3510}ii::b01`, work: "45,457 - 0 - 33,833" },
    ],
    "form-3510.0.line.38_prior_year_amt_credit": [
      8571,
      { cite: `${FORM_3510}ii::b01`, work: "the smaller of 8,571 and 11,624" },
    ],
    "form-3510.0.line.39_amt_credit_carryover_to_2026": [
      0,
      { cite: `${FORM_3510}ii::b01`, work: "8,571 - 8,571" },
    ],
    "form-540.line.43_credit_amount": [
      8571,
      { cite: "ca-540-face-2025::sec::face-page-2::b02", work: "code 188: form FTB 3510 line 38" },
    ],
    "form-540.line.47_total_credits": [8571, { cite: `${FORM_540}3::b01`, work: "line 43 alone" }],
    "form-540.line.48_tax_after_credits": [
      36_886,
      { cite: `${FORM_540}3::b01`, work: "45,457 - 8,571" },
    ],
    "form-540.line.64_total_tax": [36_886, { cite: `${FORM_540}3::b01`, work: "36,886 + 0" }],
    "form-540.line.71_ca_income_tax_withheld": [
      33_884,
      { cite: `${FORM_540}3::b01`, work: "box 17 of the W-2: 33,884.40" },
    ],
    "form-540.line.78_total_payments": [
      33_884,
      "tenforty",
      { cite: `${FORM_540}3::b01`, work: "line 71 alone" },
    ],
    "form-540.line.91_use_tax": [86, { cite: `${FORM_540}3::b01`, work: "her answer" }],
    "form-540.line.93_payments_balance": [
      33_798,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "33,884 - 86" },
    ],
    "form-540.line.95_payments_after_isr_penalty": [
      33_798,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "33,798 - 0: covered all year" },
    ],
    "form-540.line.100_tax_due": [3088, { cite: `${FORM_540}4::b01`, work: "36,886 - 33,798" }],
    "form-540.line.111_amount_you_owe": [
      3088,
      { cite: `${FORM_540}5::b01`, work: "line 100 alone" },
    ],
    "form-540.line.114_total_amount_due": [3088, { cite: `${FORM_540}5::b01`, work: "3,088 + 0" }],
  },
};
