import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree.
 * { cite, work } is a hand calculation from the text it names. A line that adds
 * or subtracts other lines takes them in whole dollars, as the form prints them.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const ROUNDING = "irs-1040-inst-2025::sec::rounding-off-to-whole::b01";
const TAX_WORKSHEET =
  "irs-1040-inst-2025::sec::qualified-dividends-and-capital-gain-tax-worksheet-line-16::b04";
const SCHEDULE_A = "irs-1040sa-face-2025::sec::face-page-1::b0";
const SCHEDULE_B = "irs-1040sb-face-2025::sec::face-part-";
const SCHEDULE_D = "irs-1040sd-face-2025::sec::face-part-";
const FORM_8959 = "irs-8959-face-2025::sec::face-part-";
const FORM_8960 = "irs-8960-face-2025::sec::face-part-";
const FORM_540 = "ca-540-face-2025::sec::face-page-";
const SCHEDULE_CA = "ca-540-sched-ca-face-2025::sec::face-part-";
const STATE_TAXES = "ca-540-sched-ca-inst-2025::sec::line-5a-state-and-local-taxes::b01";

export const expected: FamilyExpected = {
  /*
   * Schedule B: dividends over $1,500. Form 8949: two lots need code B, and one
   * has no basis on Form 1099-B. Schedule 2 with Forms 8959 and 8960: wages and
   * income over $250,000. Schedule 3: the foreign tax credit of $91, with no Form
   * 1116 up to $600. Schedule CA: California itemizes without its own income tax.
   * No Form 6251 and no Schedule P (540): the minimum taxes, 98,264 and 27,624, are
   * under the regular ones. No Schedule 1: the state refund is no income, because
   * the $10,000 limit had cut the 2024 deduction by more. No form FTB 3853: covered
   * all year.
   */
  files: [
    "form-1040",
    "schedule-2",
    "schedule-3",
    "schedule-a",
    "schedule-b",
    "schedule-d",
    "form-8949",
    "form-8959",
    "form-8960",
    "form-540",
    "schedule-ca",
  ],
  lines: {
    "form-1040.line.1a": [
      561_041,
      { cite: ROUNDING, work: "305,681.56 + 255,359.75 = 561,041.31" },
    ],
    "form-1040.line.1z": [
      561_041,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2b": [1079, { cite: ROUNDING, work: "931.06 + 148.02 = 1,079.08" }],
    "form-1040.line.3a": [5103, { cite: ROUNDING, work: "box 1b: 5,102.80" }],
    "form-1040.line.3b": [6318, { cite: ROUNDING, work: "box 1a: 6,318.44" }],
    "schedule-b.0.line.2_total_interest": [
      1079,
      { cite: `${SCHEDULE_B}i::b01`, work: "931.06 + 148.02 = 1,079.08" },
    ],
    "schedule-b.0.line.4_taxable_interest": [
      1079,
      { cite: `${SCHEDULE_B}i::b01`, work: "1,079 - 0 of savings bonds" },
    ],
    "schedule-b.0.line.6_total_ordinary_dividends": [
      6318,
      { cite: `${SCHEDULE_B}ii::b01`, work: "6,318.44, one payer" },
    ],

    /*
     * Pay from the purchase plan is already in box 1, so it comes off the gain: 140 x
     * (102.16 - 75.14) = 3,782.80 for the lot sold early, 120 x 15% x 61.30 = 1,103.40
     * for the lot held long enough (irs-pub-525-2025::sec::statutory-stock-options::b10).
     */
    "schedule-d.0.line.1b_proceeds": [
      14_563,
      { cite: `${SCHEDULE_D}i::b01`, work: "Form 8949 box A, one lot: 14,562.80" },
    ],
    "schedule-d.0.line.1b_cost": [
      10_520,
      { cite: `${SCHEDULE_D}i::b01`, work: "10,519.60, as the broker reported it" },
    ],
    "schedule-d.0.line.1b_adjustments": [
      -3783,
      {
        cite: "irs-8949-face-2025::sec::face-part-i::b03",
        work: "140 x (102.16 - 75.14) = 3,782.80, code B",
      },
    ],
    "schedule-d.0.line.1b_gain_loss": [
      260,
      { cite: `${SCHEDULE_D}i::b01`, work: "14,563 - 10,520 - 3,783 = 260" },
    ],
    "schedule-d.0.line.2_proceeds": [
      21_844,
      { cite: `${SCHEDULE_D}i::b01`, work: "Form 8949 box B, one lot: 21,844.20" },
    ],
    "schedule-d.0.line.2_cost": [
      20_973,
      { cite: `${SCHEDULE_D}i::b01`, work: "the value at vest: 210 x 99.87 = 20,972.70" },
    ],
    /*
     * Column (h) combines the whole dollars of columns (d), (e) and (g): line 2 is 21,844 -
     * 20,973 = 871, line 8b 23,789 - 12,046 - 1,103 = 10,640. With cents kept to the end,
     * as tenforty does, line 7 is 1,132 and line 15 -5,971.
     */
    "schedule-d.0.line.2_gain_loss": [
      871,
      { cite: `${SCHEDULE_D}i::b01`, work: "21,844 - 20,973 + 0 = 871" },
    ],
    "schedule-d.0.line.7_net_short_term_gain_loss": [
      1131,
      { cite: `${SCHEDULE_D}i::b02`, work: "260 + 871 = 1,131" },
    ],
    /* Both lots of box D are on Form 8949: line 8a, for a lot with no adjustment, is a choice. */
    "schedule-d.0.line.8b_proceeds": [
      23_789,
      { cite: `${SCHEDULE_D}ii::b01`, work: "12,482.40 + 11,306.24 = 23,788.64" },
    ],
    "schedule-d.0.line.8b_cost": [
      12_046,
      { cite: `${SCHEDULE_D}ii::b01`, work: "5,898.00 + 6,148.19 = 12,046.19" },
    ],
    "schedule-d.0.line.8b_adjustments": [
      -1103,
      {
        cite: "irs-8949-face-2025::sec::face-part-ii::b03",
        work: "120 x 15% x 61.30 = 1,103.40, code B",
      },
    ],
    "schedule-d.0.line.8b_gain_loss": [
      10_640,
      { cite: `${SCHEDULE_D}ii::b01`, work: "23,789 - 12,046 - 1,103 = 10,640" },
    ],
    "schedule-d.0.line.13_capital_gain_distributions": [
      1420,
      { cite: `${SCHEDULE_D}ii::b02`, work: "box 2a: 1,420.16" },
    ],
    "schedule-d.0.line.14_long_term_loss_carryover": [
      18_030,
      {
        cite: "irs-1040sd-inst-2025::sec::capital-loss-carryover-worksheet-lines-6-and-14::b03",
        work: "22,342 - (3,000 + 1,312) = 18,030, from the 2024 Schedule D",
      },
    ],
    "schedule-d.0.line.15_net_long_term_gain_loss": [
      -5970,
      {
        cite: "irs-8949-inst-2025::sec::line-2::b01",
        work: "10,640 of line 8b + 1,420 - 18,030 = -5,970",
      },
    ],
    "schedule-d.1.line.16_combined_gain_loss": [
      -4839,
      "tenforty",
      { cite: `${SCHEDULE_D}iii::b01`, work: "1,131 - 5,970 = -4,839; with cents -4,838.89" },
    ],
    "schedule-d.1.line.21_allowable_loss": [
      3000,
      { cite: `${SCHEDULE_D}iii::b02`, work: "the smaller of 4,839 and 3,000" },
    ],
    "form-1040.line.7a": [-3000, "taxcalc", "tenforty"],
    "form-1040.line.9": [565_438, "taxcalc", "tenforty"], // 561,041 + 1,079 + 6,318 - 3,000
    "form-1040.line.11a": [565_438, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.11b": [565_438, "taxcalc", "tenforty", "policyengine"],

    "schedule-a.0.line.1_medical_dental_expenses": [
      2310,
      { cite: `${SCHEDULE_A}1`, work: "2,310, all lost under line 3" },
    ],
    "schedule-a.0.line.2_agi_from_1040": [
      565_438,
      { cite: `${SCHEDULE_A}1`, work: "Form 1040 line 11b" },
    ],
    "schedule-a.0.line.3_agi_multiplied": [
      42_408,
      "tenforty",
      { cite: `${SCHEDULE_A}1`, work: "565,438 x 7.5% = 42,407.85" },
    ],
    "schedule-a.0.line.5a_state_local_income_or_sales_tax": [
      49_254,
      {
        cite: `${SCHEDULE_A}1`,
        work: "box 17 and SDI: 20,263.22 + 21,753.16 + 3,891.54 + 3,346.32 = 49,254.24",
      },
    ],
    "schedule-a.0.line.5b_real_estate_taxes": [
      15_380,
      { cite: `${SCHEDULE_A}1`, work: "7,608.42 + 7,771.55 = 15,379.97" },
    ],
    "schedule-a.0.line.5c_personal_property_taxes": [
      386,
      { cite: `${SCHEDULE_A}1`, work: "386, by the answer" },
    ],
    "schedule-a.0.line.5d_total_state_local_taxes": [
      65_020,
      "tenforty",
      { cite: `${SCHEDULE_A}1`, work: "49,254 + 15,380 + 386 = 65,020" },
    ],
    "schedule-a.0.line.5e_salt_cap": [
      20_369,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: `${SCHEDULE_A}2`,
        work: "40,000 - (565,438 - 500,000) x 30% = 20,368.60",
      },
    ],
    "schedule-a.0.line.7_total_taxes": [
      20_369,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 5e alone" },
    ],
    /* The new loan paid off the old one, so the debt was under $750,000 all year: no limit. */
    "schedule-a.0.line.8a_mortgage_interest_form1098": [
      52_149,
      {
        cite: "irs-pub-936-2025::sec::home-acquisition-debt::b02",
        work: "both loans: 42,991.38 + 9,157.24 = 52,148.62",
      },
    ],
    "schedule-a.0.line.8e_total_mortgage_interest_points": [
      52_149,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 8a alone" },
    ],
    "schedule-a.0.line.10_total_interest": [
      52_149,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 8e alone" },
    ],
    "schedule-a.0.line.11_gifts_cash_check": [
      5900,
      { cite: `${SCHEDULE_A}3`, work: "5,900, by the answer; far under 60% of the AGI" },
    ],
    "schedule-a.0.line.14_total_gifts": [5900, "taxcalc", "tenforty", "policyengine"],
    "schedule-a.0.line.17_total_itemized_deductions": [
      78_418,
      "taxcalc",
      "tenforty",
      "policyengine",
    ], // 20,369 + 52,149 + 5,900
    "form-1040.line.12e": [78_418, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.14": [
      78_418,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "line 12e alone" },
    ],
    "form-1040.line.15": [487_020, "taxcalc", "tenforty", "policyengine"], // 565,438 - 78,418
    /*
     * No gain is left for the lower rates: Schedule D line 15 is a loss. The dividends have
     * them. Each worksheet line is in whole dollars. With its cents kept the sum is
     * 109,104.89. The three tools keep the cents of every line and say 109,105, so they are
     * $1 higher here and on lines 18, 22, 24 and 37.
     */
    "form-1040.line.16": [
      109_104,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: TAX_WORKSHEET,
        work: "481,917 x 32% - 45,874 = 108,339; 5,103 x 15% = 765; 108,339 + 765 = 109,104",
      },
    ],
    "form-1040.line.18": [109_104, "taxcalc", "tenforty", "policyengine"],
    "schedule-3.0.line.1": [
      91,
      {
        cite: "irs-1040-inst-2025::sec::specific-instructions-2::b01",
        work: "box 7: 91.36, not more than $600, so no Form 1116",
      },
    ],
    "schedule-3.0.line.8": [
      91,
      "tenforty",
      { cite: "irs-1040s3-face-2025::sec::face-part-i::b02", work: "line 1 alone" },
    ],
    "form-1040.line.20": [91, "taxcalc", "tenforty"],
    "form-1040.line.21": [91, "taxcalc", "tenforty"],
    "form-1040.line.22": [109_013, "taxcalc", "tenforty"], // 109,104 - 91

    "form-8959.0.line.1_medicare_wages_tips": [
      603_155,
      { cite: `${FORM_8959}i::b01`, work: "box 5: 324,295.36 + 278,859.75 = 603,155.11" },
    ],
    "form-8959.0.line.4_total_medicare_wages": [
      603_155,
      { cite: `${FORM_8959}i::b01`, work: "line 1 alone" },
    ],
    "form-8959.0.line.5_filing_status_threshold_wages": [
      250_000,
      { cite: `${FORM_8959}i::b01`, work: "married filing jointly: 250,000" },
    ],
    "form-8959.0.line.6_excess_medicare_wages": [
      353_155,
      { cite: `${FORM_8959}i::b01`, work: "603,155 - 250,000 = 353,155" },
    ],
    "form-8959.0.line.7_additional_medicare_tax_wages": [
      3178,
      { cite: `${FORM_8959}i::b01`, work: "353,155 x 0.9% = 3,178.40" },
    ],
    "form-8959.0.line.18_total_additional_medicare_tax": [3178, "taxcalc", "policyengine"],
    "form-8959.0.line.19_medicare_tax_withheld": [
      10_574,
      { cite: `${FORM_8959}v::b01`, work: "box 6: 5,820.94 + 4,753.20 = 10,574.14" },
    ],
    "form-8959.0.line.20_medicare_wages_from_line1": [
      603_155,
      { cite: `${FORM_8959}v::b01`, work: "line 1" },
    ],
    "form-8959.0.line.21_regular_medicare_tax_on_wages": [
      8746,
      { cite: `${FORM_8959}v::b01`, work: "603,155 x 1.45% = 8,745.75" },
    ],
    "form-8959.0.line.22_additional_medicare_tax_withholding_wages": [
      1828,
      { cite: `${FORM_8959}v::b01`, work: "10,574 - 8,746 = 1,828" },
    ],
    "form-8959.0.line.24_total_additional_medicare_tax_withholding": [
      1828,
      { cite: `${FORM_8959}v::b01`, work: "line 22 alone" },
    ],
    "schedule-2.0.line.11_additional_medicare_tax": [3178, "taxcalc", "policyengine"],
    "form-8960.0.line.1": [1079, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 2b" }],
    "form-8960.0.line.2": [6318, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 3b" }],
    "form-8960.0.line.5a": [-3000, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 7a" }],
    "form-8960.0.line.5d": [-3000, { cite: `${FORM_8960}i::b01`, work: "line 5a alone" }],
    "form-8960.0.line.8": [
      4397,
      { cite: `${FORM_8960}i::b01`, work: "1,079 + 6,318 - 3,000 = 4,397" },
    ],
    "form-8960.0.line.12": [
      4397,
      { cite: `${FORM_8960}iii::b01`, work: "4,397 - 0: no expense is allocated" },
    ],
    "form-8960.0.line.13": [565_438, { cite: `${FORM_8960}iii::b01`, work: "the AGI" }],
    "form-8960.0.line.14": [
      250_000,
      { cite: `${FORM_8960}iii::b01`, work: "married filing jointly: 250,000" },
    ],
    "form-8960.0.line.15": [
      315_438,
      { cite: `${FORM_8960}iii::b01`, work: "565,438 - 250,000 = 315,438" },
    ],
    "form-8960.0.line.16": [
      4397,
      { cite: `${FORM_8960}iii::b01`, work: "the smaller of 4,397 and 315,438" },
    ],
    "form-8960.0.line.17": [167, "taxcalc", "policyengine"], // 4,397 x 3.8% = 167.09
    "schedule-2.0.line.12_net_investment_income_tax": [167, "taxcalc", "policyengine"],
    "schedule-2.1.line.21_total_other_taxes": [3345, "taxcalc", "tenforty"], // 3,178 + 167
    "form-1040.line.23": [3345, "taxcalc", "tenforty"],
    "form-1040.line.24": [112_358, "taxcalc", "tenforty"], // 109,013 + 3,345

    "form-1040.line.25a": [
      110_190,
      { cite: ROUNDING, work: "box 2: 59,324.66 + 50,864.94 = 110,189.60" },
    ],
    "form-1040.line.25c": [1828, { cite: `${FORM_8959}v::b01`, work: "Form 8959 line 24" }],
    "form-1040.line.25d": [
      112_018,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "110,190 + 1,828 = 112,018" },
    ],
    "form-1040.line.33": [
      112_018,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25d alone: the 2024 refund was paid out" },
    ],
    /* No penalty: less than $1,000 is owed. */
    "form-1040.line.37": [
      340,
      "tenforty",
      { cite: `${FORM_1040}2::b03`, work: "112,358 - 112,018 = 340" },
    ],

    "schedule-ca.0.line.1a_federal": [
      561_041,
      { cite: `${SCHEDULE_CA}i::b01`, work: "Form 1040 line 1a" },
    ],
    "schedule-ca.0.line.1z_federal": [
      561_041,
      "tenforty",
      { cite: `${SCHEDULE_CA}i::b01`, work: "line 1a alone" },
    ],
    "schedule-ca.0.line.2b_federal": [
      1079,
      { cite: `${SCHEDULE_CA}i::b01`, work: "Form 1040 line 2b" },
    ],
    "schedule-ca.0.line.3a_federal": [
      5103,
      { cite: `${SCHEDULE_CA}i::b01`, work: "Form 1040 line 3a" },
    ],
    "schedule-ca.0.line.3b_federal": [
      6318,
      { cite: `${SCHEDULE_CA}i::b01`, work: "Form 1040 line 3b" },
    ],
    "schedule-ca.0.line.7a_federal": [
      -3000,
      { cite: `${SCHEDULE_CA}i::b01`, work: "Form 1040 line 7a" },
    ],
    "schedule-ca.2.line.b10_federal": [
      565_438,
      "tenforty",
      { cite: `${SCHEDULE_CA}i::b05`, work: "561,041 + 1,079 + 6,318 - 3,000 = 565,438" },
    ],
    "schedule-ca.3.line.c27_federal": [
      565_438,
      "tenforty",
      { cite: `${SCHEDULE_CA}i::b08`, work: "565,438 - 0 of adjustments" },
    ],
    "form-540.line.12_state_wages": [
      561_041,
      {
        cite: "ca-540-inst-2025::sec::line-12-state-wages::b01",
        work: "box 16: 305,681.56 + 255,359.75 = 561,041.31",
      },
    ],
    "form-540.line.13_federal_agi": [565_438, "tenforty", "policyengine"],
    "form-540.line.15_ca_agi_before_additions": [
      565_438,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "565,438 - 0 = 565,438" },
    ],
    "form-540.line.17_ca_agi": [565_438, "tenforty", "policyengine"],

    "schedule-ca.4.page2.taxes_5a_federal": [
      49_254,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 5a" },
    ],
    "schedule-ca.4.page2.taxes_5b_federal": [
      15_380,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 5b" },
    ],
    "schedule-ca.4.page2.taxes_5c_federal": [
      386,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 5c" },
    ],
    "schedule-ca.4.page2.taxes_5d_federal": [
      65_020,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 5d" },
    ],
    "schedule-ca.4.page2.taxes_5e_federal": [
      20_369,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 5e" },
    ],
    "schedule-ca.4.page2.taxes_7_federal": [
      20_369,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5e alone" },
    ],
    "schedule-ca.4.page2.taxes_5a_subtractions": [
      49_254,
      { cite: STATE_TAXES, work: "all of the state income tax and the SDI" },
    ],
    "schedule-ca.4.page2.taxes_5e_subtractions": [
      49_254,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5a, column B" },
    ],
    "schedule-ca.4.page2.taxes_7_subtractions": [
      49_254,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5e alone" },
    ],
    "schedule-ca.4.page2.taxes_5e_additions": [
      44_651,
      { cite: STATE_TAXES, work: "over the federal limit: 65,020 - 20,369 = 44,651" },
    ],
    "schedule-ca.4.page2.taxes_7_additions": [
      44_651,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5e alone" },
    ],
    /* The federal limit on mortgages took nothing off, so columns B and C stay blank. */
    "schedule-ca.4.page2.interest_8a_federal": [
      52_149,
      {
        cite: "ca-540-sched-ca-inst-2025::sec::line-8-home-mortgage-interest::b01",
        work: "Schedule A line 8a",
      },
    ],
    "schedule-ca.4.page2.interest_8e_federal": [
      52_149,
      { cite: `${SCHEDULE_CA}ii::b02`, work: "line 8a alone" },
    ],
    "schedule-ca.4.page2.interest_10_federal": [
      52_149,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii::b02`, work: "line 8e alone" },
    ],
    "schedule-ca.5.page2.charity_11_federal": [
      5900,
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "Schedule A line 11" },
    ],
    "schedule-ca.5.page2.charity_14_federal": [
      5900,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "line 11 alone" },
    ],
    "schedule-ca.5.page2.total_itemized_17_federal": [
      78_418,
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "20,369 + 52,149 + 5,900 = 78,418" },
    ],
    "schedule-ca.5.page2.total_itemized_17_subtractions": [
      49_254,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "line 7 alone" },
    ],
    "schedule-ca.5.page2.total_itemized_17_additions": [
      44_651,
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "line 7 alone" },
    ],
    "schedule-ca.5.page2.total_itemized_18_combined": [
      73_815,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "78,418 - 49,254 + 44,651 = 73,815" },
    ],
    "schedule-ca.5.page2.job_expenses_23_agi": [
      565_438,
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "Form 1040 line 11b" },
    ],
    "schedule-ca.5.page2.job_expenses_24_threshold": [
      11_309,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "565,438 x 2% = 11,308.76" },
    ],
    "schedule-ca.5.page2.total_itemized_26": [
      73_815,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b02`, work: "73,815 + 0 of job expenses" },
    ],
    "schedule-ca.5.page2.total_itemized_28": [73_815, "tenforty", "policyengine"],
    "schedule-ca.5.page2.total_itemized_29": [
      70_153,
      "tenforty",
      "policyengine",
      {
        cite: "ca-540-sched-ca-inst-2025::sec::itemized-deductions-worksheet::b01",
        work: "(565,438 - 504,411) x 6% = 3,661.62, less than 80%; 73,815 - 3,662 = 70,153",
      },
    ],
    "schedule-ca.5.page2.total_itemized_30_standard_or_itemized": [
      70_153,
      "tenforty",
      "policyengine",
    ],
    "form-540.line.18_deductions": [70_153, "tenforty", "policyengine"],
    "form-540.line.19_taxable_income": [495_285, "tenforty", "policyengine"], // 565,438 - 70,153

    "form-540.line.7_personal_exemption_count": [
      2,
      { cite: `${FORM_540}1::b02`, work: "box 2 (married filing jointly): 2" },
    ],
    "form-540.line.7_personal_exemption_amount": [
      306,
      "tenforty",
      { cite: `${FORM_540}1::b02`, work: "2 x 153 = 306" },
    ],
    "form-540.line.11_total_exemption_amount": [
      306,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "line 7 alone" },
    ],
    "form-540.line.31_tax_amount": [
      38_939,
      "tenforty",
      "policyengine",
      {
        cite: "ca-540nr-booklet-2025::sec::schedule-x::b01",
        work: "Schedule Y: 6,403.94 + (495,285 - 145,448) x 9.3% = 38,938.78",
      },
    ],
    "form-540.line.32_exemption_credits": [
      6,
      "tenforty",
      "policyengine",
      {
        cite: "ca-540-inst-2025::sec::agi-limitation-worksheet::b01",
        work: "61,027 / 2,500 = 24.4, so 25; 306 - 25 x 6 x 2 = 6",
      },
    ],
    "form-540.line.33_tax_after_exemption_credits": [38_933, "tenforty", "policyengine"], // 38,939 - 6
    "form-540.line.35_total_tax_after_credits": [38_933, "tenforty", "policyengine"],
    "form-540.line.48_tax_after_credits": [38_933, "tenforty", "policyengine"],
    "form-540.line.64_total_tax": [38_933, "tenforty", "policyengine"],
    "form-540.line.71_ca_income_tax_withheld": [
      42_016,
      {
        cite: "ca-540-inst-2025::sec::line-71-california-income-tax-withheld::b01",
        work: "box 17: 20,263.22 + 21,753.16 = 42,016.38",
      },
    ],
    "form-540.line.78_total_payments": [
      42_016,
      "tenforty",
      { cite: `${FORM_540}3::b01`, work: "line 71 alone: SDI is no payment" },
    ],
    "form-540.line.91_use_tax": [118, { cite: `${FORM_540}3::b01`, work: "118, by the answer" }],
    "form-540.line.93_payments_balance": [
      41_898,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "42,016 - 118 = 41,898" },
    ],
    "form-540.line.95_payments_after_isr_penalty": [
      41_898,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "41,898 - 0: covered all year" },
    ],
    "form-540.line.97_overpaid_tax": [
      2965,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "41,898 - 38,933 = 2,965" },
    ],
    "form-540.line.99_overpaid_tax_available": [
      2965,
      "tenforty",
      { cite: `${FORM_540}4::b01`, work: "nothing applied to 2026" },
    ],
    "form-540.line.115_refund_or_no_amount_due": [
      2965,
      "tenforty",
      { cite: `${FORM_540}5::b01`, work: "all of line 99 is refunded" },
    ],
  },
};
