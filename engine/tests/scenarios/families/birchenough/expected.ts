import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the five documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree. No tool works
 * out Form 8962 or form FTB 3514: they were given Schedule 2 line 1a and the two credits of
 * California. { cite, work } is a hand calculation from the text it names. A line that adds or
 * subtracts other lines takes them in whole dollars, as the form prints them.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const INSTRUCTIONS = "irs-1040-inst-2025::sec::";
const SCHEDULE_3 = "irs-1040s3-face-2025::sec::face-part-i::b0";
const SCHEDULE_8812 = "irs-1040s8-face-2025::sec::face-part-i::b0";
const FORM_2441 = "irs-2441-face-2025::sec::face-part-";
const FORM_8962 = "irs-8962-face-2025::sec::face-part-";
const FORM_540 = "ca-540-face-2025::sec::face-page-";
const INSTRUCTIONS_540 = "ca-540-inst-2025::sec::";
const FORM_8962_INSTRUCTIONS = "irs-8962-inst-2025::sec::";
const SCHEDULE_8812_INSTRUCTIONS = "irs-1040s8-inst-2025::sec::";
const FORM_3506 = "ca-3506-face-2025::sec::face-part-";
const FORM_3506_INSTRUCTIONS = "ca-3506-inst-2025::sec::";
const SCHEDULE_P = "ca-540-sched-p-face-2025::sec::face-part-";
const FORM_3514 = "ca-3514-face-2025::sec::face-part-";

export const expected: FamilyExpected = {
  /*
   * Form 1040 with Schedule EIC for Wren. Form 8962: "You must file Form 8962 if ... APTC was
   * paid for you". The marketplace paid for an income under 150% of the poverty line and hers
   * was over it, so a small part goes back on Schedule 2. Form 2441 with Schedule 3: the
   * preschool. Schedule 8812: the child tax credit, nearly all of it the refundable part.
   * Form 540 with form FTB 3514 for California's earned income and young child credits and form
   * FTB 3532, which every head of household must attach. No Schedule CA: her wages and her
   * interest are the same for California. No Schedule B: $10 of interest. No form FTB 3853: both
   * were covered all year.
   * Form FTB 3506 and Schedule P (540), for a credit that finds no tax. "To claim this credit ...
   * you must complete and attach form FTB 3506"
   * (ca-540-inst-2025::sec::line-40-nonrefundable-child-and-dependent-care-expenses-credit-code-232::b01),
   * and "credits that are reported in Part III, Section A1" attach the schedule
   * (ca-540-sched-p-inst-2025::sec::b-who-must-file::b01): this credit is on that list. One may
   * also hold that neither files, since Section A says "You may not take the credit this year"
   * (ca-540-sched-p-inst-2025::sec::section-a-instructions::b01). No amount turns on it.
   */
  files: [
    "form-1040",
    "schedule-2",
    "schedule-3",
    "form-2441",
    "schedule-8812",
    "form-8962",
    "schedule-eic",
    "form-3514",
    "form-540",
    "schedule-p",
    "form-3532",
    "form-3506",
  ],
  lines: {
    "form-1040.line.1a": [
      31_590,
      {
        cite: `${INSTRUCTIONS}line-1a::b01`,
        work: "Marrowfield 21,079.50 + Basil Heron 10,510.50 = 31,590.00",
      },
    ],
    "form-1040.line.1z": [
      31_590,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2b": [10, { cite: `${INSTRUCTIONS}line-2b::b01`, work: "Tallowfield: 10.18" }],
    "form-1040.line.9": [
      31_600,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "31,590 + 10 = 31,600" },
    ],
    "form-1040.line.11a": [
      31_600,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}1::b04`, work: "31,600 - 0" },
    ],
    "form-1040.line.11b": [
      31_600,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "line 11a" },
    ],
    "form-1040.line.12e": [
      23_625,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "the standard deduction of a head of household" },
    ],
    "form-1040.line.14": [23_625, "tenforty", { cite: `${FORM_1040}2::b01`, work: "23,625 + 0" }],
    "form-1040.line.15": [
      7975,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "31,600 - 23,625 = 7,975" },
    ],
    "form-1040.line.16": [
      798,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: `${INSTRUCTIONS}assemble-your::b09`,
        work: "Tax Table, head of household, row 7,950 to 8,000",
      },
    ],
    /* Form 8962. The marketplace paid for an income under 150% of the poverty line; hers is 154%. */
    "form-8962.0.line.1_tax_family_size": [2, { cite: `${FORM_8962}i::b01`, work: "she and Wren" }],
    "form-8962.0.line.2a_modified_agi": [
      31_600,
      {
        cite: `${FORM_8962}i::b01`,
        work: "Form 1040 line 11a: no tax-exempt interest, no Social Security",
      },
    ],
    "form-8962.0.line.2b_dependents_modified_agi": [
      0,
      { cite: `${FORM_8962_INSTRUCTIONS}line-2b::b01`, work: "Wren has no income" },
    ],
    "form-8962.0.line.3_household_income": [
      31_600,
      { cite: `${FORM_8962}i::b01`, work: "31,600 + 0" },
    ],
    "form-8962.0.line.4_federal_poverty_line": [
      20_440,
      {
        cite: `${FORM_8962_INSTRUCTIONS}table-1-1-federal-poverty-line-for-the-48::b01`,
        work: "a family of 2",
      },
    ],
    "form-8962.0.line.5_household_income_percent_fpl": [
      154,
      {
        cite: `${FORM_8962_INSTRUCTIONS}worksheet-2-household-income-as-a-percentage::b01`,
        work: "31,600 / 20,440 = 1.5459, without what follows the whole percent",
      },
    ],
    "form-8962.0.line.8a_annual_contribution_amount": [
      51,
      { cite: `${FORM_8962}i::b01`, work: "31,600 x 0.0016, the figure for 154% = 50.56" },
    ],
    "form-8962.0.line.8b_monthly_contribution_amount": [
      4,
      { cite: `${FORM_8962}i::b01`, work: "51 / 12 = 4.25" },
    ],
    "form-8962.0.line.11_col_a": [
      5054,
      {
        cite: `${FORM_8962}ii::b01`,
        work: "line 33, column A: 5,054.04; the same plan and price all year",
      },
    ],
    "form-8962.0.line.11_col_b": [
      4954,
      { cite: `${FORM_8962}ii::b01`, work: "line 33, column B: 4,954.20" },
    ],
    "form-8962.0.line.11_col_c": [51, { cite: `${FORM_8962}ii::b01`, work: "line 8a" }],
    "form-8962.0.line.11_col_d": [
      4903,
      { cite: `${FORM_8962}ii::b01`, work: "4,954 - 51 = 4,903" },
    ],
    "form-8962.0.line.11_col_e": [
      4903,
      { cite: `${FORM_8962}ii::b01`, work: "the smaller of 5,054 and 4,903" },
    ],
    "form-8962.0.line.11_col_f": [
      4954,
      { cite: `${FORM_8962}ii::b01`, work: "line 33, column C: 4,954.20" },
    ],
    "form-8962.0.line.24_total_ptc": [
      4903,
      { cite: `${FORM_8962}ii::b02`, work: "line 11, column (e)" },
    ],
    "form-8962.0.line.25_advance_payment_ptc": [
      4954,
      { cite: `${FORM_8962}ii::b02`, work: "line 11, column (f)" },
    ],
    "form-8962.0.line.27_excess_advance_ptc": [
      51,
      { cite: `${FORM_8962}iii::b01`, work: "4,954 - 4,903 = 51" },
    ],
    "form-8962.0.line.28_repayment_limitation": [
      750,
      {
        cite: `${FORM_8962_INSTRUCTIONS}table-5-repayment-limitation::b01`,
        work: "under 200%, not single",
      },
    ],
    "form-8962.0.line.29_excess_advance_ptc_repayment": [
      51,
      { cite: `${FORM_8962}iii::b01`, work: "the smaller of 51 and 750" },
    ],
    "schedule-2.0.line.1a_excess_aptc_repayment": [
      51,
      { cite: "irs-1040s2-face-2025::sec::face-part-i::b01", work: "Form 8962 line 29" },
    ],
    "schedule-2.0.line.3_total_lines_1z_and_2": [
      51,
      "tenforty",
      { cite: "irs-1040s2-face-2025::sec::face-part-i::b01", work: "51 + 0" },
    ],
    "form-1040.line.17": [
      51,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "Schedule 2 line 3" },
    ],
    "form-1040.line.18": [
      849,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "798 + 51 = 849" },
    ],
    /* Form 2441: the preschool. The credit comes before the child tax credit and takes most of the tax. */
    "form-2441.0.line.1_row_1_amount_paid": [
      4250,
      { cite: "irs-2441-face-2025::sec::face-part-i::b01", work: "Pebblewick's statement" },
    ],
    "form-2441.0.line.2_row_1_expenses": [
      4250,
      { cite: `${FORM_2441}ii::b01`, work: "paid and incurred in 2025" },
    ],
    "form-2441.0.line.3_qualified_expenses_total": [
      3000,
      { cite: `${FORM_2441}ii::b01`, work: "at most 3,000 for one child" },
    ],
    "form-2441.0.line.4_earned_income": [31_590, { cite: `${FORM_2441}ii::b01`, work: "her pay" }],
    "form-2441.0.line.5_spouse_earned_income": [
      31_590,
      { cite: `${FORM_2441}ii::b01`, work: "not a joint return: line 4" },
    ],
    "form-2441.0.line.6_smallest_of_3_4_5": [3000, { cite: `${FORM_2441}ii::b01`, work: "line 3" }],
    "form-2441.0.line.7_agi": [31_600, { cite: `${FORM_2441}ii::b01`, work: "Form 1040 line 11a" }],
    "form-2441.0.line.9a_line_6_times_line_8": [
      780,
      { cite: `${FORM_2441}ii::b02`, work: "3,000 x 0.26, the figure for 31,000 to 33,000" },
    ],
    "form-2441.0.line.9c_add_9a_9b": [
      780,
      "policyengine",
      { cite: `${FORM_2441}ii::b02`, work: "780 + 0: nothing of 2024 was paid in 2025" },
    ],
    "form-2441.0.line.10_tax_liability_limit": [
      849,
      { cite: "irs-2441-inst-2025::sec::line-10::b01", work: "Form 1040 line 18" },
    ],
    "form-2441.0.line.11_dependent_care_credit": [
      780,
      "taxcalc",
      "policyengine",
      { cite: `${FORM_2441}ii::b02`, work: "the smaller of 780 and 849" },
    ],
    "schedule-3.0.line.2": [780, "taxcalc", { cite: `${SCHEDULE_3}1`, work: "Form 2441 line 11" }],
    "schedule-3.0.line.8": [780, "tenforty", { cite: `${SCHEDULE_3}2`, work: "line 2 alone" }],
    "form-1040.line.20": [
      780,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "Schedule 3 line 8" },
    ],
    /* Schedule 8812. "taxcalc" gives 18 on line 14: it leaves the 51 of Form 8962 out of the limit. The worksheet starts at Form 1040 line 18, which has it. */
    "schedule-8812.0.line.1_form_1040_line_11a": [
      31_600,
      { cite: `${SCHEDULE_8812}1`, work: "Form 1040 line 11a" },
    ],
    "schedule-8812.0.line.3_modified_agi": [
      31_600,
      { cite: `${SCHEDULE_8812}1`, work: "31,600 + 0" },
    ],
    "schedule-8812.0.line.4_qualifying_children_under_17": [
      1,
      { cite: `${SCHEDULE_8812}1`, work: "Wren is 4" },
    ],
    "schedule-8812.0.line.5_qualifying_children_times_2200": [
      2200,
      { cite: `${SCHEDULE_8812}1`, work: "1 x 2,200" },
    ],
    "schedule-8812.0.line.8_total_credit_before_limit": [
      2200,
      { cite: `${SCHEDULE_8812}1`, work: "2,200 + 0" },
    ],
    "schedule-8812.0.line.9_filing_status_threshold": [
      200_000,
      { cite: `${SCHEDULE_8812}1`, work: "a head of household" },
    ],
    "schedule-8812.0.line.12_credit_after_phaseout": [
      2200,
      "taxcalc",
      "policyengine",
      { cite: `${SCHEDULE_8812}2`, work: "2,200 - 0" },
    ],
    "schedule-8812.0.line.13_credit_limit_worksheet_a": [
      69,
      {
        cite: `${SCHEDULE_8812_INSTRUCTIONS}line-21::b02`,
        work: "849 - 780 of Schedule 3 line 2 = 69",
      },
    ],
    "schedule-8812.0.line.14_child_tax_credit_and_other_dependents": [
      69,
      { cite: `${SCHEDULE_8812}2`, work: "the smaller of 2,200 and 69" },
    ],
    "form-1040.line.19": [69, { cite: `${FORM_1040}2::b01`, work: "Schedule 8812 line 14" }],
    "form-1040.line.21": [849, "tenforty", { cite: `${FORM_1040}2::b01`, work: "69 + 780 = 849" }],
    "form-1040.line.22": [0, "tenforty", { cite: `${FORM_1040}2::b01`, work: "849 - 849" }],
    "form-1040.line.24": [0, "tenforty", { cite: `${FORM_1040}2::b02`, work: "0 + 0" }],
    "schedule-8812.1.line.16a_line12_minus_line14": [
      2131,
      { cite: `${SCHEDULE_8812}3`, work: "2,200 - 69 = 2,131" },
    ],
    "schedule-8812.1.line.16b_qualifying_children_count": [
      1,
      { cite: `${SCHEDULE_8812}3`, work: "Wren" },
    ],
    "schedule-8812.1.line.16b_qualifying_children_times_1700": [
      1700,
      { cite: `${SCHEDULE_8812}3`, work: "1 x 1,700" },
    ],
    "schedule-8812.1.line.17_smaller_of_16a_16b": [
      1700,
      { cite: `${SCHEDULE_8812}3`, work: "the smaller of 2,131 and 1,700" },
    ],
    "schedule-8812.1.line.18a_earned_income": [
      31_590,
      { cite: `${SCHEDULE_8812}3`, work: "her pay" },
    ],
    "schedule-8812.1.line.19_earned_income_over_2500": [
      29_090,
      { cite: `${SCHEDULE_8812}3`, work: "31,590 - 2,500 = 29,090" },
    ],
    "schedule-8812.1.line.20_line19_times_15_percent": [
      4364,
      { cite: `${SCHEDULE_8812}3`, work: "29,090 x 15% = 4,363.50" },
    ],
    "schedule-8812.1.line.27_additional_child_tax_credit": [
      1700,
      { cite: `${SCHEDULE_8812}3`, work: "the smaller of 1,700 and 4,364" },
    ],
    "form-1040.line.25a": [
      608,
      { cite: `${INSTRUCTIONS}line-25a-form-s-w-2::b01`, work: "box 2: 607.88 + 0.00 = 607.88" },
    ],
    "form-1040.line.25d": [608, "tenforty", { cite: `${FORM_1040}2::b02`, work: "line 25a alone" }],
    "form-1040.line.27a": [
      3006,
      "taxcalc",
      "policyengine",
      {
        cite: `${INSTRUCTIONS}line-9::b38`,
        work: "one child: 3,014 at her pay, 31,590; 3,006 at her income, 31,600; the smaller",
      },
    ],
    "form-1040.line.28": [
      1700,
      "taxcalc",
      "policyengine",
      { cite: `${FORM_1040}2::b02`, work: "Schedule 8812 line 27" },
    ],
    "form-1040.line.32": [
      4706,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "3,006 + 1,700 = 4,706" },
    ],
    "form-1040.line.33": [
      5314,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "608 + 4,706 = 5,314" },
    ],
    "form-1040.line.34": [5314, "tenforty", { cite: `${FORM_1040}2::b02`, work: "5,314 - 0" }],
    "form-1040.line.35a": [
      5314,
      { cite: `${FORM_1040}2::b02`, work: "all of line 34 comes back to her" },
    ],
    /* California: her exemption credits are over the tax. */
    "form-540.line.7_personal_exemption_count": [
      1,
      { cite: `${FORM_540}1::b02`, work: "a head of household" },
    ],
    "form-540.line.7_personal_exemption_amount": [
      153,
      "tenforty",
      { cite: `${FORM_540}1::b02`, work: "1 x 153" },
    ],
    "form-540.line.10_dependent_exemption_count": [1, { cite: `${FORM_540}2::b01`, work: "Wren" }],
    "form-540.line.10_dependent_exemption_amount": [
      475,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "1 x 475" },
    ],
    "form-540.line.11_total_exemption_amount": [
      628,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "153 + 475 = 628" },
    ],
    "form-540.line.12_state_wages": [
      31_590,
      {
        cite: `${INSTRUCTIONS_540}line-12-state-wages::b01`,
        work: "box 16: 21,079.50 + 10,510.50",
      },
    ],
    "form-540.line.13_federal_agi": [
      31_600,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b01`, work: "Form 1040 line 11b" },
    ],
    "form-540.line.15_ca_agi_before_additions": [
      31_600,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "31,600 - 0" },
    ],
    "form-540.line.17_ca_agi": [
      31_600,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b01`, work: "31,600 + 0" },
    ],
    "form-540.line.18_deductions": [
      11_412,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b01`, work: "the standard deduction of a head of household" },
    ],
    "form-540.line.19_taxable_income": [
      20_188,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b02`, work: "31,600 - 11,412 = 20,188" },
    ],
    "form-540.line.31_tax_amount": [
      202,
      "tenforty",
      "policyengine",
      {
        cite: "ca-540nr-booklet-2025::sec::if-your-taxable-2::b01",
        work: "the tax table, head of household, row 20,151 to 20,250",
      },
    ],
    "form-540.line.32_exemption_credits": [
      628,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b02`, work: "line 11" },
    ],
    "form-540.line.33_tax_after_exemption_credits": [
      0,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b02`, work: "202 - 628 is less than zero" },
    ],
    "form-540.line.48_tax_after_credits": [
      0,
      "tenforty",
      "policyengine",
      {
        cite: `${INSTRUCTIONS_540}line-48::b01`,
        work: "nothing is left on line 35, whatever line 47 says",
      },
    ],
    "form-540.line.64_total_tax": [
      0,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}3::b01`, work: "0 + 0" },
    ],
    /* Form FTB 3506: the credit is worked out, and there is no tax for it. */
    "form-3506.0.line.1g_amount_paid_for_care_provider1": [
      4250,
      { cite: `${FORM_3506}ii::b01`, work: "Pebblewick's statement" },
    ],
    "form-3506.0.line.2_row1_qualified_expenses_col_e": [
      4250,
      { cite: `${FORM_3506}iii::b01`, work: "care in Fresno, paid in 2025" },
    ],
    "form-3506.0.line.3_total_qualified_expenses": [
      3000,
      { cite: `${FORM_3506}iii::b01`, work: "at most 3,000 for one child" },
    ],
    "form-3506.0.line.4_your_earned_income": [
      31_590,
      { cite: `${FORM_3506}iii::b01`, work: "her pay" },
    ],
    "form-3506.0.line.5_spouse_rdp_earned_income": [
      31_590,
      { cite: `${FORM_3506}iii::b02`, work: "not a joint return: line 4" },
    ],
    "form-3506.0.line.6_smallest_of_lines_3_4_5": [
      3000,
      { cite: `${FORM_3506}iii::b02`, work: "line 3" },
    ],
    "form-3506.0.line.8_line_6_times_line_7": [
      780,
      {
        cite: `${FORM_3506_INSTRUCTIONS}line-7::b02`,
        work: "3,000 x 0.26, the figure for 31,000 to 33,000",
      },
    ],
    "form-3506.0.line.10_line_8_times_line_9": [
      390,
      { cite: `${FORM_3506_INSTRUCTIONS}line-9::b02`, work: "780 x 0.50, the figure up to 40,000" },
    ],
    "form-3506.0.line.12_child_dependent_care_credit": [
      390,
      { cite: `${FORM_3506}iii::b03`, work: "390 + 0" },
    ],
    /* Schedule P (540): no minimum tax, and line 3 of Part III is 0. */
    "schedule-p.0.line.1_standard_deduction": [
      11_412,
      { cite: `${SCHEDULE_P}i::b01`, work: "Form 540 line 18" },
    ],
    "schedule-p.0.line.14_total_adjustments_preferences": [
      11_412,
      { cite: `${SCHEDULE_P}i::b02`, work: "line 1 alone" },
    ],
    "schedule-p.0.line.15_taxable_income": [
      20_188,
      { cite: `${SCHEDULE_P}i::b02`, work: "Form 540 line 19" },
    ],
    "schedule-p.1.line.19_combine_lines_14_through_18": [
      31_600,
      { cite: `${SCHEDULE_P}i::b03`, work: "11,412 + 20,188 = 31,600" },
    ],
    "schedule-p.1.line.21_alternative_minimum_taxable_income": [
      31_600,
      { cite: `${SCHEDULE_P}i::b03`, work: "31,600 - 0" },
    ],
    "schedule-p.1.line.22_exemption_amount": [
      92_749,
      { cite: `${SCHEDULE_P}ii::b01`, work: "a head of household" },
    ],
    "schedule-p.1.line.24_tentative_minimum_tax": [
      0,
      { cite: `${SCHEDULE_P}ii::b01`, work: "31,600 is under 92,749" },
    ],
    "schedule-p.1.line.25_regular_tax_before_credits": [
      202,
      { cite: `${SCHEDULE_P}ii::b01`, work: "Form 540 line 31" },
    ],
    "schedule-p.1.part3.3_excess_tax_offset_by_credits_col_c": [
      0,
      { cite: `${SCHEDULE_P}iii::b01`, work: "Form 540 line 35, 0, less 0" },
    ],
    /* Form FTB 3514. */
    "form-3514.0.line.2_federal_agi": [
      31_600,
      { cite: `${FORM_3514}i::b01`, work: "Form 1040 line 11b" },
    ],
    "form-3514.0.line.3_federal_eic": [
      3006,
      { cite: `${FORM_3514}i::b01`, work: "Form 1040 line 27a" },
    ],
    "form-3514.0.line.4_investment_income": [
      10,
      { cite: `${FORM_3514}ii::b01`, work: "Form 1040 line 2b" },
    ],
    "form-3514.1.line.13_ca_wages": [
      31_590,
      { cite: `${FORM_3514}iv::b01`, work: "her pay from both" },
    ],
    "form-3514.1.line.16_wages_less_lines_14_15": [
      31_590,
      { cite: `${FORM_3514}iv::b01`, work: "31,590 - 0 - 0" },
    ],
    "form-3514.1.line.19_ca_earned_income": [
      31_590,
      { cite: `${FORM_3514}iv::b01`, work: "line 16 alone" },
    ],
    "form-3514.1.line.20_ca_eitc": [
      40,
      {
        cite: "ca-3514-inst-2025::sec::primary-taxpayer-spouse-rdp-2::b39",
        work: "one child, row 31,551 to 31,600, which holds both her pay and her federal income",
      },
    ],
    "form-3514.2.line.23_ca_earned_income": [
      31_590,
      { cite: `${FORM_3514}vii::b01`, work: "line 19" },
    ],
    "form-3514.2.line.25_excess_over_threshold": [
      4165,
      { cite: `${FORM_3514}vii::b01`, work: "31,590 - 27,425 = 4,165" },
    ],
    "form-3514.2.line.28_yctc": [
      285,
      {
        cite: `${FORM_3514}vii::b02`,
        work: "Wren is under 6: 41.65 x 21.71 = 904.22; 1,189 - 904.22 = 284.78",
      },
    ],
    "form-540.line.71_ca_income_tax_withheld": [
      60,
      {
        cite: `${INSTRUCTIONS_540}line-71-california-income-tax-withheld::b01`,
        work: "box 17: 59.54",
      },
    ],
    "form-540.line.75_eitc": [40, { cite: `${FORM_3514}v::b01`, work: "form FTB 3514 line 20" }],
    "form-540.line.76_young_child_tax_credit": [
      285,
      { cite: `${FORM_3514}vii::b02`, work: "form FTB 3514 line 28" },
    ],
    "form-540.line.78_total_payments": [
      385,
      "tenforty",
      { cite: `${FORM_540}3::b01`, work: "60 + 40 + 285 = 385" },
    ],
    "form-540.line.93_payments_balance": [
      385,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "385 - 0" },
    ],
    "form-540.line.95_payments_after_isr_penalty": [
      385,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "both were covered all year" },
    ],
    "form-540.line.97_overpaid_tax": [
      385,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "385 - 0" },
    ],
    "form-540.line.99_overpaid_tax_available": [
      385,
      "tenforty",
      { cite: `${FORM_540}4::b01`, work: "385 - 0" },
    ],
    "form-540.line.115_refund_or_no_amount_due": [
      385,
      "tenforty",
      { cite: `${FORM_540}5::b01`, work: "line 99" },
    ],
  },
  /*
   * California's care credit (390) and renter's credit (120) with no tax left. The booklet:
   * "Your credits are not limited. Go to the instructions for line 40"
   * (ca-540-inst-2025::sec::box-c::b02), so 390, 120 and 510 stand on lines 40, 46 and 47. The
   * schedule: line 40 takes column (b) of Section A1 and line 46 that of Section B1
   * (ca-540-sched-p-inst-2025::sec::how-to-claim-your-credits::b01), so nothing stands there.
   * Line 48 is 0 either way.
   */
  notConfirmed: [
    "form-540.line.40_child_dependent_care_credit",
    "form-540.line.46_renters_credit",
    "form-540.line.47_total_credits",
  ],
};
