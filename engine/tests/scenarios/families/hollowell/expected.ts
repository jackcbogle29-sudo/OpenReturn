import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the five documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree.
 * { cite, work } is a hand calculation from the text it names. A line that adds
 * or subtracts other lines takes them in whole dollars, as the form prints them.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const SCHEDULE_A = "irs-1040sa-face-2025::sec::face-page-1::";
const SCHEDULE_D = "irs-1040sd-face-2025::sec::face-part-";
const SCHEDULE_8812 = "irs-1040s8-face-2025::sec::face-part-i::";
const FORM_8959 = "irs-8959-face-2025::sec::face-part-";
const FORM_8960 = "irs-8960-face-2025::sec::face-part-";

/* No effect on the tax: line 17 is 44,260 either way. */
const CENTS_IN_LINE_5D =
  'The engine adds lines 5a and 5b with their cents, 14,122.51, so the form shows 14,123 under 2,860 and 11,262. "Add lines 5a through 5c" (irs-1040sa-face-2025::sec::face-page-1::b01) takes those lines in whole dollars (AGENTS.md, "Whole-dollar rounding convention").';

export const expected: FamilyExpected = {
  /*
   * Schedule B: over $1,500 of interest, and of dividends. Schedule D and Form 8949:
   * no basis was reported for the vested shares. Schedule 8812: two children under 17.
   * Schedule 2 for Form 8959 (one box 5 is over $200,000) and Form 8960 (AGI over
   * $250,000). Schedule 3 for the foreign tax a fund paid.
   * No Form 1116: $36.18, all on a Form 1099-DIV, is under $600. No Schedule 1: all
   * income has a line of its own. No Form 8995: no dividend is a section 199A dividend.
   * No Form 8283: the clothes are worth $500 or less. No Form 6251: its line 7 (68,319)
   * is under its line 10 (78,153).
   */
  files: [
    "form-1040",
    "schedule-2",
    "schedule-3",
    "schedule-a",
    "schedule-b",
    "schedule-d",
    "schedule-8812",
    "form-8949",
    "form-8959",
    "form-8960",
  ],
  lines: {
    "form-1040.line.1a": [
      414_643,
      {
        cite: "irs-1040-inst-2025::sec::line-1a::b01",
        work: "333,860.94 + 80,782.29 = 414,643.23",
      },
    ],
    "form-1040.line.1z": [
      414_643,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2b": [
      1858,
      { cite: "irs-1040-inst-2025::sec::line-2b::b01", work: "1,689.38 + 168.90 = 1,858.28" },
    ],
    "form-1040.line.3a": [
      5044,
      { cite: "irs-1040-inst-2025::sec::line-3a::b01", work: "box 1b: 5,043.72" },
    ],
    "form-1040.line.3b": [
      5968,
      { cite: "irs-1040-inst-2025::sec::line-3b::b01", work: "box 1a: 5,968.15" },
    ],
    "schedule-b.0.line.2_total_interest": [
      1858,
      {
        cite: "irs-1040sb-face-2025::sec::face-part-i::b01",
        work: "First Prairie 1,689 + Harrowick 169 = 1,858",
      },
    ],
    "schedule-b.0.line.4_taxable_interest": [
      1858,
      { cite: "irs-1040sb-face-2025::sec::face-part-i::b01", work: "1,858 - 0 = 1,858" },
    ],
    "schedule-b.0.line.6_total_ordinary_dividends": [
      5968,
      { cite: "irs-1040sb-face-2025::sec::face-part-ii::b01", work: "Harrowick alone: 5,968.15" },
    ],

    /*
     * The two sales of vested shares, box B. The 1099-B leaves box 1e blank; the plan's
     * page has the value at vest, which was pay: 6,940.35 and 56,544.00.
     */
    "schedule-d.0.line.2_proceeds": [
      65_624,
      { cite: `${SCHEDULE_D}i::b01`, work: "7,916.92 + 57,707.20 = 65,624.12" },
    ],
    "schedule-d.0.line.2_cost": [
      63_484,
      { cite: `${SCHEDULE_D}i::b01`, work: "6,940.35 + 56,544.00 = 63,484.35" },
    ],
    "schedule-d.0.line.2_gain_loss": [
      2140,
      { cite: `${SCHEDULE_D}i::b01`, work: "65,624 - 63,484 = 2,140 (976.57 + 1,163.20)" },
    ],
    "schedule-d.0.line.7_net_short_term_gain_loss": [
      2140,
      "tenforty",
      { cite: `${SCHEDULE_D}i::b02`, work: "line 2 alone" },
    ],
    /* The fund shares, box D, may go on line 8a or 8b. */
    "schedule-d.0.line.13_capital_gain_distributions": [
      1518,
      { cite: `${SCHEDULE_D}ii::b02`, work: "box 2a: 1,517.92" },
    ],
    "schedule-d.0.line.15_net_long_term_gain_loss": [
      11_102,
      "tenforty",
      { cite: `${SCHEDULE_D}ii::b02`, work: "21,486 - 11,902 = 9,584; 9,584 + 1,518 = 11,102" },
    ],
    "schedule-d.1.line.16_combined_gain_loss": [
      13_242,
      "tenforty",
      { cite: `${SCHEDULE_D}iii::b01`, work: "2,140 + 11,102 = 13,242" },
    ],
    "form-1040.line.7a": [13_242, "taxcalc", "tenforty"],
    "form-1040.line.9": [435_711, "taxcalc", "tenforty"], // 414,643 + 1,858 + 5,968 + 13,242
    "form-1040.line.11a": [435_711, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.11b": [435_711, "taxcalc", "tenforty", "policyengine"],

    "schedule-a.0.line.1_medical_dental_expenses": [
      3185,
      { cite: `${SCHEDULE_A}b01`, work: "3,184.55, the filer's answer" },
    ],
    "schedule-a.0.line.2_agi_from_1040": [
      435_711,
      { cite: `${SCHEDULE_A}b01`, work: "Form 1040 line 11b" },
    ],
    "schedule-a.0.line.3_agi_multiplied": [
      32_678,
      "tenforty",
      { cite: `${SCHEDULE_A}b01`, work: "435,711 x 0.075 = 32,678.33" },
    ],
    "schedule-a.0.line.4_net_medical_dental": [
      0,
      { cite: `${SCHEDULE_A}b01`, work: "line 3 is more than line 1: enter -0-" },
    ],
    /*
     * Sales tax worksheet: Texas table, four people, $300,000 or more: 2,167
     * (irs-1040sa-inst-2025::sec::total-itemized-deductions::b23 and b24).
     */
    "schedule-a.0.line.5a_state_local_income_or_sales_tax": [
      2860,
      {
        cite: "irs-1040sa-inst-2025::sec::optional-sales-tax-tables::b04",
        work: "2,167 x (2.0 / 6.25 = 0.320) = 693.44; 2,167 + 693.44 = 2,860.44",
      },
    ],
    "schedule-a.0.line.5b_real_estate_taxes": [
      11_262,
      { cite: `${SCHEDULE_A}b01`, work: "Form 1098, box 10: 11,262.07" },
    ],
    "schedule-a.0.line.5d_total_state_local_taxes": [
      14_122,
      "tenforty",
      { cite: `${SCHEDULE_A}b01`, work: "2,860 + 11,262 = 14,122" },
    ],
    "schedule-a.0.line.5e_salt_cap": [14_122, "taxcalc", "tenforty", "policyengine"], // under 40,000
    "schedule-a.0.line.7_total_taxes": [
      14_122,
      "tenforty",
      { cite: `${SCHEDULE_A}b02`, work: "line 5e alone" },
    ],
    "schedule-a.0.line.8a_mortgage_interest_form1098": [
      24_998,
      {
        cite: "irs-1040sa-inst-2025::sec::line-8a::b01",
        work: "box 1: 24,997.78; a loan of 2022 for $538,000, under the limit of $750,000",
      },
    ],
    "schedule-a.0.line.8e_total_mortgage_interest_points": [
      24_998,
      "tenforty",
      { cite: `${SCHEDULE_A}b02`, work: "line 8a alone" },
    ],
    "schedule-a.0.line.10_total_interest": [
      24_998,
      "tenforty",
      { cite: `${SCHEDULE_A}b02`, work: "line 8e alone" },
    ],
    "schedule-a.0.line.11_gifts_cash_check": [
      4725,
      { cite: `${SCHEDULE_A}b03`, work: "4,725.00, the filer's answer" },
    ],
    "schedule-a.0.line.12_gifts_other_than_cash": [
      415,
      { cite: `${SCHEDULE_A}b03`, work: "415.00, the filer's answer" },
    ],
    "schedule-a.0.line.14_total_gifts": [5140, "taxcalc", "tenforty", "policyengine"], // 4,725 + 415
    "schedule-a.0.line.17_total_itemized_deductions": [
      44_260, // 14,122 + 24,998 + 5,140
      "taxcalc",
      "tenforty",
      "policyengine",
    ],
    "form-1040.line.12e": [44_260, "taxcalc", "tenforty", "policyengine"], // over 31,500
    "form-1040.line.14": [
      44_260,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "line 12e alone" },
    ],
    "form-1040.line.15": [
      391_451,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "435,711 - 44,260 = 391,451" },
    ],
    /*
     * Qualified Dividends and Capital Gain Tax Worksheet: 5,044 + 11,102 = 16,146 at 15%
     * (the 0% rate ends at 96,700), and 375,305 by the Tax Computation Worksheet.
     */
    "form-1040.line.16": [
      78_189,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: "irs-1040-inst-2025::sec::2025-tax-computation-worksheet-line-16::b02",
        work: "375,305 x 0.24 - 14,306 = 75,767.20; 16,146 x 0.15 = 2,421.90; together 78,189.10",
      },
    ],
    "form-1040.line.18": [78_189, "taxcalc", "tenforty", "policyengine"],
    "schedule-3.0.line.1": [
      36,
      { cite: "irs-1040-inst-2025::sec::specific-instructions-2::b01", work: "box 7: 36.18" },
    ],
    "schedule-3.0.line.8": [
      36,
      "tenforty",
      { cite: "irs-1040s3-face-2025::sec::face-part-i::b02", work: "line 1 alone" },
    ],

    "schedule-8812.0.line.1_form_1040_line_11a": [
      435_711,
      { cite: `${SCHEDULE_8812}b01`, work: "Form 1040 line 11a" },
    ],
    "schedule-8812.0.line.3_modified_agi": [
      435_711,
      { cite: `${SCHEDULE_8812}b01`, work: "line 1 alone" },
    ],
    "schedule-8812.0.line.4_qualifying_children_under_17": [
      2,
      { cite: `${SCHEDULE_8812}b01`, work: "Tess is 11 and Jonah is 7 at the end of 2025" },
    ],
    "schedule-8812.0.line.5_qualifying_children_times_2200": [
      4400,
      { cite: `${SCHEDULE_8812}b01`, work: "2 x 2,200 = 4,400" },
    ],
    "schedule-8812.0.line.8_total_credit_before_limit": [
      4400,
      { cite: `${SCHEDULE_8812}b01`, work: "line 5 alone" },
    ],
    "schedule-8812.0.line.9_filing_status_threshold": [
      400_000,
      { cite: `${SCHEDULE_8812}b01`, work: "married filing jointly" },
    ],
    "schedule-8812.0.line.10_excess_over_threshold": [
      36_000,
      { cite: `${SCHEDULE_8812}b01`, work: "435,711 - 400,000 = 35,711, up to the next 1,000" },
    ],
    "schedule-8812.0.line.11_phaseout_amount": [
      1800,
      { cite: `${SCHEDULE_8812}b02`, work: "36,000 x 0.05 = 1,800" },
    ],
    "schedule-8812.0.line.12_credit_after_phaseout": [2600, "taxcalc", "policyengine"], // 4,400 - 1,800
    "schedule-8812.0.line.13_credit_limit_worksheet_a": [
      78_153,
      { cite: "irs-1040s8-inst-2025::sec::line-21::b02", work: "78,189 - 36 = 78,153" },
    ],
    "schedule-8812.0.line.14_child_tax_credit_and_other_dependents": [
      2600,
      "taxcalc",
      { cite: `${SCHEDULE_8812}b02`, work: "the smaller of 2,600 and 78,153" },
    ],
    "form-1040.line.19": [
      2600,
      "taxcalc",
      { cite: `${FORM_1040}2::b01`, work: "Schedule 8812 line 14" },
    ],
    "form-1040.line.20": [36, "taxcalc", "tenforty"],
    "form-1040.line.21": [2636, "taxcalc", "tenforty"], // 2,600 + 36
    "form-1040.line.22": [75_553, "taxcalc", "tenforty"], // 78,189 - 2,636

    "form-8959.0.line.1_medicare_wages_tips": [
      443_336,
      { cite: `${FORM_8959}i::b01`, work: "box 5: 357,360.94 + 85,975.28 = 443,336.22" },
    ],
    "form-8959.0.line.4_total_medicare_wages": [
      443_336,
      { cite: `${FORM_8959}i::b01`, work: "line 1 alone" },
    ],
    "form-8959.0.line.5_filing_status_threshold_wages": [
      250_000,
      { cite: `${FORM_8959}i::b01`, work: "married filing jointly" },
    ],
    "form-8959.0.line.6_excess_medicare_wages": [
      193_336,
      { cite: `${FORM_8959}i::b01`, work: "443,336 - 250,000 = 193,336" },
    ],
    "form-8959.0.line.7_additional_medicare_tax_wages": [
      1740,
      { cite: `${FORM_8959}i::b01`, work: "193,336 x 0.009 = 1,740.02" },
    ],
    "form-8959.0.line.18_total_additional_medicare_tax": [1740, "taxcalc", "policyengine"],
    "form-8959.0.line.19_medicare_tax_withheld": [
      7845,
      { cite: `${FORM_8959}v::b01`, work: "box 6: 6,597.98 + 1,246.64 = 7,844.62" },
    ],
    "form-8959.0.line.20_medicare_wages_from_line1": [
      443_336,
      { cite: `${FORM_8959}v::b01`, work: "line 1" },
    ],
    "form-8959.0.line.21_regular_medicare_tax_on_wages": [
      6428,
      { cite: `${FORM_8959}v::b01`, work: "443,336 x 0.0145 = 6,428.37" },
    ],
    "form-8959.0.line.22_additional_medicare_tax_withholding_wages": [
      1417,
      { cite: `${FORM_8959}v::b01`, work: "7,845 - 6,428 = 1,417" },
    ],
    "form-8959.0.line.24_total_additional_medicare_tax_withholding": [
      1417,
      { cite: `${FORM_8959}v::b01`, work: "line 22 alone" },
    ],
    "schedule-2.0.line.11_additional_medicare_tax": [1740, "taxcalc", "policyengine"],

    "form-8960.0.line.1": [1858, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 2b" }],
    "form-8960.0.line.2": [5968, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 3b" }],
    "form-8960.0.line.5a": [13_242, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 7a" }],
    "form-8960.0.line.5d": [13_242, { cite: `${FORM_8960}i::b01`, work: "line 5a alone" }],
    "form-8960.0.line.8": [
      21_068,
      { cite: `${FORM_8960}i::b01`, work: "1,858 + 5,968 + 13,242 = 21,068" },
    ],
    /* Line 9b: "Sales taxes aren't deductible", and the filer puts no property tax here. */
    "form-8960.0.line.12": [21_068, { cite: `${FORM_8960}iii::b01`, work: "21,068 - 0 = 21,068" }],
    "form-8960.0.line.13": [435_711, { cite: `${FORM_8960}iii::b01`, work: "Form 1040 line 11b" }],
    "form-8960.0.line.14": [
      250_000,
      { cite: `${FORM_8960}iii::b01`, work: "married filing jointly" },
    ],
    "form-8960.0.line.15": [
      185_711,
      { cite: `${FORM_8960}iii::b01`, work: "435,711 - 250,000 = 185,711" },
    ],
    "form-8960.0.line.16": [
      21_068,
      { cite: `${FORM_8960}iii::b01`, work: "the smaller of 21,068 and 185,711" },
    ],
    "form-8960.0.line.17": [801, "taxcalc", "policyengine"], // 21,068 x 0.038 = 800.58
    "schedule-2.0.line.12_net_investment_income_tax": [801, "taxcalc", "policyengine"],
    "schedule-2.1.line.21_total_other_taxes": [2541, "taxcalc", "tenforty"], // 1,740 + 801
    "form-1040.line.23": [2541, "taxcalc", "tenforty"],
    "form-1040.line.24": [
      78_094,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "75,553 + 2,541 = 78,094" },
    ],

    "form-1040.line.25a": [
      71_599,
      {
        cite: "irs-1040-inst-2025::sec::line-25a-form-s-w-2::b01",
        work: "box 2: 62,207.34 + 9,391.27 = 71,598.61",
      },
    ],
    "form-1040.line.25c": [
      1417,
      {
        cite: "irs-1040-inst-2025::sec::line-25c-other-forms::b01",
        work: "Form 8959 line 24",
      },
    ],
    "form-1040.line.25d": [
      73_016,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "71,599 + 1,417 = 73,016" },
    ],
    "form-1040.line.33": [
      73_016,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25d alone" },
    ],
    /* No penalty on line 38: 73,016 was withheld, over 110% of the 2024 tax of 45,653. */
    "form-1040.line.37": [
      5078,
      "tenforty",
      { cite: `${FORM_1040}2::b03`, work: "78,094 - 73,016 = 5,078" },
    ],
  },
  engineErrors: {
    "schedule-a.0.line.5d_total_state_local_taxes": CENTS_IN_LINE_5D,
    "schedule-a.0.line.5e_salt_cap": CENTS_IN_LINE_5D,
    "schedule-a.0.line.7_total_taxes": CENTS_IN_LINE_5D,
  },
};
