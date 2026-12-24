import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the eight documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree. No tool works
 * out Schedule E and Form 8582: they were given Schedule 1 line 5 and the business deduction.
 * { cite, work } is a hand calculation from the text it names. A line that adds or
 * subtracts other lines takes them in whole dollars, as the form prints them.
 */
/* No effect on the tax: 40,667 either way. */
const CENTS_ON_LINE_19 =
  'The engine carries the cents of the Treasury interest (871.35, Schedule CA line 2b) and of the mortgage interest (17,257.44): 547,175.65 - 33,306.45 = 513,869.20, so line 19 shows 513,869 under 547,176 and 33,306. "Subtract line 18 from line 17" (ca-540-face-2025::sec::face-page-2::b02) takes those lines in whole dollars (AGENTS.md, "Whole-dollar rounding convention").';

const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const INSTRUCTIONS = "irs-1040-inst-2025::sec::";
const SCHEDULE_1 = "irs-1040s1-face-2025::sec::face-part-i::b0";
const SCHEDULE_2 = "irs-1040s2-face-2025::sec::face-part-ii";
const SCHEDULE_3 = "irs-1040s3-face-2025::sec::face-part-i::b0";
const SCHEDULE_A = "irs-1040sa-face-2025::sec::face-page-1::b0";
const SCHEDULE_A_INSTRUCTIONS = "irs-1040sa-inst-2025::sec::";
const SCHEDULE_B = "irs-1040sb-face-2025::sec::face-part-";
const SCHEDULE_E = "irs-1040se-face-2025::sec::face-part-";
const SCHEDULE_8812 = "irs-1040s8-face-2025::sec::face-part-i::b0";
const FORM_8582 = "irs-8582-face-2025::sec::face-";
const FORM_8959 = "irs-8959-face-2025::sec::face-part-";
const FORM_8960 = "irs-8960-face-2025::sec::face-part-";
const FORM_8995A = "irs-8995a-face-2025::sec::face-part-";
const FORM_540 = "ca-540-face-2025::sec::face-page-";
const INSTRUCTIONS_540 = "ca-540-inst-2025::sec::";
const SCHEDULE_CA = "ca-540-sched-ca-face-2025::sec::face-part-";
const SCHEDULE_CA_INSTRUCTIONS = "ca-540-sched-ca-inst-2025::sec::";

export const expected: FamilyExpected = {
  /*
   * Form 1040 with Schedule A: the taxes, the interest and the gifts are over the standard
   * deduction. Schedule B: interest and dividends over $1,500. Schedule E with Schedule 1: the
   * condo and the partnership. Schedule 2 with Forms 8959 and 8960: wages and income over
   * $250,000. Schedule 3: a foreign tax of $59, with no Form 1116 up to $600. Schedule 8812: it
   * works out that nothing is left of the credits for the two children. No text says that it must
   * be attached then.
   * Form 8582: the condo and the car washes both earn, and "Form 8582 must generally be filed by
   * taxpayers who have an overall gain" from passive activities (irs-8582-inst-2025::sec::what-s-new::b02);
   * the exception is for rentals alone, with an income of $100,000 at most.
   * Form 8995-A, not 8995: the taxable income is over $394,600. No Schedule C of it: no loss.
   * No Schedule D: the only gains are the distributions of the funds (Form 1040 line 7a). No Form
   * 4562: the condo was let in 2019. No Form 6251: 101,101 on its line 7 is under the regular tax,
   * 110,403. No Form 2210: 108,145 was withheld, over 90% of the tax of 114,561.
   * Form 540 with Schedule CA: the interest on U.S. obligations is not California income, and
   * the itemized deductions differ. No form FTB 3801: no passive activity has a loss, of this
   * year or an earlier one (ca-3801-inst-2025::sec::b-who-must-file::b01). No form FTB 3885A: it is
   * for a depreciation that differs. No Schedule D (540): the distributions are the same for
   * California. No Schedule P (540): it is worked out, but attached only for a tax, a credit or an
   * adjustment that is not here (ca-540-sched-p-inst-2025::sec::b-who-must-file::b01).
   */
  files: [
    "form-1040",
    "schedule-a",
    "schedule-b",
    "form-8582",
    "schedule-e",
    "schedule-1",
    "schedule-2",
    "schedule-3",
    "schedule-8812",
    "form-8959",
    "form-8960",
    "form-8995-a",
    "schedule-ca",
    "form-540",
  ],
  lines: {
    "form-1040.line.1a": [
      508_304,
      { cite: `${INSTRUCTIONS}line-1a::b01`, work: "290,646.50 + 217,657.04 = 508,303.54" },
    ],
    "form-1040.line.1z": [
      508_304,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    /* Schedule B. The broker is one row: "enter the total interest shown on that form". */
    "schedule-b.0.line.1_amount_1": [
      5013,
      { cite: `${SCHEDULE_B}i::b01`, work: "Alderstone: 5,012.86" },
    ],
    "schedule-b.0.line.1_amount_2": [
      1312,
      { cite: `${SCHEDULE_B}i::b01`, work: "Kittiwake: 1,312.40" },
    ],
    "schedule-b.0.line.1_amount_3": [
      933,
      { cite: `${SCHEDULE_B}i::b01`, work: "Harrowick, boxes 1 and 3: 61.18 + 871.35 = 932.53" },
    ],
    "schedule-b.0.line.1_amount_4": [
      58,
      { cite: `${SCHEDULE_B}i::b01`, work: "the car washes: box 5 of the K-1" },
    ],
    "schedule-b.0.line.2_total_interest": [
      7316,
      { cite: `${SCHEDULE_B}i::b01`, work: "5,013 + 1,312 + 933 + 58 = 7,316" },
    ],
    "schedule-b.0.line.4_taxable_interest": [
      7316,
      { cite: `${SCHEDULE_B}i::b01`, work: "7,316 - 0" },
    ],
    "schedule-b.0.line.5_amount_1": [
      19_442,
      { cite: `${SCHEDULE_B}ii::b01`, work: "Harrowick, box 1a: 19,442.07" },
    ],
    "schedule-b.0.line.6_total_ordinary_dividends": [
      19_442,
      { cite: `${SCHEDULE_B}ii::b01`, work: "Harrowick alone" },
    ],
    "form-1040.line.2b": [
      7316,
      {
        cite: `${INSTRUCTIONS}line-2b::b01`,
        work: "5,012.86 + 1,312.40 + 61.18 + 871.35 + 58 = 7,315.79",
      },
    ],
    "form-1040.line.3a": [
      16_036,
      { cite: `${INSTRUCTIONS}line-3a::b01`, work: "box 1b: 16,035.90" },
    ],
    "form-1040.line.3b": [
      19_442,
      { cite: `${INSTRUCTIONS}line-3b::b01`, work: "box 1a: 19,442.07" },
    ],
    "form-1040.line.7a": [
      1913,
      "taxcalc",
      "tenforty",
      { cite: `${INSTRUCTIONS}line-7a::b01`, work: "box 2a, the only gain of the year: 1,913.28" },
    ],
    /* Schedule E: the condo, each line in whole dollars. With cents the profit would be 1,311. */
    "schedule-e.0.line.3_rents_received_a": [
      25_140,
      { cite: `${SCHEDULE_E}i::b01`, work: "12 months of 2,095" },
    ],
    "schedule-e.0.line.9_insurance_a": [801, { cite: `${SCHEDULE_E}i::b01`, work: "801.35" }],
    "schedule-e.0.line.12_mortgage_interest_a": [
      6318,
      { cite: `${SCHEDULE_E}i::b02`, work: "Form 1098 of Cedar Gate: 6,317.54" },
    ],
    "schedule-e.0.line.14_repairs_a": [965, { cite: `${SCHEDULE_E}i::b02`, work: "964.55" }],
    "schedule-e.0.line.16_taxes_a": [3987, { cite: `${SCHEDULE_E}i::b02`, work: "3,986.71" }],
    "schedule-e.0.line.18_depreciation_or_depletion_a": [
      6767,
      {
        cite: "irs-1040se-inst-2025::sec::line-18::b01",
        work: "(262,000 x 64% + 18,400) / 27.5 = 6,766.55, let since 2019, so no Form 4562",
      },
    ],
    "schedule-e.0.line.19_other_a": [
      4992,
      { cite: `${SCHEDULE_E}i::b02`, work: "the dues, 12 months of 416" },
    ],
    "schedule-e.0.line.20_total_expenses_a": [
      23_830,
      { cite: `${SCHEDULE_E}i::b02`, work: "801 + 6,318 + 965 + 3,987 + 6,767 + 4,992 = 23,830" },
    ],
    "schedule-e.0.line.21_income_or_loss_a": [
      1310,
      { cite: `${SCHEDULE_E}i::b02`, work: "25,140 - 23,830 = 1,310" },
    ],
    "schedule-e.0.line.23a_total_rents": [
      25_140,
      { cite: `${SCHEDULE_E}i::b02`, work: "one property" },
    ],
    "schedule-e.0.line.23c_total_mortgage_interest": [
      6318,
      { cite: `${SCHEDULE_E}i::b02`, work: "one property" },
    ],
    "schedule-e.0.line.23d_total_depreciation": [
      6767,
      { cite: `${SCHEDULE_E}i::b02`, work: "one property" },
    ],
    "schedule-e.0.line.23e_total_expenses": [
      23_830,
      { cite: `${SCHEDULE_E}i::b02`, work: "one property" },
    ],
    "schedule-e.0.line.24_income": [1310, { cite: `${SCHEDULE_E}i::b02`, work: "line 21" }],
    "schedule-e.0.line.26_total_income_or_loss": [
      1310,
      { cite: `${SCHEDULE_E}i::b03`, work: "1,310 - 0" },
    ],
    "schedule-e.1.line.28_row_a_col_h_passive_income": [
      9762,
      {
        cite: `${SCHEDULE_E}ii::b02`,
        work: "box 1 of the K-1: a limited partner who does not work there",
      },
    ],
    "schedule-e.1.line.29a_totals_col_h": [9762, { cite: `${SCHEDULE_E}ii::b02`, work: "one row" }],
    "schedule-e.1.line.30_add_income_columns": [
      9762,
      { cite: `${SCHEDULE_E}ii::b02`, work: "9,762 + 0" },
    ],
    "schedule-e.1.line.32_total_partnership_s_corp_income": [
      9762,
      { cite: `${SCHEDULE_E}ii::b02`, work: "9,762 - 0" },
    ],
    "schedule-e.1.line.41_total_income_or_loss": [
      11_072,
      { cite: `${SCHEDULE_E}v::b01`, work: "1,310 + 9,762 = 11,072" },
    ],
    /* Form 8582: "If this line is zero or more, stop here and include this form with your return". */
    "form-8582.0.part4.row_1_col_a_net_income": [
      1310,
      { cite: `${FORM_8582}part-iv::b01`, work: "the condo: they manage it" },
    ],
    "form-8582.0.part4.row_1_col_d_gain": [
      1310,
      { cite: `${FORM_8582}part-iv::b01`, work: "1,310 - 0" },
    ],
    "form-8582.0.line.1a_rental_net_income": [
      1310,
      { cite: `${FORM_8582}header::b01`, work: "Part IV" },
    ],
    "form-8582.0.line.1d_rental_combined": [
      1310,
      { cite: `${FORM_8582}header::b01`, work: "1,310 - 0 - 0" },
    ],
    "form-8582.1.part5.row_1_col_a_net_income": [
      9762,
      { cite: `${FORM_8582}part-v::b01`, work: "the car washes" },
    ],
    "form-8582.1.part5.row_1_col_d_gain": [
      9762,
      { cite: `${FORM_8582}part-v::b01`, work: "9,762 - 0" },
    ],
    "form-8582.0.line.2a_other_net_income": [
      9762,
      { cite: `${FORM_8582}header::b01`, work: "Part V" },
    ],
    "form-8582.0.line.2d_other_combined": [
      9762,
      { cite: `${FORM_8582}header::b01`, work: "9,762 - 0 - 0" },
    ],
    "form-8582.0.line.3_combined": [
      11_072,
      { cite: `${FORM_8582}header::b02`, work: "1,310 + 9,762 = 11,072" },
    ],
    "schedule-1.0.line.5": [11_072, { cite: `${SCHEDULE_1}1`, work: "Schedule E line 41" }],
    "schedule-1.0.line.10": [11_072, "tenforty", { cite: `${SCHEDULE_1}2`, work: "line 5 alone" }],
    "form-1040.line.8": [
      11_072,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "Schedule 1 line 10" },
    ],
    "form-1040.line.9": [
      548_047,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "508,304 + 7,316 + 19,442 + 1,913 + 11,072 = 548,047" },
    ],
    "form-1040.line.11a": [
      548_047,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}1::b04`, work: "548,047 - 0" },
    ],
    "form-1040.line.11b": [
      548_047,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "line 11a" },
    ],
    /* Schedule A. The limit on state taxes falls by 30 cents for each dollar of income over 500,000. */
    "schedule-a.0.line.1_medical_dental_expenses": [
      3480,
      { cite: `${SCHEDULE_A}1`, work: "their answer: 3,480.15" },
    ],
    "schedule-a.0.line.2_agi_from_1040": [
      548_047,
      { cite: `${SCHEDULE_A}1`, work: "Form 1040 line 11b" },
    ],
    "schedule-a.0.line.3_agi_multiplied": [
      41_104,
      "tenforty",
      { cite: `${SCHEDULE_A}1`, work: "548,047 x 0.075 = 41,103.53, so none of the 3,480 counts" },
    ],
    "schedule-a.0.line.5a_state_local_income_or_sales_tax": [
      55_428,
      {
        cite: `${SCHEDULE_A_INSTRUCTIONS}state-and-local-income-taxes::b01`,
        work: "box 17 22,294.04 + 15,440.92, SDI 3,769.76 + 2,839.47, and 11,084 paid in April 2025 for 2024 = 55,428.19",
      },
    ],
    "schedule-a.0.line.5b_real_estate_taxes": [
      12_706,
      {
        cite: `${SCHEDULE_A}1`,
        work: "11,622.11 from escrow + the supplemental bill 1,083.90 = 12,706.01",
      },
    ],
    "schedule-a.0.line.5c_personal_property_taxes": [
      611,
      { cite: `${SCHEDULE_A}1`, work: "their answer: 611" },
    ],
    "schedule-a.0.line.5d_total_state_local_taxes": [
      68_745,
      "tenforty",
      { cite: `${SCHEDULE_A}1`, work: "55,428 + 12,706 + 611 = 68,745" },
    ],
    "schedule-a.0.line.5e_salt_cap": [
      25_586,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: `${SCHEDULE_A_INSTRUCTIONS}interest-you-paid::b03`,
        work: "(548,047 - 500,000) x 0.30 = 14,414; 40,000 - 14,414 = 25,586, over the 10,000 that is always left",
      },
    ],
    "schedule-a.0.line.7_total_taxes": [
      25_586,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 5e alone" },
    ],
    "schedule-a.0.line.8a_mortgage_interest_form1098": [
      17_257,
      {
        cite: `${SCHEDULE_A}2`,
        work: "box 1 of Winterbourne: 17,257.44, on a loan of 607,463 to buy the home",
      },
    ],
    "schedule-a.0.line.8e_total_mortgage_interest_points": [
      17_257,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 8a alone" },
    ],
    "schedule-a.0.line.10_total_interest": [
      17_257,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 8e alone" },
    ],
    "schedule-a.0.line.11_gifts_cash_check": [
      5350,
      { cite: `${SCHEDULE_A}3`, work: "their answer: 5,350" },
    ],
    "schedule-a.0.line.14_total_gifts": [
      5350,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_A}3`, work: "line 11 alone" },
    ],
    "schedule-a.0.line.17_total_itemized_deductions": [
      48_193,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_A}3`, work: "25,586 + 17,257 + 5,350 = 48,193" },
    ],
    "form-1040.line.12e": [
      48_193,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "Schedule A line 17, over the standard 31,500" },
    ],
    /* Form 8995-A: the car washes. The condo is no trade or business. No Part III: 499,854 is over 494,600. */
    "form-8995-a.0.line.2_a": [
      9762,
      { cite: `${FORM_8995A}ii::b01`, work: "the statement of the K-1 (box 20, code Z)" },
    ],
    "form-8995-a.0.line.3_a": [
      1952,
      { cite: `${FORM_8995A}ii::b01`, work: "9,762 x 20% = 1,952.40" },
    ],
    "form-8995-a.0.line.4_a": [
      18_940,
      { cite: `${FORM_8995A}ii::b01`, work: "the wages on the statement" },
    ],
    "form-8995-a.0.line.5_a": [9470, { cite: `${FORM_8995A}ii::b01`, work: "18,940 x 50%" }],
    "form-8995-a.0.line.6_a": [4735, { cite: `${FORM_8995A}ii::b01`, work: "18,940 x 25%" }],
    "form-8995-a.0.line.7_a": [
      131_485,
      { cite: `${FORM_8995A}ii::b01`, work: "the property on the statement" },
    ],
    "form-8995-a.0.line.8_a": [
      3287,
      { cite: `${FORM_8995A}ii::b01`, work: "131,485 x 2.5% = 3,287.13" },
    ],
    "form-8995-a.0.line.9_a": [
      8022,
      { cite: `${FORM_8995A}ii::b01`, work: "4,735 + 3,287 = 8,022" },
    ],
    "form-8995-a.0.line.10_a": [
      9470,
      { cite: `${FORM_8995A}ii::b01`, work: "the greater of 9,470 and 8,022" },
    ],
    "form-8995-a.0.line.11_a": [
      1952,
      { cite: `${FORM_8995A}ii::b01`, work: "the smaller of 1,952 and 9,470" },
    ],
    "form-8995-a.0.line.13_a": [
      1952,
      { cite: `${FORM_8995A}ii::b01`, work: "line 11: there is no line 12" },
    ],
    "form-8995-a.0.line.15_a": [1952, { cite: `${FORM_8995A}ii::b01`, work: "1,952 - 0" }],
    "form-8995-a.0.line.16": [1952, { cite: `${FORM_8995A}ii::b01`, work: "one business" }],
    "form-8995-a.1.line.27": [1952, { cite: `${FORM_8995A}iv::b01`, work: "line 16" }],
    "form-8995-a.1.line.32": [1952, { cite: `${FORM_8995A}iv::b01`, work: "1,952 + 0" }],
    "form-8995-a.1.line.33": [
      499_854,
      { cite: `${FORM_8995A}iv::b01`, work: "548,047 - 48,193 = 499,854" },
    ],
    "form-8995-a.1.line.34": [
      17_949,
      { cite: `${FORM_8995A}iv::b01`, work: "16,036 + 1,913 = 17,949" },
    ],
    "form-8995-a.1.line.35": [
      481_905,
      { cite: `${FORM_8995A}iv::b01`, work: "499,854 - 17,949 = 481,905" },
    ],
    "form-8995-a.1.line.36": [
      96_381,
      { cite: `${FORM_8995A}iv::b01`, work: "481,905 x 20% = 96,381" },
    ],
    "form-8995-a.1.line.37": [
      1952,
      { cite: `${FORM_8995A}iv::b01`, work: "the smaller of 1,952 and 96,381" },
    ],
    "form-8995-a.1.line.39": [1952, { cite: `${FORM_8995A}iv::b02`, work: "1,952 + 0" }],
    "form-1040.line.13a": [
      1952,
      "taxcalc",
      { cite: `${FORM_1040}2::b01`, work: "Form 8995-A line 39" },
    ],
    "form-1040.line.14": [
      50_145,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "48,193 + 1,952 = 50,145" },
    ],
    "form-1040.line.15": [
      497_902,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "548,047 - 50,145 = 497,902" },
    ],
    "form-1040.line.16": [
      110_403,
      "taxcalc",
      "tenforty",
      {
        cite: `${INSTRUCTIONS}2025-tax-computation-worksheet-line-16::b02`,
        work: "dividends and distributions 17,949 x 15% = 2,692; the other 479,953 x 32% - 45,874 = 107,711; 107,711 + 2,692 = 110,403",
      },
    ],
    "form-1040.line.18": [
      110_403,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "110,403 + 0" },
    ],
    /* Schedule 8812: Casper is 13, Elodie turned 17. Line 12: "No. Stop here", so Form 1040 line 19 stays empty. */
    "schedule-8812.0.line.1_form_1040_line_11a": [
      548_047,
      { cite: `${SCHEDULE_8812}1`, work: "Form 1040 line 11a" },
    ],
    "schedule-8812.0.line.3_modified_agi": [
      548_047,
      { cite: `${SCHEDULE_8812}1`, work: "548,047 + 0" },
    ],
    "schedule-8812.0.line.4_qualifying_children_under_17": [
      1,
      { cite: `${SCHEDULE_8812}1`, work: "born in August 2012" },
    ],
    "schedule-8812.0.line.5_qualifying_children_times_2200": [
      2200,
      { cite: `${SCHEDULE_8812}1`, work: "1 x 2,200" },
    ],
    "schedule-8812.0.line.6_other_dependents": [
      1,
      { cite: `${SCHEDULE_8812}1`, work: "born in March 2008" },
    ],
    "schedule-8812.0.line.7_other_dependents_times_500": [
      500,
      { cite: `${SCHEDULE_8812}1`, work: "1 x 500" },
    ],
    "schedule-8812.0.line.8_total_credit_before_limit": [
      2700,
      { cite: `${SCHEDULE_8812}1`, work: "2,200 + 500 = 2,700" },
    ],
    "schedule-8812.0.line.9_filing_status_threshold": [
      400_000,
      { cite: `${SCHEDULE_8812}1`, work: "married filing jointly" },
    ],
    "schedule-8812.0.line.10_excess_over_threshold": [
      149_000,
      { cite: `${SCHEDULE_8812}1`, work: "148,047, up to the next 1,000" },
    ],
    "schedule-8812.0.line.11_phaseout_amount": [
      7450,
      { cite: `${SCHEDULE_8812}2`, work: "149,000 x 5% = 7,450, more than the 2,700" },
    ],
    "schedule-3.0.line.1": [
      59,
      {
        cite: `${INSTRUCTIONS}specific-instructions-2::b01`,
        work: "58.92 of a fund: up to 600 on a joint return without Form 1116",
      },
    ],
    "schedule-3.0.line.8": [59, "tenforty", { cite: `${SCHEDULE_3}2`, work: "line 1 alone" }],
    "form-1040.line.20": [
      59,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "Schedule 3 line 8" },
    ],
    "form-1040.line.21": [
      59,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "0 + 59" },
    ],
    "form-1040.line.22": [
      110_344,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "110,403 - 59 = 110,344" },
    ],
    "form-8959.0.line.1_medicare_wages_tips": [
      550_769,
      { cite: `${FORM_8959}i::b01`, work: "box 5: 314,146.50 + 236,622.40 = 550,768.90" },
    ],
    "form-8959.0.line.4_total_medicare_wages": [
      550_769,
      { cite: `${FORM_8959}i::b01`, work: "line 1 alone" },
    ],
    "form-8959.0.line.5_filing_status_threshold_wages": [
      250_000,
      { cite: `${FORM_8959}i::b01`, work: "married filing jointly" },
    ],
    "form-8959.0.line.6_excess_medicare_wages": [
      300_769,
      { cite: `${FORM_8959}i::b01`, work: "550,769 - 250,000 = 300,769" },
    ],
    "form-8959.0.line.7_additional_medicare_tax_wages": [
      2707,
      { cite: `${FORM_8959}i::b01`, work: "300,769 x 0.9% = 2,706.92" },
    ],
    "form-8959.0.line.18_total_additional_medicare_tax": [
      2707,
      "taxcalc",
      "policyengine",
      { cite: `${FORM_8959}iv::b01`, work: "line 7 alone" },
    ],
    "form-8959.0.line.19_medicare_tax_withheld": [
      9343,
      { cite: `${FORM_8959}v::b01`, work: "box 6: 5,582.44 + 3,760.63 = 9,343.07" },
    ],
    "form-8959.0.line.20_medicare_wages_from_line1": [
      550_769,
      { cite: `${FORM_8959}v::b01`, work: "line 1" },
    ],
    "form-8959.0.line.21_regular_medicare_tax_on_wages": [
      7986,
      { cite: `${FORM_8959}v::b01`, work: "550,769 x 1.45% = 7,986.15" },
    ],
    "form-8959.0.line.22_additional_medicare_tax_withholding_wages": [
      1357,
      { cite: `${FORM_8959}v::b01`, work: "9,343 - 7,986 = 1,357" },
    ],
    "form-8959.0.line.24_total_additional_medicare_tax_withholding": [
      1357,
      { cite: `${FORM_8959}v::b01`, work: "line 22 alone" },
    ],
    /* Form 8960: they work in neither the condo nor the car washes, so all of Schedule E counts. */
    "form-8960.0.line.1": [7316, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 2b" }],
    "form-8960.0.line.2": [19_442, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 3b" }],
    "form-8960.0.line.4a": [11_072, { cite: `${FORM_8960}i::b01`, work: "Schedule 1 line 5" }],
    "form-8960.0.line.4c": [
      11_072,
      {
        cite: "irs-8960-inst-2025::sec::line-4b-adjustment-for-net-income-or-loss::b01",
        work: "no line 4b: both activities are passive",
      },
    ],
    "form-8960.0.line.5a": [1913, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 7a" }],
    "form-8960.0.line.5d": [1913, { cite: `${FORM_8960}i::b01`, work: "line 5a alone" }],
    "form-8960.0.line.8": [
      39_743,
      { cite: `${FORM_8960}i::b01`, work: "7,316 + 19,442 + 11,072 + 1,913 = 39,743" },
    ],
    "form-8960.0.line.12": [
      39_743,
      { cite: `${FORM_8960}iii::b01`, work: "39,743 - 0: they claim no state tax on line 9b" },
    ],
    "form-8960.0.line.13": [548_047, { cite: `${FORM_8960}iii::b01`, work: "Form 1040 line 11b" }],
    "form-8960.0.line.14": [
      250_000,
      { cite: `${FORM_8960}iii::b01`, work: "married filing jointly" },
    ],
    "form-8960.0.line.15": [
      298_047,
      { cite: `${FORM_8960}iii::b01`, work: "548,047 - 250,000 = 298,047" },
    ],
    "form-8960.0.line.16": [
      39_743,
      { cite: `${FORM_8960}iii::b01`, work: "the smaller of 39,743 and 298,047" },
    ],
    "form-8960.0.line.17": [
      1510,
      "taxcalc",
      "policyengine",
      { cite: `${FORM_8960}iii::b01`, work: "39,743 x 3.8% = 1,510.23" },
    ],
    "schedule-2.0.line.11_additional_medicare_tax": [
      2707,
      "taxcalc",
      "policyengine",
      { cite: `${SCHEDULE_2}::b01`, work: "Form 8959 line 18" },
    ],
    "schedule-2.0.line.12_net_investment_income_tax": [
      1510,
      "taxcalc",
      "policyengine",
      { cite: `${SCHEDULE_2}::b01`, work: "Form 8960 line 17" },
    ],
    "schedule-2.1.line.21_total_other_taxes": [
      4217,
      "taxcalc",
      "tenforty",
      { cite: `${SCHEDULE_2}-2::b02`, work: "2,707 + 1,510 = 4,217" },
    ],
    "form-1040.line.23": [
      4217,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "Schedule 2 line 21" },
    ],
    "form-1040.line.24": [
      114_561,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "110,344 + 4,217 = 114,561" },
    ],
    "form-1040.line.25a": [
      106_788,
      {
        cite: `${INSTRUCTIONS}line-25a-form-s-w-2::b01`,
        work: "65,569.84 + 41,217.92 = 106,787.76",
      },
    ],
    "form-1040.line.25c": [
      1357,
      { cite: `${INSTRUCTIONS}line-25c-other-forms::b01`, work: "Form 8959 line 24" },
    ],
    "form-1040.line.25d": [
      108_145,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "106,788 + 1,357 = 108,145" },
    ],
    "form-1040.line.33": [
      108_145,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25d alone" },
    ],
    "form-1040.line.37": [
      6416,
      "tenforty",
      { cite: `${FORM_1040}2::b03`, work: "114,561 - 108,145 = 6,416" },
    ],
    /* California: the interest of the Treasury comes off, and nothing goes on. */
    "schedule-ca.0.line.1a_federal": [
      508_304,
      { cite: `${SCHEDULE_CA}i::b01`, work: "Form 1040 line 1a" },
    ],
    "schedule-ca.0.line.1z_federal": [
      508_304,
      "tenforty",
      { cite: `${SCHEDULE_CA}i::b01`, work: "line 1a alone" },
    ],
    "schedule-ca.0.line.2b_federal": [
      7316,
      { cite: `${SCHEDULE_CA}i::b01`, work: "Form 1040 line 2b" },
    ],
    "schedule-ca.0.line.2b_subtractions": [
      871,
      {
        cite: `${SCHEDULE_CA_INSTRUCTIONS}line-2-taxable-interest::b01`,
        work: "box 3 of the broker's Form 1099-INT: 871.35",
      },
    ],
    "schedule-ca.0.line.3a_federal": [
      16_036,
      { cite: `${SCHEDULE_CA}i::b01`, work: "Form 1040 line 3a" },
    ],
    "schedule-ca.0.line.3b_federal": [
      19_442,
      { cite: `${SCHEDULE_CA}i::b01`, work: "Form 1040 line 3b" },
    ],
    "schedule-ca.0.line.7a_federal": [
      1913,
      { cite: `${SCHEDULE_CA}i::b01`, work: "Form 1040 line 7a" },
    ],
    "schedule-ca.0.line.b5_federal": [
      11_072,
      {
        cite: `${SCHEDULE_CA}i::b02`,
        work: "Schedule 1 line 5; the K-1 has no California adjustment, and the depreciation is the same",
      },
    ],
    "schedule-ca.2.line.b10_federal": [
      548_047,
      "tenforty",
      { cite: `${SCHEDULE_CA}i::b05`, work: "508,304 + 7,316 + 19,442 + 1,913 + 11,072 = 548,047" },
    ],
    "schedule-ca.2.line.b10_subtractions": [
      871,
      "tenforty",
      { cite: `${SCHEDULE_CA}i::b05`, work: "line 2b alone" },
    ],
    "schedule-ca.3.line.c27_federal": [
      548_047,
      "tenforty",
      { cite: `${SCHEDULE_CA}i::b08`, work: "548,047 - 0" },
    ],
    "schedule-ca.3.line.c27_subtractions": [
      871,
      "tenforty",
      { cite: `${SCHEDULE_CA}i::b08`, work: "871 - 0" },
    ],
    "form-540.line.7_personal_exemption_count": [
      2,
      { cite: `${FORM_540}1::b02`, work: "a joint return" },
    ],
    "form-540.line.7_personal_exemption_amount": [
      306,
      "tenforty",
      { cite: `${FORM_540}1::b02`, work: "2 x 153" },
    ],
    "form-540.line.10_dependent_exemption_count": [
      2,
      { cite: `${FORM_540}2::b01`, work: "Elodie and Casper" },
    ],
    "form-540.line.10_dependent_exemption_amount": [
      950,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "2 x 475" },
    ],
    "form-540.line.11_total_exemption_amount": [
      1256,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "306 + 950 = 1,256" },
    ],
    "form-540.line.12_state_wages": [
      508_304,
      {
        cite: `${INSTRUCTIONS_540}line-12-state-wages::b01`,
        work: "box 16: 290,646.50 + 217,657.04 = 508,303.54",
      },
    ],
    "form-540.line.13_federal_agi": [
      548_047,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b01`, work: "Form 1040 line 11b" },
    ],
    "form-540.line.14_ca_adjustments_subtractions": [
      871,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "Schedule CA line 27, column B" },
    ],
    "form-540.line.15_ca_agi_before_additions": [
      547_176,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "548,047 - 871 = 547,176" },
    ],
    "form-540.line.17_ca_agi": [
      547_176,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b01`, work: "547,176 + 0" },
    ],
    /* Schedule CA Part II: no state income tax, but the whole property tax. */
    "schedule-ca.4.page2.taxes_5a_federal": [
      55_428,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 5a" },
    ],
    "schedule-ca.4.page2.taxes_5a_subtractions": [
      55_428,
      {
        cite: `${SCHEDULE_CA_INSTRUCTIONS}line-5a-state-and-local-taxes::b01`,
        work: "California allows no state income tax and no SDI",
      },
    ],
    "schedule-ca.4.page2.taxes_5b_federal": [
      12_706,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 5b" },
    ],
    "schedule-ca.4.page2.taxes_5c_federal": [
      611,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 5c" },
    ],
    "schedule-ca.4.page2.taxes_5d_federal": [
      68_745,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii::b01`, work: "55,428 + 12,706 + 611 = 68,745" },
    ],
    "schedule-ca.4.page2.taxes_5e_federal": [
      25_586,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "column A is the federal Schedule A: its line 5e" },
    ],
    "schedule-ca.4.page2.taxes_5e_subtractions": [
      55_428,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5a, column B" },
    ],
    "schedule-ca.4.page2.taxes_5e_additions": [
      43_159,
      {
        cite: `${SCHEDULE_CA_INSTRUCTIONS}line-5a-state-and-local-taxes::b01`,
        work: "over the federal limit: 68,745 - 25,586 = 43,159",
      },
    ],
    "schedule-ca.4.page2.taxes_7_federal": [
      25_586,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5e alone" },
    ],
    "schedule-ca.4.page2.taxes_7_subtractions": [
      55_428,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5e alone" },
    ],
    "schedule-ca.4.page2.taxes_7_additions": [
      43_159,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5e alone" },
    ],
    "schedule-ca.4.page2.interest_8a_federal": [
      17_257,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 8a" },
    ],
    "schedule-ca.4.page2.interest_8e_federal": [
      17_257,
      { cite: `${SCHEDULE_CA}ii::b02`, work: "line 8a alone" },
    ],
    "schedule-ca.4.page2.interest_10_federal": [
      17_257,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii::b02`, work: "line 8e alone" },
    ],
    "schedule-ca.5.page2.charity_11_federal": [
      5350,
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "Schedule A line 11" },
    ],
    "schedule-ca.5.page2.charity_14_federal": [
      5350,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "line 11 alone" },
    ],
    "schedule-ca.5.page2.total_itemized_17_federal": [
      48_193,
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "25,586 + 17,257 + 5,350 = 48,193" },
    ],
    "schedule-ca.5.page2.total_itemized_17_subtractions": [
      55_428,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "line 7 alone" },
    ],
    "schedule-ca.5.page2.total_itemized_17_additions": [
      43_159,
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "line 7 alone" },
    ],
    "schedule-ca.5.page2.total_itemized_18_combined": [
      35_924,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "48,193 - 55,428 + 43,159 = 35,924" },
    ],
    "schedule-ca.5.page2.total_itemized_26": [
      35_924,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b02`, work: "35,924 + 0" },
    ],
    "schedule-ca.5.page2.total_itemized_28": [
      35_924,
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_CA}ii-2::b02`, work: "35,924 + 0" },
    ],
    "schedule-ca.5.page2.total_itemized_29": [
      33_306,
      "tenforty",
      "policyengine",
      {
        cite: `${SCHEDULE_CA_INSTRUCTIONS}itemized-deductions-worksheet::b01`,
        work: "(548,047 - 504,411) x 6% = 2,618, less than 80% of 35,924; 35,924 - 2,618 = 33,306",
      },
    ],
    "schedule-ca.5.page2.total_itemized_30_standard_or_itemized": [
      33_306,
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_CA}ii-2::b02`, work: "over the standard 11,412" },
    ],
    "form-540.line.18_deductions": [
      33_306,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b01`, work: "Schedule CA line 30" },
    ],
    /* The engine is a dollar low on line 19 (see `engineErrors`). */
    "form-540.line.19_taxable_income": [
      513_870,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b02`, work: "547,176 - 33,306 = 513,870" },
    ],
    "form-540.line.31_tax_amount": [
      40_667,
      "tenforty",
      "policyengine",
      {
        cite: "ca-540nr-booklet-2025::sec::schedule-x::b01",
        work: "Schedule Y: 6,403.94 + 9.3% of (513,870 - 145,448) = 40,667.19",
      },
    ],
    "form-540.line.32_exemption_credits": [
      824,
      "tenforty",
      "policyengine",
      {
        cite: `${INSTRUCTIONS_540}agi-limitation-worksheet::b01`,
        work: "43,636 / 2,500, up to 18 steps of 6 = 108; 306 - 2 x 108 = 90, and 950 - 2 x 108 = 734",
      },
    ],
    "form-540.line.33_tax_after_exemption_credits": [
      39_843,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b02`, work: "40,667 - 824 = 39,843" },
    ],
    "form-540.line.35_total_tax_after_credits": [
      39_843,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b02`, work: "39,843 + 0" },
    ],
    "form-540.line.48_tax_after_credits": [
      39_843,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}3::b01`, work: "39,843 - 0" },
    ],
    "form-540.line.64_total_tax": [
      39_843,
      "tenforty",
      "policyengine",
      {
        cite: `${FORM_540}3::b01`,
        work: "39,843 + 0; the minimum tax of Schedule P, 29,128, is less than 40,667",
      },
    ],
    "form-540.line.71_ca_income_tax_withheld": [
      37_735,
      {
        cite: `${INSTRUCTIONS_540}line-71-california-income-tax-withheld::b01`,
        work: "box 17: 22,294.04 + 15,440.92 = 37,734.96",
      },
    ],
    "form-540.line.78_total_payments": [
      37_735,
      "tenforty",
      { cite: `${FORM_540}3::b01`, work: "line 71 alone" },
    ],
    "form-540.line.91_use_tax": [
      94,
      { cite: `${INSTRUCTIONS_540}line-91-use-tax::b01`, work: "their answer: 94" },
    ],
    "form-540.line.93_payments_balance": [
      37_641,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "37,735 - 94 = 37,641" },
    ],
    "form-540.line.95_payments_after_isr_penalty": [
      37_641,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "all four were covered all year" },
    ],
    "form-540.line.100_tax_due": [
      2202,
      "tenforty",
      { cite: `${FORM_540}4::b01`, work: "39,843 - 37,641 = 2,202" },
    ],
    "form-540.line.111_amount_you_owe": [
      2202,
      "tenforty",
      { cite: `${FORM_540}5::b01`, work: "line 100 alone" },
    ],
    "form-540.line.114_total_amount_due": [
      2202,
      "tenforty",
      { cite: `${FORM_540}5::b01`, work: "no penalty: 37,735 is over 90% of the tax, 35,859" },
    ],
  },
  engineErrors: {
    "form-540.line.19_taxable_income": CENTS_ON_LINE_19,
  },
};
