import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree.
 * { cite, work } is a hand calculation from the text it names. A line that adds
 * or subtracts other lines takes them in whole dollars, as the form prints them.
 * No tool works out Forms 4562, 4797 and 8582 or Schedule E: they were given
 * Schedule 1 line 5 and Schedule D lines 11 and 19.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const INSTRUCTIONS = "irs-1040-inst-2025::sec::";
const SCHEDULE_A = "irs-1040sa-face-2025::sec::face-page-1::b0";
const SCHEDULE_B = "irs-1040sb-face-2025::sec::face-part-i::b01";
const SCHEDULE_D = "irs-1040sd-face-2025::sec::face-part-";
const SCHEDULE_D_INSTRUCTIONS = "irs-1040sd-inst-2025::sec::";
const SCHEDULE_E = "irs-1040se-face-2025::sec::face-part-i::b0";
const SCHEDULE_E_INSTRUCTIONS = "irs-1040se-inst-2025::sec::";
const SCHEDULE_1 = "irs-1040s1-face-2025::sec::face-part-i::b0";
const SCHEDULE_8812 = "irs-1040s8-face-2025::sec::face-part-i::b0";
const FORM_4562 = "irs-4562-face-2025::sec::face-part-";
const FORM_4562_INSTRUCTIONS = "irs-4562-inst-2025::sec::";
const FORM_4797 = "irs-4797-face-2025::sec::face-part-";
const FORM_4797_INSTRUCTIONS = "irs-4797-inst-2025::sec::";
const FORM_8582 = "irs-8582-face-2025::sec::face-";
const FORM_8582_INSTRUCTIONS = "irs-8582-inst-2025::sec::";
const SCHEDULE_A_INSTRUCTIONS = "irs-1040sa-inst-2025::sec::";

export const expected: FamilyExpected = {
  /*
   * Schedule 1: Schedule E line 26 goes to its line 5. Schedule E: two rentals. Form 4797: a house
   * and its land that were rented, sold at a gain. Schedule D: that gain. Form 8582: losses of
   * earlier years, so the exception under "Who Must File" does not hold; and with a total of zero
   * or more it says "stop here and include this form with your return". Form 4562: property was
   * placed in service in 2025. Schedule A: 32,687 is over 31,500. Schedule B: interest over $1,500.
   * Schedule 8812: one child under 17.
   * No Form 8960: it is due only when the income is over $250,000. No Form 8959: Medicare wages of
   * 207,468.60, under $250,000. No Form 6251: 222,440 less 137,000 is taxed at less than the regular
   * tax. So no Schedule 2, which is for "additional taxes that can't be entered directly on Form
   * 1040" (irs-1040-inst-2025::sec::instructions-for-schedule-2::b01): there is none. No Form 8949:
   * the sale is on Form 4797. No Form 8995: the rentals are no trade or business. No Form 2210:
   * the withholding alone, 24,809.80, is over 110% of the tax of 2024, 24,581.70. No Form 8283: the
   * things they gave are worth $500 or less.
   */
  files: [
    ...["form-1040", "schedule-1", "schedule-a", "schedule-b", "schedule-d", "schedule-e"],
    ...["schedule-8812", "form-4562", "form-4797", "form-8582"],
  ],
  lines: {
    /* Schedule E. Column A is the duplex, column B the house that was sold. */
    "schedule-e.0.line.3_rents_received_a": [
      23_920,
      { cite: `${SCHEDULE_E}1`, work: "23 months of 1,040" },
    ],
    "schedule-e.0.line.5_advertising_a": [85, { cite: `${SCHEDULE_E}1`, work: "85" }],
    "schedule-e.0.line.9_insurance_a": [3655, { cite: `${SCHEDULE_E}1`, work: "3,655.20" }],
    "schedule-e.0.line.11_management_fees_a": [
      1914,
      { cite: `${SCHEDULE_E}1`, work: "1,913.60, 8% of the rent" },
    ],
    "schedule-e.0.line.12_mortgage_interest_a": [
      5894,
      { cite: `${SCHEDULE_E}1`, work: "Form 1098 of Winterbourne: 5,894.44" },
    ],
    "schedule-e.0.line.14_repairs_a": [1846, { cite: `${SCHEDULE_E}1`, work: "1,846.31" }],
    "schedule-e.0.line.16_taxes_a": [4713, { cite: `${SCHEDULE_E}1`, work: "4,712.90" }],
    "schedule-e.0.line.17_utilities_a": [918, { cite: `${SCHEDULE_E}1`, work: "918.45" }],
    /* Form 4562, for the duplex alone: the house had nothing new in 2025. */
    "form-4562.0.line.14_special_depreciation_allowance": [
      1912,
      {
        cite: `${FORM_4562_INSTRUCTIONS}line-14::b02`,
        work: "the range and refrigerator, bought after January 19, 2025: 100% of 1,912.44",
      },
    ],
    "form-4562.0.line.17_macrs_prior_years": [
      5793,
      {
        cite: `${FORM_4562_INSTRUCTIONS}section-a::b01`,
        work: "(187,400 - 28,100) / 27.5 = 5,792.73",
      },
    ],
    "form-4562.0.line.19i_row1_basis": [
      8240,
      { cite: `${FORM_4562}iii::b01`, work: "the heat pump, part of the building" },
    ],
    "form-4562.0.line.19i_row1_deduction": [
      162,
      {
        cite: `${FORM_4562_INSTRUCTIONS}table-a-general-depreciation-system::b02`,
        work: "June, year 1: 8,240 x 1.970% = 162.33",
      },
    ],
    "form-4562.1.line.22_total": [
      7867,
      { cite: `${FORM_4562}iv::b01`, work: "1,912 + 5,793 + 162" },
    ],
    "schedule-e.0.line.18_depreciation_or_depletion_a": [
      7867,
      { cite: `${SCHEDULE_E_INSTRUCTIONS}line-18::b01`, work: "Form 4562 line 22" },
    ],
    "schedule-e.0.line.20_total_expenses_a": [
      26_892,
      { cite: `${SCHEDULE_E}2`, work: "85 + 3,655 + 1,914 + 5,894 + 1,846 + 4,713 + 918 + 7,867" },
    ],
    "schedule-e.0.line.21_income_or_loss_a": [
      -2972,
      { cite: `${SCHEDULE_E}2`, work: "23,920 - 26,892" },
    ],
    /*
     * The house: rented to June 30, then up for rent or for sale. So what it cost until the sale
     * counts (Pub. 527, "Vacant while listed for sale"), and it is depreciated until it is sold.
     */
    "schedule-e.0.line.3_rents_received_b": [
      8310,
      { cite: `${SCHEDULE_E}1`, work: "6 months of 1,385" },
    ],
    "schedule-e.0.line.7_cleaning_and_maintenance_b": [
      640,
      { cite: `${SCHEDULE_E}1`, work: "640" },
    ],
    "schedule-e.0.line.9_insurance_b": [1988, { cite: `${SCHEDULE_E}1`, work: "1,987.50" }],
    "schedule-e.0.line.11_management_fees_b": [
      665,
      { cite: `${SCHEDULE_E}1`, work: "664.80, 8% of the rent" },
    ],
    "schedule-e.0.line.14_repairs_b": [3872, { cite: `${SCHEDULE_E}1`, work: "3,872.16" }],
    "schedule-e.0.line.16_taxes_b": [2065, { cite: `${SCHEDULE_E}1`, work: "2,064.71" }],
    "schedule-e.0.line.17_utilities_b": [311, { cite: `${SCHEDULE_E}1`, work: "311.08" }],
    "schedule-e.0.line.18_depreciation_or_depletion_b": [
      2844,
      {
        cite: `${SCHEDULE_E_INSTRUCTIONS}line-18::b01`,
        work: "to the middle of August, 7.5 of 12 months: (116,680 + 8,460) / 27.5 x 7.5/12 = 2,844.09",
      },
    ],
    "schedule-e.0.line.20_total_expenses_b": [
      12_385,
      { cite: `${SCHEDULE_E}2`, work: "640 + 1,988 + 665 + 3,872 + 2,065 + 311 + 2,844" },
    ],
    "schedule-e.0.line.21_income_or_loss_b": [
      -4075,
      { cite: `${SCHEDULE_E}2`, work: "8,310 - 12,385" },
    ],
    /*
     * Form 4797: the land in Part I, the depreciated house in Part III, both held more than a
     * year.
     */
    "form-4797.0.line.1a_gross_proceeds_1099b_1099s": [
      189_500,
      {
        cite: `${FORM_4797_INSTRUCTIONS}line-1a::b01`,
        work: "Form 1099-S box 2: 163,000 + 26,500",
      },
    ],
    "form-4797.0.line.2_row1_col_d": [
      26_500,
      { cite: `${FORM_4797}i::b01`, work: "the land's part of the price" },
    ],
    "form-4797.0.line.2_row1_col_f": [
      21_469,
      { cite: `${FORM_4797}i::b01`, work: "19,800 + 1,669.36 of the costs of sale" },
    ],
    "form-4797.0.line.2_row1_col_g": [
      5031,
      { cite: `${FORM_4797}i::b01`, work: "26,500 - 21,469" },
    ],
    "form-4797.1.line.20_gross_sales_price_col_a": [
      163_000,
      {
        cite: `${FORM_4797_INSTRUCTIONS}where-to-make-first-entry-for-certain-items::b01`,
        work: "189,500 - 26,500",
      },
    ],
    "form-4797.1.line.21_cost_basis_plus_expense_col_a": [
      135_408,
      {
        cite: `${FORM_4797}iii::b01`,
        work: "116,680 + 8,460 + 10,268.10 of the costs of sale (11,937.46 x 163,000 / 189,500)",
      },
    ],
    "form-4797.1.line.22_depreciation_allowed_col_a": [
      40_882,
      {
        cite: `${FORM_4797_INSTRUCTIONS}line-22::b01`,
        work: "house 3,005.39 + 8 x 4,242.91 + 2,651.82 = 39,600.49; air conditioning 166.64 + 3 x 307.64 + 192.27 = 1,281.83",
      },
    ],
    "form-4797.1.line.23_adjusted_basis_col_a": [
      94_526,
      { cite: `${FORM_4797}iii::b01`, work: "135,408 - 40,882" },
    ],
    "form-4797.1.line.24_total_gain_col_a": [
      68_474,
      { cite: `${FORM_4797}iii::b01`, work: "163,000 - 94,526" },
    ],
    "form-4797.1.line.26g_sec_1250_total_col_a": [
      0,
      {
        cite: `${FORM_4797}iii::b01`,
        work: "straight line depreciation was used: 0, so nothing is ordinary income",
      },
    ],
    "form-4797.1.line.30_total_gains_all_properties": [
      68_474,
      { cite: `${FORM_4797}iii::b02`, work: "line 24" },
    ],
    "form-4797.1.line.32_gain_less_recapture": [
      68_474,
      { cite: `${FORM_4797}iii::b03`, work: "68,474 - 0" },
    ],
    "form-4797.0.line.6_gain_from_line_32": [
      68_474,
      { cite: `${FORM_4797}i::b01`, work: "line 32" },
    ],
    "form-4797.0.line.7_net_section_1231_gain_loss": [
      73_505,
      {
        cite: `${FORM_4797}i::b02`,
        work: "5,031 + 68,474; no section 1231 loss of an earlier year, so all of it goes to Schedule D",
      },
    ],
    /*
     * Form 8582. The gain is passive income: the house was in the activity when it was sold. The
     * activity has a gain over all, 73,505 - 4,075 - 10,486, so it is in Part IV, not beside the
     * form (Example 1 of its instructions).
     */
    "form-8582.0.part4.row_1_col_b_net_loss": [
      2972,
      { cite: `${FORM_8582_INSTRUCTIONS}part-iv-2::b01`, work: "the duplex: Schedule E line 21" },
    ],
    "form-8582.0.part4.row_1_col_c_unallowed_loss": [
      8127,
      {
        cite: `${FORM_8582_INSTRUCTIONS}part-iv-2::b02`,
        work: "the duplex: held back in 2024 and before",
      },
    ],
    "form-8582.0.part4.row_1_col_e_loss": [
      11_099,
      { cite: `${FORM_8582_INSTRUCTIONS}part-iv-2::b02`, work: "2,972 + 8,127" },
    ],
    "form-8582.0.part4.row_2_col_a_net_income": [
      73_505,
      {
        cite: `${FORM_8582_INSTRUCTIONS}reporting-an-entire-disposition-on-form-4797-or::b02`,
        work: "the house: the gain of Form 4797",
      },
    ],
    "form-8582.0.part4.row_2_col_b_net_loss": [
      4075,
      {
        cite: `${FORM_8582_INSTRUCTIONS}reporting-an-entire-disposition-on-form-4797-or::b02`,
        work: "the house: Schedule E line 21, on its own since it is on another form",
      },
    ],
    "form-8582.0.part4.row_2_col_c_unallowed_loss": [
      10_486,
      {
        cite: `${FORM_8582_INSTRUCTIONS}part-iv-2::b02`,
        work: "the house: held back in 2024 and before",
      },
    ],
    "form-8582.0.part4.row_2_col_d_gain": [
      58_944,
      { cite: `${FORM_8582_INSTRUCTIONS}part-iv-2::b02`, work: "73,505 - 4,075 - 10,486" },
    ],
    "form-8582.0.line.1a_rental_net_income": [
      73_505,
      { cite: `${FORM_8582}header::b01`, work: "Part IV column (a)" },
    ],
    "form-8582.0.line.1b_rental_net_loss": [
      7047,
      { cite: `${FORM_8582}header::b01`, work: "2,972 + 4,075" },
    ],
    "form-8582.0.line.1c_rental_prior_unallowed": [
      18_613,
      { cite: `${FORM_8582}header::b01`, work: "8,127 + 10,486" },
    ],
    "form-8582.0.line.1d_rental_combined": [
      47_845,
      { cite: `${FORM_8582}header::b01`, work: "73,505 - 7,047 - 18,613" },
    ],
    "form-8582.0.line.3_combined": [
      47_845,
      {
        cite: `${FORM_8582}header::b02`,
        work: "line 1d: zero or more, so all losses are allowed, those of earlier years too",
      },
    ],
    /*
     * Every loss is out: this year's and what was held back, on line 22 (Form 8582 instructions,
     * "Line 3 is income").
     */
    "schedule-e.0.line.22_deductible_loss_a": [
      11_099,
      { cite: `${FORM_8582_INSTRUCTIONS}how-to-report-allowed-losses::b01`, work: "2,972 + 8,127" },
    ],
    "schedule-e.0.line.22_deductible_loss_b": [
      14_561,
      {
        cite: `${FORM_8582_INSTRUCTIONS}how-to-report-allowed-losses::b01`,
        work: "4,075 + 10,486",
      },
    ],
    "schedule-e.0.line.23a_total_rents": [
      32_230,
      { cite: `${SCHEDULE_E}2`, work: "23,920 + 8,310" },
    ],
    "schedule-e.0.line.23c_total_mortgage_interest": [
      5894,
      { cite: `${SCHEDULE_E}2`, work: "line 12" },
    ],
    "schedule-e.0.line.23d_total_depreciation": [
      10_711,
      { cite: `${SCHEDULE_E}2`, work: "7,867 + 2,844" },
    ],
    "schedule-e.0.line.23e_total_expenses": [
      39_277,
      { cite: `${SCHEDULE_E}2`, work: "26,892 + 12,385" },
    ],
    "schedule-e.0.line.25_losses": [25_660, { cite: `${SCHEDULE_E}2`, work: "11,099 + 14,561" }],
    "schedule-e.0.line.26_total_income_or_loss": [
      -25_660,
      { cite: `${SCHEDULE_E}3`, work: "0 - 25,660" },
    ],
    "schedule-1.0.line.5": [-25_660, { cite: `${SCHEDULE_E}3`, work: "Schedule E line 26" }],
    "schedule-1.0.line.10": [-25_660, "tenforty", { cite: `${SCHEDULE_1}2`, work: "line 5 alone" }],
    /* Schedule D, and the part of the gain that is taxed at up to 25%. */
    "schedule-d.0.line.11_long_term_gain_other_forms": [
      73_505,
      { cite: `${FORM_4797}i::b02`, work: "Form 4797 line 7" },
    ],
    "schedule-d.0.line.15_net_long_term_gain_loss": [
      73_505,
      "tenforty",
      { cite: `${SCHEDULE_D}ii::b02`, work: "line 11 alone" },
    ],
    "schedule-d.1.line.16_combined_gain_loss": [
      73_505,
      "tenforty",
      { cite: `${SCHEDULE_D}iii::b01`, work: "0 + 73,505" },
    ],
    "schedule-d.1.line.19_unrecaptured_sec1250_gain": [
      40_882,
      {
        cite: `${SCHEDULE_D_INSTRUCTIONS}unrecaptured-section-1250-gain-worksheet-line-19::b01`,
        work: "worksheet: the smaller of Form 4797 line 22, 40,882, and line 24, 68,474; no loss to take off",
      },
    ],
    /* Schedule B: both accounts. */
    "schedule-b.0.line.2_total_interest": [
      2551,
      { cite: SCHEDULE_B, work: "201.77 + 2,349.55 = 2,551.32" },
    ],
    "schedule-b.0.line.4_taxable_interest": [2551, { cite: SCHEDULE_B, work: "line 2" }],
    /* Form 1040, to the income. */
    "form-1040.line.1a": [
      190_154,
      { cite: `${INSTRUCTIONS}line-1a::b01`, work: "126,240.51 + 63,913.69 = 190,154.20" },
    ],
    "form-1040.line.1z": [
      190_154,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2b": [
      2551,
      { cite: `${INSTRUCTIONS}line-2b::b01`, work: "201.77 + 2,349.55 = 2,551.32" },
    ],
    "form-1040.line.7a": [73_505, { cite: `${SCHEDULE_D}iii::b01`, work: "Schedule D line 16" }],
    "form-1040.line.8": [
      -25_660,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "Schedule 1 line 10" },
    ],
    "form-1040.line.9": [
      240_550,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "190,154 + 2,551 + 73,505 - 25,660" },
    ],
    /*
     * With cents 190,154.20 + 2,551.32 + 73,504.86 - 25,660.74 = 240,549.64: under the $250,000 of
     * Form 8960 by $9,450.
     */
    "form-1040.line.11a": [
      240_550,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}1::b04`, work: "line 9; nothing to take off" },
    ],
    "form-1040.line.11b": [
      240_550,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "line 11a" },
    ],
    /*
     * Schedule A. Texas, three people, $225,000 to $250,000: $1,584 in the table, and 2% of
     * Abilene to 6.25% of the state.
     */
    "schedule-a.0.line.1_medical_dental_expenses": [
      2915,
      { cite: `${SCHEDULE_A}1`, work: "2,914.60" },
    ],
    "schedule-a.0.line.2_agi_from_1040": [
      240_550,
      { cite: `${SCHEDULE_A}1`, work: "Form 1040 line 11b" },
    ],
    "schedule-a.0.line.3_agi_multiplied": [
      18_041,
      "tenforty",
      { cite: `${SCHEDULE_A}1`, work: "240,550 x 7.5% = 18,041.25" },
    ],
    "schedule-a.0.line.4_net_medical_dental": [
      0,
      { cite: `${SCHEDULE_A}1`, work: "18,041 is more than 2,915" },
    ],
    "schedule-a.0.line.5a_state_local_income_or_sales_tax": [
      2091,
      {
        cite: `${SCHEDULE_A_INSTRUCTIONS}total-itemized-deductions::b24`,
        work: "1,584 + 1,584 x 2 / 6.25 = 2,090.88",
      },
    ],
    "schedule-a.0.line.5b_real_estate_taxes": [
      12_486,
      { cite: `${SCHEDULE_A}1`, work: "12,486.30, the home alone" },
    ],
    "schedule-a.0.line.5d_total_state_local_taxes": [
      14_577,
      "tenforty",
      { cite: `${SCHEDULE_A}1`, work: "2,091 + 12,486" },
    ],
    "schedule-a.0.line.5e_salt_cap": [
      14_577,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_A}1`, work: "under 40,000" },
    ],
    "schedule-a.0.line.7_total_taxes": [
      14_577,
      "tenforty",
      { cite: `${SCHEDULE_A}1`, work: "line 5e" },
    ],
    "schedule-a.0.line.8a_mortgage_interest_form1098": [
      13_465,
      {
        cite: `${SCHEDULE_A}2`,
        work: "Form 1098 of Cedar Gate: 13,464.76, a loan of 412,327.55, under 750,000",
      },
    ],
    "schedule-a.0.line.8e_total_mortgage_interest_points": [
      13_465,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 8a" },
    ],
    "schedule-a.0.line.10_total_interest": [
      13_465,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 8e" },
    ],
    "schedule-a.0.line.11_gifts_cash_check": [4380, { cite: `${SCHEDULE_A}2`, work: "4,380" }],
    "schedule-a.0.line.12_gifts_other_than_cash": [265, { cite: `${SCHEDULE_A}2`, work: "265" }],
    "schedule-a.0.line.14_total_gifts": [
      4645,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_A}2`, work: "4,380 + 265" },
    ],
    "schedule-a.0.line.17_total_itemized_deductions": [
      32_687,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: `${SCHEDULE_A}3`,
        work: "14,577 + 13,465 + 4,645, against a standard deduction of 31,500",
      },
    ],
    "form-1040.line.12e": [
      32_687,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "Schedule A line 17" },
    ],
    "form-1040.line.14": [
      32_687,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "line 12e alone" },
    ],
    "form-1040.line.15": [
      207_863,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "240,550 - 32,687" },
    ],
    /*
     * Schedule D Tax Worksheet: 13 = 73,505 - 40,882 = 32,623; 14 and 21 = 207,863 - 32,623 =
     * 175,240; 17 and 16 = 96,700, so 22 = 0; 31 = 32,623 x 15% = 4,893; 39 = 40,882 - (73,505 +
     * 175,240 - 207,863) = 0, so nothing is taxed at 25%; 44 = 175,240 x 22% - 10,172 = 28,381; 46
     * = 207,863 x 24% - 14,306 = 35,581. The tax is the smaller of 45 and 46.
     */
    "form-1040.line.16": [
      33_274,
      "taxcalc",
      "policyengine",
      {
        cite: `${SCHEDULE_D_INSTRUCTIONS}schedule-d-tax-worksheet-continued-keep-for-your-records::b03`,
        work: "4,893 + 28,381 = 33,274, under 35,581; line 44 by the row over 100,000 to 206,700 of Section B",
      },
    ],
    "form-1040.line.18": [
      33_274,
      "taxcalc",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "line 16; no Schedule 2" },
    ],
    /* Schedule 8812: Petra is 15. */
    "schedule-8812.0.line.1_form_1040_line_11a": [
      240_550,
      { cite: `${SCHEDULE_8812}1`, work: "Form 1040 line 11a" },
    ],
    "schedule-8812.0.line.3_modified_agi": [240_550, { cite: `${SCHEDULE_8812}1`, work: "line 1" }],
    "schedule-8812.0.line.4_qualifying_children_under_17": [
      1,
      { cite: `${SCHEDULE_8812}1`, work: "Petra" },
    ],
    "schedule-8812.0.line.5_qualifying_children_times_2200": [
      2200,
      { cite: `${SCHEDULE_8812}1`, work: "1 x 2,200" },
    ],
    "schedule-8812.0.line.8_total_credit_before_limit": [
      2200,
      { cite: `${SCHEDULE_8812}1`, work: "line 5" },
    ],
    "schedule-8812.0.line.9_filing_status_threshold": [
      400_000,
      { cite: `${SCHEDULE_8812}1`, work: "joint" },
    ],
    "schedule-8812.0.line.12_credit_after_phaseout": [
      2200,
      "taxcalc",
      "policyengine",
      { cite: `${SCHEDULE_8812}2`, work: "2,200 - 0" },
    ],
    "schedule-8812.0.line.13_credit_limit_worksheet_a": [
      33_274,
      { cite: `${SCHEDULE_8812}2`, work: "Form 1040 line 18; no other credit" },
    ],
    "schedule-8812.0.line.14_child_tax_credit_and_other_dependents": [
      2200,
      "taxcalc",
      { cite: `${SCHEDULE_8812}2`, work: "the smaller of 2,200 and 33,274" },
    ],
    "form-1040.line.19": [
      2200,
      "taxcalc",
      { cite: `${FORM_1040}2::b01`, work: "Schedule 8812 line 14" },
    ],
    "form-1040.line.21": [2200, "taxcalc", { cite: `${FORM_1040}2::b01`, work: "line 19" }],
    "form-1040.line.22": [
      31_074,
      "taxcalc",
      { cite: `${FORM_1040}2::b01`, work: "33,274 - 2,200" },
    ],
    "form-1040.line.24": [31_074, "taxcalc", { cite: `${FORM_1040}2::b02`, work: "line 22" }],
    "form-1040.line.25a": [
      24_810,
      { cite: `${INSTRUCTIONS}line-25a-form-s-w-2::b01`, work: "19,121.44 + 5,688.36 = 24,809.80" },
    ],
    "form-1040.line.25d": [24_810, "tenforty", { cite: `${FORM_1040}2::b02`, work: "line 25a" }],
    "form-1040.line.26": [
      6000,
      { cite: `${INSTRUCTIONS}line-26::b01`, work: "paid on September 12, 2025" },
    ],
    "form-1040.line.33": [
      30_810,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "24,810 + 6,000" },
    ],
    "form-1040.line.37": [264, { cite: `${FORM_1040}2::b03`, work: "31,074 - 30,810" }],
  },
};
