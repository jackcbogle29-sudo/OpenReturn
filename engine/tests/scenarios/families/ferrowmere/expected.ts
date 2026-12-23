import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the five documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree.
 * { cite, work } is a hand calculation from the text it names. No outside calculator
 * reads Form 540NR: every line of California is by hand.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const SCHEDULE_A = "irs-1040sa-face-2025::sec::face-page-1::b0";
const SCHEDULE_D = "irs-1040sd-face-2025::sec::face-part-";
const FORM_540NR = "ca-540nr-face-2025::sec::face-page-";
const SCHEDULE_CA = "ca-540nr-sched-ca-face-2025::sec::face-part-";
const SCHEDULE_D_540NR = "ca-540nr-sched-d-face-2025::sec::face-page-1::b0";
const BOOKLET = "ca-540nr-booklet-2025::sec::";

/*
 * The engine's Schedule A keeps the cents of its lines, against the project's rule. Every
 * total that follows is a dollar off: the tax is $29,115 there, and $1,010 is owed.
 */
const CENTS_IN_SCHEDULE_A =
  'The engine adds the lines of Schedule A with their cents: 7,488.44 + 2,871.36 is 10,359.80, so line 5d shows 10,360 under 7,488 and 2,871, and line 17 is 21,893.03. Schedule CA (540NR) and both returns take that on. "Add lines 5a through 5c" (irs-1040sa-face-2025::sec::face-page-1::b01) takes those lines in whole dollars (AGENTS.md, "Whole-dollar rounding convention").';

export const expected: FamilyExpected = {
  /*
   * Schedule A: state tax, property tax, interest and gifts are over the standard
   * deduction of $15,750. Schedule D and Form 8949: the broker did not report the basis
   * of the vested shares. The condo is on neither: all of the gain is excluded and no
   * Form 1099-S came (irs-1040sd-inst-2025::sec::sale-of-your-home::b01).
   * Form 540NR with Schedule CA (540NR): a resident of California from June 14, 2025.
   * Schedule D (540NR): part-year residents complete it for every gain
   * (ca-540nr-sched-d-inst-2025::sec::purpose::b01).
   * No Schedule B: the interest and the dividends are each $1,500 or less. No Form 8959
   * or 8960: Medicare wages and AGI are each under $200,000. No form FTB 3853: covered
   * all year. No Form 6251 and no Schedule P (540NR): each tentative tax is under the
   * regular one. No form FTB 3913: he claims no cost of the move.
   */
  files: [
    ...["form-1040", "schedule-a", "schedule-d", "form-8949"],
    ...["form-540nr", "schedule-ca-540nr", "schedule-d-540nr"],
  ],
  lines: {
    "form-1040.line.1a": [
      165_766,
      { cite: "irs-1040-inst-2025::sec::line-1a::b01", work: "one Form W-2: 165,766.07" },
    ],
    "form-1040.line.1z": [
      165_766,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2b": [
      1190,
      { cite: "irs-1040-inst-2025::sec::line-2b::b01", work: "61.40 + 1,128.37 = 1,189.77" },
    ],
    "form-1040.line.3a": [
      1202,
      { cite: "irs-1040-inst-2025::sec::line-3a::b01", work: "box 1b: 1,201.55" },
    ],
    "form-1040.line.3b": [
      1399,
      { cite: "irs-1040-inst-2025::sec::line-3b::b01", work: "box 1a: 1,398.72" },
    ],

    /* The two sales of vested shares, box B: the basis is what was pay when they vested. */
    "schedule-d.0.line.2_proceeds": [
      13_248,
      { cite: `${SCHEDULE_D}i::b01`, work: "5,713.40 + 7,534.45 = 13,247.85" },
    ],
    "schedule-d.0.line.2_cost": [
      10_323,
      { cite: `${SCHEDULE_D}i::b01`, work: "4,836.37 + 5,486.25 = 10,322.62" },
    ],
    "schedule-d.0.line.2_gain_loss": [
      2925,
      { cite: `${SCHEDULE_D}i::b01`, work: "13,248 - 10,323 = 2,925" },
    ],
    "schedule-d.0.line.7_net_short_term_gain_loss": [
      2925,
      "tenforty",
      { cite: `${SCHEDULE_D}i::b02`, work: "line 2 alone" },
    ],
    "schedule-d.0.line.8b_proceeds": [
      9215,
      { cite: `${SCHEDULE_D}ii::b01`, work: "Form 8949 box D, the fund: 9,214.77" },
    ],
    "schedule-d.0.line.8b_cost": [
      5724,
      { cite: `${SCHEDULE_D}ii::b01`, work: "Form 8949 box D, the fund: 5,724.18" },
    ],
    "schedule-d.0.line.8b_gain_loss": [
      3491,
      { cite: `${SCHEDULE_D}ii::b01`, work: "9,215 - 5,724 = 3,491" },
    ],
    "schedule-d.0.line.15_net_long_term_gain_loss": [
      3491,
      "tenforty",
      { cite: `${SCHEDULE_D}ii::b02`, work: "line 8b alone" },
    ],
    "schedule-d.1.line.16_combined_gain_loss": [
      6416,
      "tenforty",
      { cite: `${SCHEDULE_D}iii::b01`, work: "2,925 + 3,491 = 6,416" },
    ],
    "form-1040.line.7a": [
      6416,
      "taxcalc",
      "tenforty",
      { cite: "irs-1040-inst-2025::sec::line-7a::b01", work: "Schedule D line 16" },
    ],
    "form-1040.line.9": [
      174_771,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "165,766 + 1,190 + 1,399 + 6,416 = 174,771" },
    ],
    "form-1040.line.11a": [
      174_771,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}1::b04`, work: "174,771 - 0 = 174,771" },
    ],
    "form-1040.line.11b": [
      174_771,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "line 11a" },
    ],

    "schedule-a.0.line.1_medical_dental_expenses": [
      612,
      { cite: `${SCHEDULE_A}1`, work: "his answer: 612.40" },
    ],
    "schedule-a.0.line.2_agi_from_1040": [
      174_771,
      { cite: `${SCHEDULE_A}1`, work: "Form 1040 line 11b" },
    ],
    "schedule-a.0.line.3_agi_multiplied": [
      13_108,
      "tenforty",
      { cite: `${SCHEDULE_A}1`, work: "174,771 x 0.075 = 13,107.83, so none of the 612 counts" },
    ],
    "schedule-a.0.line.5a_state_local_income_or_sales_tax": [
      7488,
      {
        cite: "irs-1040sa-inst-2025::sec::state-and-local-income-taxes::b01",
        work: "box 17 6,318.42 + the SDI in box 14 1,170.02 = 7,488.44",
      },
    ],
    "schedule-a.0.line.5b_real_estate_taxes": [
      2871,
      { cite: `${SCHEDULE_A}1`, work: "his share of the bill to July 17: 2,871.36" },
    ],
    "schedule-a.0.line.5d_total_state_local_taxes": [
      10_359,
      "tenforty",
      { cite: `${SCHEDULE_A}1`, work: "7,488 + 2,871 = 10,359" },
    ],
    "schedule-a.0.line.5e_salt_cap": [
      10_359,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_A}1`, work: "under the limit of 40,000" },
    ],
    "schedule-a.0.line.7_total_taxes": [
      10_359,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 5e alone" },
    ],
    "schedule-a.0.line.8a_mortgage_interest_form1098": [
      4333,
      { cite: `${SCHEDULE_A}2`, work: "box 1: 4,333.23, on a loan of 162,892" },
    ],
    "schedule-a.0.line.8e_total_mortgage_interest_points": [
      4333,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 8a alone" },
    ],
    "schedule-a.0.line.10_total_interest": [
      4333,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 8e alone" },
    ],
    "schedule-a.0.line.11_gifts_cash_check": [
      7200,
      { cite: `${SCHEDULE_A}3`, work: "his answer: 7,200, far under 60% of the AGI" },
    ],
    "schedule-a.0.line.14_total_gifts": [
      7200,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_A}3`, work: "line 11 alone" },
    ],
    "schedule-a.0.line.17_total_itemized_deductions": [
      21_892,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_A}3`, work: "10,359 + 4,333 + 7,200 = 21,892" },
    ],
    "form-1040.line.12e": [
      21_892,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "Schedule A line 17, over the standard 15,750" },
    ],
    "form-1040.line.14": [
      21_892,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "line 12e alone" },
    ],
    "form-1040.line.15": [
      152_879,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "174,771 - 21,892 = 152,879" },
    ],
    /*
     * Qualified Dividends and Capital Gain Tax Worksheet: 1,202 + 3,491 = 4,693 at 15%
     * (the 0% rate ends at 48,350), and 148,186 by the Tax Computation Worksheet.
     */
    "form-1040.line.16": [
      29_116,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: "irs-1040-inst-2025::sec::2025-tax-computation-worksheet-line-16::b02",
        work: "148,186 x 0.24 - 7,153 = 28,411.64; 4,693 x 0.15 = 703.95; together 29,115.59",
      },
    ],
    "form-1040.line.18": [
      29_116,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "line 16 alone" },
    ],
    "form-1040.line.22": [
      29_116,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "no credit" },
    ],
    "form-1040.line.24": [
      29_116,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "no other tax" },
    ],
    "form-1040.line.25a": [
      28_105,
      {
        cite: "irs-1040-inst-2025::sec::line-25a-form-s-w-2::b01",
        work: "box 2: 28,104.87",
      },
    ],
    "form-1040.line.25d": [
      28_105,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25a alone" },
    ],
    "form-1040.line.33": [
      28_105,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25d alone" },
    ],
    /* No Form 2210: 28,105 is more than 90% of the tax, 26,204. */
    "form-1040.line.37": [
      1011,
      "tenforty",
      { cite: `${FORM_1040}2::b03`, work: "29,116 - 28,105 = 1,011" },
    ],

    /* Schedule CA (540NR), columns A and D: California counts no line of his otherwise. */
    "schedule-ca-540nr.0.line.1a_federal": [
      165_766,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Form 1040 line 1a" },
    ],
    "schedule-ca-540nr.0.line.1z_federal": [
      165_766,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 1a alone" },
    ],
    "schedule-ca-540nr.0.line.2b_federal": [
      1190,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Form 1040 line 2b" },
    ],
    "schedule-ca-540nr.0.line.3b_federal": [
      1399,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Form 1040 line 3b" },
    ],
    "schedule-ca-540nr.0.line.7a_federal": [
      6416,
      { cite: `${SCHEDULE_CA}ii::b02`, work: "Form 1040 line 7a" },
    ],
    "schedule-ca-540nr.2.line.b10_federal": [
      174_771,
      { cite: `${SCHEDULE_CA}ii::b05`, work: "165,766 + 1,190 + 1,399 + 6,416 = 174,771" },
    ],
    "schedule-ca-540nr.3.line.c27_federal": [
      174_771,
      { cite: `${SCHEDULE_CA}ii::b07`, work: "174,771 - 0 = 174,771, Form 1040 line 11b" },
    ],
    "schedule-ca-540nr.3.line.c27_total_ca_law": [
      174_771,
      { cite: `${SCHEDULE_CA}ii::b07`, work: "174,771 - 0 + 0 = 174,771" },
    ],

    /*
     * Schedule D (540NR): the same three sales, with the same basis for California. The
     * condo's gain is excluded there too (ca-rtc-2025::sec::s17152::a).
     */
    "schedule-d-540nr.0.line.4": [
      6416,
      { cite: `${SCHEDULE_D_540NR}1`, work: "877 + 2,048 + 3,491 = 6,416" },
    ],
    "schedule-d-540nr.0.line.8": [
      6416,
      { cite: `${SCHEDULE_D_540NR}1`, work: "6,416 - 0: no loss and none from 2024" },
    ],
    "schedule-d-540nr.0.line.10": [
      6416,
      { cite: `${SCHEDULE_D_540NR}1`, work: "Form 1040 line 7a" },
    ],
    "schedule-d-540nr.0.line.11": [6416, { cite: `${SCHEDULE_D_540NR}1`, work: "line 8" }],

    /* Column E: what he earned or received as a resident, from June 14. */
    "schedule-ca-540nr.0.line.1a_ca_amounts": [
      89_828,
      {
        cite: `${BOOKLET}section-a-2::b01`,
        work: "14 paydays of 5,480.77 + shares vested after the move 21,862.50 - 1,092.00 of health and dental - 7,673.08 to the 401(k) = 89,828.20, box 16",
      },
    ],
    "schedule-ca-540nr.0.line.1z_ca_amounts": [
      89_828,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 1a alone" },
    ],
    "schedule-ca-540nr.0.line.2b_ca_amounts": [
      1153,
      {
        cite: `${BOOKLET}line-2-taxable-interest-2::b01`,
        work: "Copperline, opened in July, 1,128.37 + First Prairie from June 14 24.90 = 1,153.27",
      },
    ],
    "schedule-ca-540nr.0.line.3b_ca_amounts": [
      1080,
      {
        cite: `${BOOKLET}line-3-ordinary-dividends-2::b01`,
        work: "June 20 292.47 + 48.80, September 19 299.60 + 49.98, December 22 336.57 + 52.86 = 1,080.28",
      },
    ],
    "schedule-ca-540nr.0.line.7a_ca_amounts": [
      5539,
      {
        cite: "ca-540nr-sched-d-inst-2025::sec::part-year-residents::b01",
        work: "worksheet column C, sold after June 13: the fund on June 30 3,491 + the shares on September 10 2,048 = 5,539",
      },
    ],
    "schedule-ca-540nr.2.line.b10_ca_amounts": [
      97_600,
      { cite: `${SCHEDULE_CA}ii::b05`, work: "89,828 + 1,153 + 1,080 + 5,539 = 97,600" },
    ],
    "schedule-ca-540nr.3.line.c27_ca_amounts": [
      97_600,
      { cite: `${SCHEDULE_CA}ii::b07`, work: "97,600 - 0 = 97,600" },
    ],

    /* Part III: the federal Schedule A without the state's income tax and SDI. */
    "schedule-ca-540nr.3.part3.5a_taxes_federal": [
      7488,
      { cite: `${SCHEDULE_CA}iii::b01`, work: "Schedule A line 5a" },
    ],
    "schedule-ca-540nr.3.part3.5a_taxes_subtractions": [
      7488,
      { cite: `${BOOKLET}line-5a-state-and-local-taxes::b01`, work: "all of it: 6,318 + 1,170" },
    ],
    "schedule-ca-540nr.3.part3.5b_taxes_federal": [
      2871,
      { cite: `${SCHEDULE_CA}iii::b01`, work: "Schedule A line 5b" },
    ],
    "schedule-ca-540nr.3.part3.5d_taxes_federal": [
      10_359,
      { cite: `${SCHEDULE_CA}iii::b01`, work: "7,488 + 2,871 = 10,359" },
    ],
    "schedule-ca-540nr.3.part3.5e_taxes_federal": [
      10_359,
      { cite: `${SCHEDULE_CA}iii::b01`, work: "the smaller of 10,359 and 40,000" },
    ],
    "schedule-ca-540nr.3.part3.5e_taxes_subtractions": [
      7488,
      { cite: `${SCHEDULE_CA}iii::b01`, work: "line 5a, column B" },
    ],
    "schedule-ca-540nr.3.part3.10_interest_federal": [
      4333,
      { cite: `${SCHEDULE_CA}iii::b02`, work: "Schedule A line 10" },
    ],
    "schedule-ca-540nr.3.part3.14_charity_federal": [
      7200,
      { cite: `${SCHEDULE_CA}iii::b02`, work: "Schedule A line 14" },
    ],
    "schedule-ca-540nr.4.part3.17_itemized_subtotal_federal": [
      21_892,
      { cite: `${SCHEDULE_CA}iii-2::b01`, work: "10,359 + 4,333 + 7,200 = 21,892" },
    ],
    "schedule-ca-540nr.4.part3.17_itemized_subtotal_subtractions": [
      7488,
      { cite: `${SCHEDULE_CA}iii-2::b01`, work: "line 5e alone" },
    ],
    "schedule-ca-540nr.4.part3.18_itemized_total_combined": [
      14_404,
      { cite: `${SCHEDULE_CA}iii-2::b01`, work: "21,892 - 7,488 + 0 = 14,404" },
    ],
    "schedule-ca-540nr.4.part3.26_total_itemized_deductions": [
      14_404,
      { cite: `${SCHEDULE_CA}iii-2::b01`, work: "line 18 alone: no job expenses" },
    ],
    "schedule-ca-540nr.4.part3.28_itemized_after_adjustments": [
      14_404,
      { cite: `${SCHEDULE_CA}iii-2::b01`, work: "14,404 + 0 = 14,404" },
    ],
    "schedule-ca-540nr.4.part3.29_itemized_after_agi_limit": [
      14_404,
      {
        cite: `${BOOKLET}line-29-california-itemized-deductions::b01`,
        work: "line 28: the federal AGI of 174,771 is not over 252,203",
      },
    ],
    "schedule-ca-540nr.4.part3.30_itemized_or_standard_deduction": [
      14_404,
      { cite: `${SCHEDULE_CA}iii-2::b02`, work: "over the standard 5,706" },
    ],

    /* Part IV: his deductions by the part of the income that California taxes. */
    "schedule-ca-540nr.4.part4.1_california_agi": [
      97_600,
      { cite: `${SCHEDULE_CA}iv::b01`, work: "Part II line 27, column E" },
    ],
    "schedule-ca-540nr.4.part4.2_deductions_from_line_30": [
      14_404,
      { cite: `${SCHEDULE_CA}iv::b01`, work: "Part III line 30" },
    ],
    "schedule-ca-540nr.4.part4.4_california_deductions_prorated": [
      8043,
      {
        cite: `${BOOKLET}line-3-deduction-percentage::b01`,
        work: "97,600 / 174,771 = 0.55845, line 3 is 0.5584; 14,404 x 0.5584 = 8,043.19",
      },
    ],
    "schedule-ca-540nr.4.part4.5_california_taxable_income": [
      89_557,
      { cite: `${SCHEDULE_CA}iv::b01`, work: "97,600 - 8,043 = 89,557" },
    ],

    "form-540nr.0.line.7_personal_exemption_count": [
      1,
      { cite: `${FORM_540NR}1::b02`, work: "box 1 (single): 1" },
    ],
    "form-540nr.0.line.7_personal_exemption_amount": [
      153,
      { cite: `${FORM_540NR}1::b02`, work: "1 x 153 = 153" },
    ],
    "form-540nr.1.line.11_total_exemption_amount": [
      153,
      { cite: `${FORM_540NR}2::b01`, work: "line 7 alone" },
    ],
    "form-540nr.1.line.12_state_wages": [
      89_828,
      { cite: `${BOOKLET}line-12-california-wages::b01`, work: "box 16: 89,828.20" },
    ],
    "form-540nr.1.line.13_federal_agi": [
      174_771,
      { cite: `${FORM_540NR}2::b01`, work: "Form 1040 line 11b" },
    ],
    "form-540nr.1.line.15_agi_before_additions": [
      174_771,
      { cite: `${FORM_540NR}2::b01`, work: "174,771 - 0 = 174,771" },
    ],
    "form-540nr.1.line.17_agi_all_sources": [
      174_771,
      { cite: `${FORM_540NR}2::b01`, work: "174,771 + 0, as Schedule CA line 27, column D" },
    ],
    "form-540nr.1.line.18_deductions": [
      14_404,
      { cite: `${FORM_540NR}2::b01`, work: "Schedule CA (540NR) Part III line 30" },
    ],
    "form-540nr.1.line.19_total_taxable_income": [
      160_367,
      { cite: `${FORM_540NR}2::b01`, work: "174,771 - 14,404 = 160,367" },
    ],
    /* The tax on all of his income, as if he had lived in California all year. */
    "form-540nr.1.line.31_tax_amount": [
      11_353,
      {
        cite: `${BOOKLET}schedule-x::b01`,
        work: "Schedule X: 3,201.97 + 9.3% of (160,367 - 72,724) = 3,201.97 + 8,150.80 = 11,352.77",
      },
    ],
    "form-540nr.1.line.32_ca_agi": [
      97_600,
      { cite: `${FORM_540NR}2::b01`, work: "Schedule CA (540NR) Part IV line 1" },
    ],
    "form-540nr.1.line.35_ca_taxable_income": [
      89_557,
      { cite: `${FORM_540NR}2::b01`, work: "Schedule CA (540NR) Part IV line 5" },
    ],
    "form-540nr.1.line.37_ca_tax_before_exemption_credits": [
      6341,
      {
        cite: `${BOOKLET}line-36-ca-tax-rate::b01`,
        work: "11,353 / 160,367 = 0.07079, line 36 is 0.0708; 89,557 x 0.0708 = 6,340.64",
      },
    ],
    "form-540nr.1.line.39_ca_prorated_exemption_credits": [
      85,
      {
        cite: `${BOOKLET}line-38-ca-exemption-credit-percentage::b01`,
        work: "89,557 / 160,367 = 0.55845, line 38 is 0.5585; 153 x 0.5585 = 85.45",
      },
    ],
    "form-540nr.1.line.40_ca_regular_tax_before_credits": [
      6256,
      { cite: `${FORM_540NR}2::b02`, work: "6,341 - 85 = 6,256" },
    ],
    "form-540nr.1.line.42_tax_before_special_credits": [
      6256,
      { cite: `${FORM_540NR}2::b02`, work: "line 40 alone" },
    ],
    /* No renter's credit: the income is over the limit for a single person, $53,994. */
    "form-540nr.2.line.63_tax_after_credits": [
      6256,
      { cite: `${FORM_540NR}3::b01`, work: "6,256 - 0 = 6,256" },
    ],
    "form-540nr.2.line.74_total_tax": [
      6256,
      { cite: `${FORM_540NR}3::b01`, work: "line 63 alone" },
    ],
    "form-540nr.2.line.81_ca_income_tax_withheld": [
      6318,
      {
        cite: `${BOOKLET}line-81-california-income-tax-withheld::b01`,
        work: "box 17: 6,318.42",
      },
    ],
    "form-540nr.2.line.88_total_payments": [
      6318,
      { cite: `${FORM_540NR}3::b01`, work: "line 81 alone: SDI is no payment and has no excess" },
    ],
    "form-540nr.2.line.92_payments_after_isr_penalty": [
      6318,
      { cite: `${FORM_540NR}3::b02`, work: "6,318 - 0: covered all year" },
    ],
    "form-540nr.2.line.101_overpaid_tax": [
      62,
      { cite: `${FORM_540NR}3::b02`, work: "6,318 - 6,256 = 62" },
    ],
    "form-540nr.2.line.103_overpaid_tax_available": [
      62,
      { cite: `${FORM_540NR}3::b02`, work: "nothing applied to 2026" },
    ],
    "form-540nr.4.line.125_refund_or_no_amount_due": [
      62,
      { cite: `${FORM_540NR}5::b01`, work: "all of line 103 is refunded" },
    ],
  },
  engineErrors: Object.fromEntries(
    [
      "form-1040.line.12e",
      "form-1040.line.14",
      "form-1040.line.15",
      "form-1040.line.16",
      "form-1040.line.18",
      "form-1040.line.22",
      "form-1040.line.24",
      "form-1040.line.37",
      "schedule-a.0.line.5d_total_state_local_taxes",
      "schedule-a.0.line.5e_salt_cap",
      "schedule-a.0.line.7_total_taxes",
      "schedule-a.0.line.17_total_itemized_deductions",
      "form-540nr.1.line.18_deductions",
      "form-540nr.1.line.19_total_taxable_income",
      "form-540nr.1.line.35_ca_taxable_income",
      "schedule-ca-540nr.3.part3.5d_taxes_federal",
      "schedule-ca-540nr.3.part3.5e_taxes_federal",
      "schedule-ca-540nr.4.part3.17_itemized_subtotal_federal",
      "schedule-ca-540nr.4.part3.18_itemized_total_combined",
      "schedule-ca-540nr.4.part3.26_total_itemized_deductions",
      "schedule-ca-540nr.4.part3.28_itemized_after_adjustments",
      "schedule-ca-540nr.4.part3.29_itemized_after_agi_limit",
      "schedule-ca-540nr.4.part3.30_itemized_or_standard_deduction",
      "schedule-ca-540nr.4.part4.2_deductions_from_line_30",
      "schedule-ca-540nr.4.part4.4_california_deductions_prorated",
      "schedule-ca-540nr.4.part4.5_california_taxable_income",
    ].map((id) => [id, CENTS_IN_SCHEDULE_A]),
  ),
};
