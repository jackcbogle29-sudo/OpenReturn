import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree.
 * { cite, work } is a hand calculation from the text it names. A line that adds
 * or subtracts other lines takes them in whole dollars, as the form prints them.
 * No outside calculator was told of the health savings account or of the overtime
 * hours: those two amounts were worked by hand and given to them.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const INSTRUCTIONS = "irs-1040-inst-2025::sec::";
const SCHEDULE_1 = "irs-1040s1-face-2025::sec::face-part-";
const SCHEDULE_1A = "irs-1040s1a-face-2025::sec::face-part-";
const SCHEDULE_8812 = "irs-1040s8-face-2025::sec::face-part-i::b0";
const FORM_8889 = "irs-8889-face-2025::sec::face-part-";

export const expected: FamilyExpected = {
  /*
   * Form 1040: wages far over the filing threshold. Schedule 1: unemployment
   * benefits (line 7) and the health savings account deduction (line 13).
   * Schedule 1-A: qualified tips, qualified overtime and interest on a car loan
   * of 2025. Schedule 8812: three children under 17, and a tax smaller than
   * their credit. Form 8889: "You ... made contributions to your HSA" and "Your
   * HSA made a distribution" (irs-8889-inst-2025::sec::who-must-file::b01).
   * No Schedule B: $41 of interest. No Form 8880: the income is over $79,000.
   * No Form 4137: she reported all her tips, and box 8 is blank. No Schedule 2:
   * the account paid only for care, so there is no 20% tax. No Schedule EIC: the
   * income is over the limit of that credit. No state return: Tennessee does not
   * tax wages.
   */
  files: ["form-1040", "schedule-1", "schedule-1-a", "schedule-8812", "form-8889"],
  lines: {
    "form-1040.line.1a": [
      95_801,
      { cite: `${INSTRUCTIONS}line-1a::b01`, work: "64,199.59 + 31,601.15 = 95,800.74" },
    ],
    "form-1040.line.1z": [
      95_801,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2b": [
      41,
      { cite: `${INSTRUCTIONS}line-2b::b01`, work: "41.17, one Form 1099-INT" },
    ],
    "form-1040.line.8": [
      975,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "Schedule 1 line 10" },
    ],
    "form-1040.line.9": [96_817, "taxcalc", "tenforty"], // 95,801 + 41 + 975
    "form-1040.line.10": [1500, "taxcalc", "tenforty"], // Schedule 1 line 26
    "form-1040.line.11a": [95_317, "taxcalc", "tenforty", "policyengine"], // 96,817 - 1,500
    "form-1040.line.11b": [95_317, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.12e": [31_500, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.13b": [
      28_083,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${INSTRUCTIONS}line-13b::b01`, work: "Schedule 1-A line 38" },
    ],
    "form-1040.line.14": [
      59_583,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "31,500 + 28,083 = 59,583" },
    ],
    "form-1040.line.15": [35_734, "taxcalc", "tenforty", "policyengine"], // 95,317 - 59,583
    "form-1040.line.16": [
      3810,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: `${INSTRUCTIONS}assemble-your::b31`,
        work: "Tax Table, 35,700 to 35,750, married filing jointly: 3,810",
      },
    ],
    "form-1040.line.18": [3810, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.19": [
      3810,
      "taxcalc",
      { cite: `${SCHEDULE_8812}2`, work: "Schedule 8812 line 14" },
    ],
    "form-1040.line.21": [3810, "taxcalc", "tenforty"],
    // the credit for the children is larger than the tax
    "form-1040.line.22": [0, { cite: `${FORM_1040}2::b01`, work: "3,810 - 3,810 = 0" }],
    "form-1040.line.24": [
      0,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "3,810 - 3,810 = 0, and no other tax" },
    ],
    "form-1040.line.25a": [
      2336,
      { cite: `${INSTRUCTIONS}line-25a-form-s-w-2::b01`, work: "2,094.33 + 241.95 = 2,336.28" },
    ],
    "form-1040.line.25d": [
      2336,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25a alone" },
    ],
    "form-1040.line.28": [2790, "taxcalc", "policyengine"],
    "form-1040.line.32": [2790, "tenforty", { cite: `${FORM_1040}2::b02`, work: "line 28 alone" }],
    "form-1040.line.33": [
      5126,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "2,336 + 2,790 = 5,126" },
    ],
    "form-1040.line.34": [
      5126,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "5,126 - 0 = 5,126" },
    ],
    "form-1040.line.35a": [
      5126,
      { cite: `${FORM_1040}2::b02`, work: "all of line 34 is refunded" },
    ],
    "schedule-1.0.line.7": [
      975,
      { cite: `${INSTRUCTIONS}line-7::b01`, work: "box 1 of one Form 1099-G: 975.00" },
    ],
    "schedule-1.0.line.10": [
      975,
      "tenforty",
      { cite: `${SCHEDULE_1}i::b02`, work: "line 7 alone: line 8f is 0" },
    ],
    "schedule-1.1.line.13": [
      1500,
      { cite: "irs-8889-inst-2025::sec::line-13::b01", work: "Form 8889 line 13" },
    ],
    "schedule-1.1.line.26": [
      1500,
      "taxcalc",
      "tenforty",
      { cite: `${SCHEDULE_1}ii::b02`, work: "line 13 alone" },
    ],

    // Part I: nothing was excluded from the income
    "schedule-1-a.0.line.1_agi_form_1040": [
      95_317,
      { cite: `${SCHEDULE_1A}i::b01`, work: "Form 1040 line 11b" },
    ],
    "schedule-1-a.0.line.3_modified_agi": [
      95_317,
      { cite: `${SCHEDULE_1A}i::b01`, work: "95,317 + 0" },
    ],
    /*
     * Part II: "You can use the amount reported to you on your Form W-2 in box 7", one
     * employer, a waiter's tips (code 102). The 20% that the house adds to a large bill is
     * in box 3: "automatic gratuities" are no qualified tips (qualified-tips::b03, b04).
     */
    "schedule-1-a.0.line.4a_tips_form_w2_box_7": [
      23_187,
      { cite: `${INSTRUCTIONS}qualified-tips::b10`, work: "box 7: 23,186.75" },
    ],
    "schedule-1-a.0.line.4c_employee_qualified_tips": [
      23_187,
      { cite: `${SCHEDULE_1A}ii::b02`, work: "the larger of 23,187 and 0" },
    ],
    "schedule-1-a.0.line.6_total_qualified_tips": [
      23_187,
      { cite: `${SCHEDULE_1A}ii::b02`, work: "23,187 + 0" },
    ],
    "schedule-1-a.0.line.7_tips_capped_25000": [
      23_187,
      { cite: `${SCHEDULE_1A}ii::b02`, work: "the smaller of 23,187 and 25,000" },
    ],
    "schedule-1-a.0.line.8_modified_agi_tips": [
      95_317,
      { cite: `${SCHEDULE_1A}ii::b02`, work: "line 3" },
    ],
    "schedule-1-a.0.line.9_tips_magi_threshold": [
      300_000,
      { cite: `${SCHEDULE_1A}ii::b02`, work: "married filing jointly: 300,000" },
    ],
    "schedule-1-a.0.line.13_qualified_tips_deduction": [
      23_187,
      {
        cite: `${SCHEDULE_1A}ii::b02`,
        work: "95,317 is not over 300,000, so line 7",
      },
    ],
    /*
     * Part III: only the "half" of time and a half. Box 14 has all the pay for the overtime
     * hours: "divide the total amount by three (3)" (method 2).
     */
    "schedule-1-a.0.line.14a_overtime_form_w2_box_1": [
      3341,
      { cite: `${INSTRUCTIONS}part-iii::b07`, work: "10,022.51 / 3 = 3,340.84" },
    ],
    "schedule-1-a.0.line.14c_total_qualified_overtime": [
      3341,
      { cite: `${SCHEDULE_1A}iii::b01`, work: "3,341 + 0" },
    ],
    "schedule-1-a.0.line.15_overtime_capped": [
      3341,
      { cite: `${SCHEDULE_1A}iii::b01`, work: "the smaller of 3,341 and 25,000" },
    ],
    "schedule-1-a.0.line.16_modified_agi_overtime": [
      95_317,
      { cite: `${SCHEDULE_1A}iii::b01`, work: "line 3" },
    ],
    "schedule-1-a.0.line.17_overtime_magi_threshold": [
      300_000,
      { cite: `${SCHEDULE_1A}iii::b01`, work: "married filing jointly: 300,000" },
    ],
    "schedule-1-a.0.line.21_qualified_overtime_deduction": [
      3341,
      { cite: `${SCHEDULE_1A}iii::b01`, work: "95,317 is not over 300,000, so line 15" },
    ],
    /*
     * Part IV: a new minivan put together in the United States, for the family's own use,
     * bought in March 2025 on their own loan with the van as its security (part-iv::b02, b05).
     */
    "schedule-1-a.1.line.22a_interest_schedule_1a_col_iii": [
      1555,
      {
        cite: `${INSTRUCTIONS}line-22-2::b01`,
        work: "34,850 at 6.24% / 12, nine payments of 581.52: interest 1,555.13",
      },
    ],
    "schedule-1-a.1.line.23_total_car_loan_interest": [
      1555,
      { cite: `${SCHEDULE_1A}iv::b01`, work: "line 22a alone" },
    ],
    "schedule-1-a.1.line.24_car_interest_capped": [
      1555,
      { cite: `${SCHEDULE_1A}iv::b01`, work: "the smaller of 1,555 and 10,000" },
    ],
    "schedule-1-a.1.line.25_magi_from_line_3": [
      95_317,
      { cite: `${SCHEDULE_1A}iv::b01`, work: "line 3" },
    ],
    "schedule-1-a.1.line.26_car_interest_threshold": [
      200_000,
      { cite: `${SCHEDULE_1A}iv::b01`, work: "married filing jointly: 200,000" },
    ],
    "schedule-1-a.1.line.30_car_loan_interest_deduction": [
      1555,
      { cite: `${SCHEDULE_1A}iv::b01`, work: "95,317 is not over 200,000, so line 24" },
    ],
    "schedule-1-a.1.line.38_total_additional_deductions": [
      28_083,
      "tenforty",
      { cite: `${SCHEDULE_1A}vi::b01`, work: "23,187 + 3,341 + 1,555 = 28,083" },
    ],

    // Form 8889: Amos's account. A family plan for all of 2025, nothing from the employer, 39 years old
    "form-8889.0.line.2_hsa_contributions": [
      1500,
      { cite: `${FORM_8889}i::b01`, work: "1,500 of their own money" },
    ],
    "form-8889.0.line.3_annual_hsa_contribution_limit": [
      8550,
      { cite: `${FORM_8889}i::b01`, work: "under 55, family coverage every month: 8,550" },
    ],
    "form-8889.0.line.5_subtract_line4_from_line3": [
      8550,
      { cite: `${FORM_8889}i::b02`, work: "8,550 - 0" },
    ],
    "form-8889.0.line.6_adjusted_limit_separate_hsa": [
      8550,
      { cite: `${FORM_8889}i::b02`, work: "line 5: Wren has no account of her own" },
    ],
    "form-8889.0.line.8_add_lines_6_and_7": [
      8550,
      { cite: `${FORM_8889}i::b02`, work: "8,550 + 0" },
    ],
    "form-8889.0.line.12_subtract_line11_from_line8": [
      8550,
      { cite: `${FORM_8889}i::b02`, work: "8,550 - 0: no code W on the W-2" },
    ],
    "form-8889.0.line.13_hsa_deduction": [
      1500,
      {
        cite: "irs-8889-inst-2025::sec::line-13::b01",
        work: "the smaller of 1,500 (line 2) and 8,550 (line 12)",
      },
    ],
    "form-8889.0.line.14a_total_distributions": [
      1912,
      { cite: `${FORM_8889}ii::b01`, work: "box 1 of Form 1099-SA: 1,912.35" },
    ],
    "form-8889.0.line.14c_subtract_14b_from_14a": [
      1912,
      { cite: `${FORM_8889}ii::b01`, work: "1,912 - 0" },
    ],
    "form-8889.0.line.15_qualified_medical_expenses": [
      1912,
      { cite: `${FORM_8889}ii::b01`, work: "all of it paid for Ezra's wrist" },
    ],
    "form-8889.0.line.16_taxable_hsa_distributions": [
      0,
      { cite: `${FORM_8889}ii::b01`, work: "1,912 - 1,912 = 0" },
    ],

    // Schedule 8812: Ramona is 15, Ezra 11 and Mabel 6 at the end of 2025
    "schedule-8812.0.line.1_form_1040_line_11a": [
      95_317,
      { cite: `${SCHEDULE_8812}1`, work: "Form 1040 line 11a" },
    ],
    "schedule-8812.0.line.3_modified_agi": [
      95_317,
      { cite: `${SCHEDULE_8812}1`, work: "95,317 + 0" },
    ],
    "schedule-8812.0.line.4_qualifying_children_under_17": [
      3,
      { cite: `${SCHEDULE_8812}1`, work: "born in 2010, 2014 and 2019" },
    ],
    "schedule-8812.0.line.5_qualifying_children_times_2200": [
      6600,
      { cite: `${SCHEDULE_8812}1`, work: "3 x 2,200 = 6,600" },
    ],
    "schedule-8812.0.line.8_total_credit_before_limit": [
      6600,
      { cite: `${SCHEDULE_8812}1`, work: "6,600 + 0" },
    ],
    "schedule-8812.0.line.9_filing_status_threshold": [
      400_000,
      { cite: `${SCHEDULE_8812}1`, work: "married filing jointly: 400,000" },
    ],
    "schedule-8812.0.line.12_credit_after_phaseout": [6600, "taxcalc", "policyengine"],
    "schedule-8812.0.line.13_credit_limit_worksheet_a": [
      3810,
      {
        cite: "irs-1040s8-inst-2025::sec::line-21::b02",
        work: "Form 1040 line 18: 3,810, and no other credit",
      },
    ],
    "schedule-8812.0.line.14_child_tax_credit_and_other_dependents": [
      3810,
      "taxcalc",
      { cite: `${SCHEDULE_8812}2`, work: "the smaller of 6,600 and 3,810" },
    ],
    "schedule-8812.1.line.16a_line12_minus_line14": [
      2790,
      { cite: `${SCHEDULE_8812}3`, work: "6,600 - 3,810 = 2,790" },
    ],
    "schedule-8812.1.line.16b_qualifying_children_count": [
      3,
      { cite: `${SCHEDULE_8812}3`, work: "the same children as on line 4" },
    ],
    "schedule-8812.1.line.16b_qualifying_children_times_1700": [
      5100,
      { cite: `${SCHEDULE_8812}3`, work: "3 x 1,700 = 5,100" },
    ],
    "schedule-8812.1.line.17_smaller_of_16a_16b": [
      2790,
      { cite: `${SCHEDULE_8812}3`, work: "the smaller of 2,790 and 5,100" },
    ],
    "schedule-8812.1.line.18a_earned_income": [
      95_801,
      {
        cite: "irs-1040s8-inst-2025::sec::earned-income-worksheet::b01",
        work: "Form 1040 line 1z: 95,801. Unemployment benefits are not earned",
      },
    ],
    "schedule-8812.1.line.19_earned_income_over_2500": [
      93_301,
      { cite: `${SCHEDULE_8812}3`, work: "95,801 - 2,500 = 93,301" },
    ],
    "schedule-8812.1.line.20_line19_times_15_percent": [
      13_995,
      { cite: `${SCHEDULE_8812}3`, work: "93,301 x 15% = 13,995.15" },
    ],
    "schedule-8812.1.line.27_additional_child_tax_credit": [
      2790,
      {
        cite: `${SCHEDULE_8812}4`,
        work: "line 16b is 5,100 and 13,995 is more than 2,790, so line 17",
      },
    ],
  },
};
