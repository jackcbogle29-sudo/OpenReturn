import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree.
 * { cite, work } is a hand calculation from the text it names. A line that adds
 * or subtracts other lines takes them in whole dollars, as the form prints them.
 * No outside calculator reads kroner or works out Form 1116: the interest and
 * the foreign tax credit were worked by hand and given to them.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const INSTRUCTIONS = "irs-1040-inst-2025::sec::";
const SCHEDULE_2 = "irs-1040s2-face-2025::sec::face-part-";
const SCHEDULE_3 = "irs-1040s3-face-2025::sec::face-part-i::b0";
const SCHEDULE_B = "irs-1040sb-face-2025::sec::face-part-";
const SCHEDULE_D = "irs-1040sd-face-2025::sec::face-part-";
const SCHEDULE_8812 = "irs-1040s8-face-2025::sec::face-part-i::b0";
const FORM_1116 = "irs-1116-face-2025::sec::face-part-";
const FORM_1116_INSTRUCTIONS = "irs-1116-inst-2025::sec::";
const FORM_2441 = "irs-2441-face-2025::sec::face-part-";
const FORM_8938 = "irs-8938-face-2025::sec::face-part-";
const FORM_8949 = "irs-8949-face-2025::sec::face-part-";
const FORM_8959 = "irs-8959-face-2025::sec::face-part-";
const FORM_8960 = "irs-8960-face-2025::sec::face-part-";

export const expected: FamilyExpected = {
  /*
   * Schedule B: over $1,500 of interest, over $1,500 of dividends, and an
   * account in Norway (Part III). Schedule D and Form 8949: two sales and the
   * funds' capital gain distributions. The basis of both sales was reported and
   * nothing adjusts it, so Form 8949 is there only because the engine always
   * lists sales on it (lines 1a and 8a of Schedule D would do).
   * Form 1116: $418 of foreign tax is under $600, but not "all the income ... [was]
   * reported to you on a qualified payee statement": the bank in Norway sends
   * none (irs-1116-inst-2025::sec::publications-see-pub-514-foreign-tax-credit-for::b01).
   * Form 8938: "more than $100,000 on the last day of the tax year"
   * (irs-8938-inst-2025::sec::types-of-reporting-thresholds::b01).
   * Form 2441: child care, and $5,000 of benefits in box 10. Schedule 3 for
   * these two credits. Schedule 8812: two children under 17. Schedule 2 for Form
   * 8959 (box 5 of both is over $250,000) and Form 8960 (AGI over $250,000).
   * No Schedule H: the nanny left in 2024. No Schedule 1: each kind of income
   * has a line of its own. No Schedule A: a house with no mortgage. No Form
   * 8995: no dividend is a section 199A dividend.
   */
  files: [
    "form-1040",
    "schedule-2",
    "schedule-3",
    "schedule-b",
    "schedule-d",
    "schedule-8812",
    "form-1116",
    "form-2441",
    "form-8938",
    "form-8949",
    "form-8959",
    "form-8960",
  ],
  lines: {
    /*
     * Interest: a dollar was 10.0816 kroner on December 31, 2025, the day the bank in Bergen paid
     * it (Federal Reserve, H.10): 38,662.15 / 10.0816 = 3,834.92.
     */
    "schedule-b.0.line.2_total_interest": [
      3979,
      { cite: `${SCHEDULE_B}i::b01`, work: "143.92 + 3,834.92 = 3,978.84" },
    ],
    "schedule-b.0.line.4_taxable_interest": [3979, { cite: `${SCHEDULE_B}i::b01`, work: "line 2" }],
    "schedule-b.0.line.6_total_ordinary_dividends": [
      9413,
      { cite: `${SCHEDULE_B}ii::b01`, work: "one payer: 9,412.66" },
    ],
    /* Both sales are on Form 1099-B with the basis reported and nothing to adjust. */
    "form-8949.0.part1.totals_proceeds": [6795, { cite: `${FORM_8949}i::b02`, work: "6,795.30" }],
    "form-8949.0.part1.totals_cost_basis": [8000, { cite: `${FORM_8949}i::b02`, work: "8,000.00" }],
    "form-8949.0.part1.totals_gain_loss": [
      -1205,
      { cite: `${FORM_8949}i::b02`, work: "6,795 - 8,000: held from February 14 to April 9" },
    ],
    "form-8949.1.part2.totals_proceeds": [
      26_584,
      { cite: `${FORM_8949}ii::b02`, work: "26,584.49" },
    ],
    "form-8949.1.part2.totals_cost_basis": [
      16_755,
      { cite: `${FORM_8949}ii::b02`, work: "16,755.12" },
    ],
    "form-8949.1.part2.totals_gain_loss": [
      9829,
      { cite: `${FORM_8949}ii::b02`, work: "26,584 - 16,755: held since 2016" },
    ],
    "schedule-d.0.line.1b_gain_loss": [
      -1205,
      { cite: `${SCHEDULE_D}i::b01`, work: "Form 8949, Part I, box A" },
    ],
    "schedule-d.0.line.7_net_short_term_gain_loss": [
      -1205,
      "tenforty",
      { cite: `${SCHEDULE_D}i::b02`, work: "line 1b alone" },
    ],
    "schedule-d.0.line.8b_gain_loss": [
      9829,
      { cite: `${SCHEDULE_D}ii::b01`, work: "Form 8949, Part II, box D" },
    ],
    "schedule-d.0.line.13_capital_gain_distributions": [
      2904,
      { cite: `${SCHEDULE_D}ii::b02`, work: "box 2a: 2,904.15" },
    ],
    "schedule-d.0.line.15_net_long_term_gain_loss": [
      12_733,
      "tenforty",
      { cite: `${SCHEDULE_D}ii::b02`, work: "9,829 + 2,904" },
    ],
    "schedule-d.1.line.16_combined_gain_loss": [
      11_528,
      "tenforty",
      { cite: `${SCHEDULE_D}iii::b01`, work: "-1,205 + 12,733" },
    ],
    /* Form 1040, to the tax. */
    "form-1040.line.1a": [
      354_553,
      { cite: `${INSTRUCTIONS}line-1a::b01`, work: "213,000.60 + 141,552.41 = 354,553.01" },
    ],
    "form-1040.line.1z": [
      354_553,
      "tenforty",
      {
        cite: `${FORM_1040}1::b04`,
        work: "line 1a alone: the benefits of box 10 are not taxed (Form 2441 line 26)",
      },
    ],
    "form-1040.line.2b": [3979, { cite: `${INSTRUCTIONS}line-2b::b01`, work: "Schedule B line 4" }],
    "form-1040.line.3a": [7208, { cite: `${INSTRUCTIONS}line-3a::b01`, work: "box 1b: 7,208.31" }],
    "form-1040.line.3b": [9413, { cite: `${INSTRUCTIONS}line-3b::b01`, work: "box 1a: 9,412.66" }],
    "form-1040.line.7a": [
      11_528,
      "taxcalc",
      "tenforty",
      { cite: `${SCHEDULE_D}iii::b01`, work: "Schedule D line 16" },
    ],
    "form-1040.line.9": [
      379_473,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "354,553 + 3,979 + 9,413 + 11,528" },
    ],
    "form-1040.line.11a": [
      379_473,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}1::b04`, work: "line 9; nothing to take off" },
    ],
    "form-1040.line.11b": [
      379_473,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "line 11a" },
    ],
    "form-1040.line.12e": [
      31_500,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "married filing jointly, both under 65: 31,500" },
    ],
    "form-1040.line.14": [
      31_500,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "line 12e alone" },
    ],
    "form-1040.line.15": [
      347_973,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "379,473 - 31,500" },
    ],
    /*
     * Qualified Dividends and Capital Gain Tax Worksheet: 4 = 7,208 + 11,528 = 18,736; 5 = 347,973
     * - 18,736 = 329,237; 9 = 0, as line 5 is over 96,700; 17 = 18,736, all of it under 600,050;
     * 18 = 18,736 x 15% = 2,810.40; 22 = 329,237 x 24% - 14,306 = 64,710.88; 24 = 347,973 x 24% -
     * 14,306 = 69,207.52. The tax is the smaller of 23 and 24.
     */
    "form-1040.line.16": [
      67_521,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: `${INSTRUCTIONS}qualified-dividends-and-capital-gain-tax-worksheet-line-16::b04`,
        work: "2,810 + 64,711 = 67,521, under 69,208; line 22 by the row over 206,700 to 394,600 of Section B",
      },
    ],
    "form-1040.line.18": [
      67_521,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "line 16; no Schedule 2 line 3" },
    ],
    /*
     * Form 1116, passive income. Column A is the funds: "Total all income ... passed through from
     * the mutual fund ... in a single column", and "Enter RIC". Column B is Norway. Nothing is
     * adjusted for the rates on dividends: worksheet line 5, 329,237, is not over 394,600, and
     * 3,011.44 of foreign qualified dividends is under 20,000 (schedule-d-filers::b02). So line 18
     * is the taxable income. The ratios have four decimal places.
     */
    "form-1116.0.line.1a_gross_foreign_income_col_a": [
      4127,
      {
        cite: `${FORM_1116_INSTRUCTIONS}specific-instructions::b02`,
        work: "the supplement of Stonequay: 4,126.80",
      },
    ],
    "form-1116.0.line.1a_gross_foreign_income_col_b": [
      3835,
      { cite: `${FORM_1116}i::b01`, work: "the bank in Bergen: 3,834.92" },
    ],
    "form-1116.0.line.1a_gross_foreign_income_total": [
      7962,
      { cite: `${FORM_1116}i::b01`, work: "4,127 + 3,835" },
    ],
    "form-1116.0.line.3a_itemized_or_standard_deduction_col_a": [
      31_500,
      { cite: `${FORM_1116_INSTRUCTIONS}line-3a::b01`, work: '"enter your standard deduction"' },
    ],
    "form-1116.0.line.3a_itemized_or_standard_deduction_col_b": [
      31_500,
      { cite: `${FORM_1116_INSTRUCTIONS}line-3a::b01`, work: '"enter your standard deduction"' },
    ],
    "form-1116.0.line.3c_add_lines_3a_3b_col_a": [
      31_500,
      { cite: `${FORM_1116}i::b01`, work: "31,500 + 0" },
    ],
    "form-1116.0.line.3c_add_lines_3a_3b_col_b": [
      31_500,
      { cite: `${FORM_1116}i::b01`, work: "31,500 + 0" },
    ],
    "form-1116.0.line.3d_gross_foreign_source_income_col_a": [
      4127,
      { cite: `${FORM_1116_INSTRUCTIONS}line-3d::b01`, work: "line 1a" },
    ],
    "form-1116.0.line.3d_gross_foreign_source_income_col_b": [
      3835,
      { cite: `${FORM_1116_INSTRUCTIONS}line-3d::b01`, work: "line 1a" },
    ],
    "form-1116.0.line.3e_gross_income_all_sources_col_a": [
      380_678,
      {
        cite: `${FORM_1116_INSTRUCTIONS}line-3e::b01`,
        work: "354,553 + 3,979 + 9,413 + 12,733 of gains: a loss is no gross income",
      },
    ],
    "form-1116.0.line.3e_gross_income_all_sources_col_b": [
      380_678,
      {
        cite: `${FORM_1116_INSTRUCTIONS}line-3e::b01`,
        work: '"the same amount on line 3e for each column"',
      },
    ],
    "form-1116.0.line.3g_multiply_3c_by_3f_col_a": [
      340,
      {
        cite: `${FORM_1116_INSTRUCTIONS}line-3f::b01`,
        work: "4,127 / 380,678 = 0.0108; 31,500 x 0.0108 = 340.20",
      },
    ],
    "form-1116.0.line.3g_multiply_3c_by_3f_col_b": [
      318,
      {
        cite: `${FORM_1116_INSTRUCTIONS}line-3f::b01`,
        work: "3,835 / 380,678 = 0.0101; 31,500 x 0.0101 = 318.15",
      },
    ],
    "form-1116.0.line.6_total_deductions_and_losses_total": [
      658,
      { cite: `${FORM_1116}i::b02`, work: "340 + 318" },
    ],
    "form-1116.0.line.7_net_foreign_source_income": [
      7304,
      { cite: `${FORM_1116}i::b02`, work: "7,962 - 658" },
    ],
    "form-1116.0.line.8_total_foreign_taxes_paid": [
      418,
      { cite: `${FORM_1116}ii::b01`, work: "box 7 of the funds: 418.27. Norway took nothing" },
    ],
    "form-1116.1.line.9_foreign_taxes_from_line_8": [
      418,
      { cite: `${FORM_1116}iii::b01`, work: "line 8" },
    ],
    "form-1116.1.line.11_add_lines_9_10": [
      418,
      { cite: `${FORM_1116}iii::b01`, work: "418 + 0: nothing carried over" },
    ],
    "form-1116.1.line.14_foreign_taxes_available_for_credit": [
      418,
      { cite: `${FORM_1116}iii::b01`, work: "418 - 0" },
    ],
    "form-1116.1.line.15_foreign_taxable_income_from_line_7": [
      7304,
      { cite: `${FORM_1116}iii::b01`, work: "line 7" },
    ],
    "form-1116.1.line.17_net_foreign_source_taxable_income": [
      7304,
      { cite: `${FORM_1116}iii::b01`, work: "7,304 + 0" },
    ],
    "form-1116.1.line.18_taxable_income_all_sources": [
      347_973,
      { cite: `${FORM_1116}iii::b02`, work: "379,473 - 31,500" },
    ],
    "form-1116.1.line.20_tax_before_credits": [
      67_521,
      { cite: `${FORM_1116}iii::b02`, work: "Form 1040 line 16" },
    ],
    "form-1116.1.line.24_smaller_of_line_14_or_23": [
      418,
      { cite: `${FORM_1116}iii::b02`, work: "418, far under 67,521 x 7,304 / 347,973 = 1,417" },
    ],
    "form-1116.1.line.27_credit_passive_category_income": [
      418,
      { cite: `${FORM_1116}iv::b01`, work: "line 24" },
    ],
    "form-1116.1.line.32_add_lines_25_through_31": [
      418,
      { cite: `${FORM_1116}iv::b01`, work: "line 27 alone" },
    ],
    "form-1116.1.line.33_smaller_of_line_20_or_32": [
      418,
      { cite: `${FORM_1116}iv::b01`, work: "the smaller of 67,521 and 418" },
    ],
    "form-1116.1.line.35_foreign_tax_credit": [
      418,
      { cite: `${FORM_1116}iv::b01`, work: "418 - 0" },
    ],
    /*
     * Form 2441. $5,000 of the $8,250 was paid from his plan (box 10), all of it free of tax. Two
     * children raise the limit to $6,000, so $1,000 is left for the credit.
     */
    "form-2441.0.line.1_row_1_amount_paid": [
      8250,
      { cite: `${FORM_2441}i::b01`, work: "the after-school house, for both children" },
    ],
    "form-2441.1.line.12_benefits_received": [
      5000,
      { cite: `${FORM_2441}iii::b01`, work: "box 10 of his Form W-2" },
    ],
    "form-2441.1.line.15_combined_benefits": [
      5000,
      { cite: `${FORM_2441}iii::b01`, work: "5,000 + 0 - 0" },
    ],
    "form-2441.1.line.16_qualified_expenses": [
      8250,
      { cite: `${FORM_2441}iii::b01`, work: "4,310 + 3,940" },
    ],
    "form-2441.1.line.17_smaller_line_15_16": [
      5000,
      { cite: `${FORM_2441}iii::b01`, work: "the smaller of 5,000 and 8,250" },
    ],
    "form-2441.1.line.18_earned_income": [
      213_001,
      { cite: `${FORM_2441}iii::b01`, work: "her wages: 213,000.60" },
    ],
    "form-2441.1.line.19_spouse_earned_income": [
      141_552,
      { cite: `${FORM_2441}iii::b01`, work: "his wages: 141,552.41" },
    ],
    "form-2441.1.line.20_smallest_line_17_19": [
      5000,
      { cite: `${FORM_2441}iii::b02`, work: "the smallest is line 17" },
    ],
    "form-2441.1.line.21_maximum_exclusion": [
      5000,
      { cite: `${FORM_2441}iii::b02`, work: "5,000" },
    ],
    "form-2441.1.line.23_line_15_minus_22": [
      5000,
      { cite: `${FORM_2441}iii::b02`, work: "5,000 - 0" },
    ],
    "form-2441.1.line.25_excluded_benefits": [
      5000,
      { cite: `${FORM_2441}iii::b02`, work: "the smaller of 5,000 and 5,000" },
    ],
    "form-2441.1.line.26_taxable_benefits": [
      0,
      { cite: `${FORM_2441}iii::b02`, work: "5,000 - 5,000: nothing goes to Form 1040 line 1e" },
    ],
    "form-2441.1.line.27_expense_limit": [
      6000,
      { cite: `${FORM_2441}iii::b02`, work: "two qualifying persons: 6,000" },
    ],
    "form-2441.1.line.28_add_lines_24_25": [
      5000,
      { cite: `${FORM_2441}iii::b02`, work: "0 + 5,000" },
    ],
    "form-2441.1.line.29_line_27_minus_28": [
      1000,
      { cite: `${FORM_2441}iii::b03`, work: "6,000 - 5,000" },
    ],
    "form-2441.0.line.2_row_1_expenses": [
      1810,
      { cite: "irs-2441-inst-2025::sec::line-2::b03", work: "Linnea: 4,310 - 2,500 from the plan" },
    ],
    "form-2441.0.line.2_row_2_expenses": [
      1440,
      { cite: "irs-2441-inst-2025::sec::line-2::b03", work: "Tobias: 3,940 - 2,500 from the plan" },
    ],
    "form-2441.1.line.30_line_2_col_d_total": [
      3250,
      {
        cite: `${FORM_2441}iii::b03`,
        work: "8,250 - 5,000: column (d) leaves out the benefits of line 28",
      },
    ],
    "form-2441.1.line.31_smaller_line_29_30": [
      1000,
      { cite: `${FORM_2441}iii::b03`, work: "the smaller of 1,000 and 3,250" },
    ],
    "form-2441.0.line.3_qualified_expenses_total": [
      1000,
      { cite: `${FORM_2441}ii::b01`, work: "line 31" },
    ],
    "form-2441.0.line.4_earned_income": [
      213_001,
      { cite: `${FORM_2441}ii::b01`, work: "her wages" },
    ],
    "form-2441.0.line.5_spouse_earned_income": [
      141_552,
      { cite: `${FORM_2441}ii::b01`, work: "his wages" },
    ],
    "form-2441.0.line.6_smallest_of_3_4_5": [1000, { cite: `${FORM_2441}ii::b01`, work: "line 3" }],
    "form-2441.0.line.7_agi": [
      379_473,
      { cite: `${FORM_2441}ii::b01`, work: "Form 1040 line 11b" },
    ],
    "form-2441.0.line.9a_line_6_times_line_8": [
      200,
      { cite: `${FORM_2441}ii::b02`, work: "over 43,000: 1,000 x 0.20" },
    ],
    "form-2441.0.line.9c_add_9a_9b": [
      200,
      "policyengine",
      { cite: `${FORM_2441}ii::b02`, work: "200 + 0" },
    ],
    "form-2441.0.line.10_tax_liability_limit": [
      67_103,
      { cite: "irs-2441-inst-2025::sec::line-10::b01", work: "67,521 - 418 of foreign tax credit" },
    ],
    "form-2441.0.line.11_dependent_care_credit": [
      200,
      "taxcalc",
      "policyengine",
      { cite: `${FORM_2441}ii::b02`, work: "the smaller of 200 and 67,103" },
    ],
    "schedule-3.0.line.1": [418, { cite: `${SCHEDULE_3}1`, work: "Form 1116 line 35" }],
    "schedule-3.0.line.2": [200, "taxcalc", { cite: `${SCHEDULE_3}1`, work: "Form 2441 line 11" }],
    "schedule-3.0.line.8": [618, "tenforty", { cite: `${SCHEDULE_3}2`, work: "418 + 200" }],
    /* Schedule 8812: Linnea is 9 and Tobias is 6. */
    "schedule-8812.0.line.1_form_1040_line_11a": [
      379_473,
      { cite: `${SCHEDULE_8812}1`, work: "Form 1040 line 11a" },
    ],
    "schedule-8812.0.line.3_modified_agi": [
      379_473,
      { cite: `${SCHEDULE_8812}1`, work: "379,473 + 0" },
    ],
    "schedule-8812.0.line.4_qualifying_children_under_17": [
      2,
      { cite: `${SCHEDULE_8812}1`, work: "born in 2016 and 2019" },
    ],
    "schedule-8812.0.line.5_qualifying_children_times_2200": [
      4400,
      { cite: `${SCHEDULE_8812}1`, work: "2 x 2,200" },
    ],
    "schedule-8812.0.line.8_total_credit_before_limit": [
      4400,
      { cite: `${SCHEDULE_8812}1`, work: "4,400 + 0" },
    ],
    "schedule-8812.0.line.9_filing_status_threshold": [
      400_000,
      { cite: `${SCHEDULE_8812}1`, work: "married filing jointly: 400,000" },
    ],
    "schedule-8812.0.line.12_credit_after_phaseout": [
      4400,
      "taxcalc",
      "policyengine",
      { cite: `${SCHEDULE_8812}2`, work: "4,400 - 0: 379,473 is under 400,000" },
    ],
    "schedule-8812.0.line.13_credit_limit_worksheet_a": [
      66_903,
      { cite: `${SCHEDULE_8812}2`, work: "67,521 - 618 of Schedule 3" },
    ],
    "schedule-8812.0.line.14_child_tax_credit_and_other_dependents": [
      4400,
      "taxcalc",
      { cite: `${SCHEDULE_8812}2`, work: "the smaller of 4,400 and 66,903" },
    ],
    "form-1040.line.19": [
      4400,
      "taxcalc",
      { cite: `${FORM_1040}2::b01`, work: "Schedule 8812 line 14" },
    ],
    "form-1040.line.20": [
      618,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "Schedule 3 line 8" },
    ],
    "form-1040.line.21": [
      5018,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "4,400 + 618" },
    ],
    "form-1040.line.22": [
      62_503,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "67,521 - 5,018" },
    ],
    /*
     * Form 8959: the wages of both are over $250,000, and her employer alone withheld the extra
     * 0.9%.
     */
    "form-8959.0.line.1_medicare_wages_tips": [
      389_107,
      { cite: `${FORM_8959}i::b01`, work: "box 5: 236,500.60 + 152,606.72 = 389,107.32" },
    ],
    "form-8959.0.line.4_total_medicare_wages": [
      389_107,
      { cite: `${FORM_8959}i::b01`, work: "line 1 alone" },
    ],
    "form-8959.0.line.5_filing_status_threshold_wages": [
      250_000,
      { cite: `${FORM_8959}i::b01`, work: "married filing jointly: 250,000" },
    ],
    "form-8959.0.line.6_excess_medicare_wages": [
      139_107,
      { cite: `${FORM_8959}i::b01`, work: "389,107 - 250,000" },
    ],
    "form-8959.0.line.7_additional_medicare_tax_wages": [
      1252,
      { cite: `${FORM_8959}i::b01`, work: "139,107 x 0.9% = 1,251.96" },
    ],
    "form-8959.0.line.18_total_additional_medicare_tax": [
      1252,
      "taxcalc",
      "policyengine",
      { cite: `${FORM_8959}iv::b01`, work: "line 7 alone" },
    ],
    "form-8959.0.line.19_medicare_tax_withheld": [
      5971,
      { cite: `${FORM_8959}v::b01`, work: "box 6: 3,757.76 + 2,212.80 = 5,970.56" },
    ],
    "form-8959.0.line.20_medicare_wages_from_line1": [
      389_107,
      { cite: `${FORM_8959}v::b01`, work: "line 1" },
    ],
    "form-8959.0.line.21_regular_medicare_tax_on_wages": [
      5642,
      { cite: `${FORM_8959}v::b01`, work: "389,107 x 1.45% = 5,642.05" },
    ],
    "form-8959.0.line.22_additional_medicare_tax_withholding_wages": [
      329,
      { cite: `${FORM_8959}v::b01`, work: "5,971 - 5,642" },
    ],
    "form-8959.0.line.24_total_additional_medicare_tax_withholding": [
      329,
      { cite: `${FORM_8959}v::b01`, work: "line 22 alone" },
    ],
    /*
     * Form 8960: all of the interest, dividends and gains, with those from abroad, against the
     * income over $250,000.
     */
    "form-8960.0.line.1": [3979, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 2b" }],
    "form-8960.0.line.2": [9413, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 3b" }],
    "form-8960.0.line.5a": [11_528, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 7a" }],
    "form-8960.0.line.5d": [11_528, { cite: `${FORM_8960}i::b01`, work: "line 5a alone" }],
    "form-8960.0.line.8": [24_920, { cite: `${FORM_8960}i::b01`, work: "3,979 + 9,413 + 11,528" }],
    "form-8960.0.line.12": [
      24_920,
      {
        cite: `${FORM_8960}iii::b01`,
        work: "24,920 - 0: no state income tax and no investment interest",
      },
    ],
    "form-8960.0.line.13": [379_473, { cite: `${FORM_8960}iii::b01`, work: "Form 1040 line 11b" }],
    "form-8960.0.line.14": [
      250_000,
      { cite: `${FORM_8960}iii::b01`, work: "married filing jointly: 250,000" },
    ],
    "form-8960.0.line.15": [129_473, { cite: `${FORM_8960}iii::b01`, work: "379,473 - 250,000" }],
    "form-8960.0.line.16": [
      24_920,
      { cite: `${FORM_8960}iii::b01`, work: "the smaller of 24,920 and 129,473" },
    ],
    "form-8960.0.line.17": [
      947,
      "taxcalc",
      "policyengine",
      { cite: `${FORM_8960}iii::b01`, work: "24,920 x 3.8% = 946.96" },
    ],
    "schedule-2.0.line.11_additional_medicare_tax": [
      1252,
      "taxcalc",
      "policyengine",
      { cite: `${SCHEDULE_2}ii::b01`, work: "Form 8959 line 18" },
    ],
    "schedule-2.0.line.12_net_investment_income_tax": [
      947,
      "taxcalc",
      "policyengine",
      { cite: `${SCHEDULE_2}ii::b01`, work: "Form 8960 line 17" },
    ],
    "schedule-2.1.line.21_total_other_taxes": [
      2199,
      "taxcalc",
      "tenforty",
      {
        cite: `${SCHEDULE_2}ii-2::b02`,
        work: "1,252 + 947: no Schedule H, nobody worked at their house in 2025",
      },
    ],
    /* Form 1040, to the balance due. */
    "form-1040.line.23": [
      2199,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "Schedule 2 line 21" },
    ],
    "form-1040.line.24": [
      64_702,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "62,503 + 2,199" },
    ],
    "form-1040.line.25a": [
      63_813,
      {
        cite: `${INSTRUCTIONS}line-25a-form-s-w-2::b01`,
        work: "40,593.68 + 23,219.58 = 63,813.26",
      },
    ],
    "form-1040.line.25c": [
      329,
      { cite: `${INSTRUCTIONS}line-25c-other-forms::b01`, work: "Form 8959 line 24" },
    ],
    "form-1040.line.25d": [
      64_142,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "63,813 + 329" },
    ],
    "form-1040.line.33": [
      64_142,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25d alone" },
    ],
    "form-1040.line.37": [
      560,
      "tenforty",
      {
        cite: `${FORM_1040}2::b03`,
        work: "64,702 - 64,142: under $1,000, so no penalty for paying late",
      },
    ],
    /*
     * Form 8938: one deposit account. The value is at the Treasury's rate of December 31, 2025,
     * 10.072 kroner to the dollar: 1,355,280.55 / 10.072 = 134,559.23, the highest of the year and
     * more than $100,000 on its last day.
     */
    "form-8938.0.line.6_max_value_deposit_accounts": [
      134_559,
      { cite: `${FORM_8938}i::b01`, work: "the one account of Part V" },
    ],
    "form-8938.1.line.23_account_maximum_value": [
      134_559,
      {
        cite: "irs-8938-inst-2025::sec::foreign-currency-conversion::b01",
        work: "1,355,280.55 / 10.072",
      },
    ],
    "form-8938.0.line.13a_accounts_interest_col_c": [
      3835,
      {
        cite: `${FORM_8938}iii::b01`,
        work: "38,662.15 / 10.0816 = 3,834.92, on Schedule B line 1",
      },
    ],
  },
  /*
   * Form 1116 line 19 has no rule for rounding: 7,304 / 347,973 is 0.0209901, and line 21 is
   * 1,417 or, with four decimal places, 1,418. The credit is 418 either way.
   */
  notConfirmed: [
    "19_foreign_income_ratio",
    "21_maximum_amount_of_credit",
    "23_add_lines_21_22",
  ].map((line) => `form-1116.1.line.${line}`),
};
