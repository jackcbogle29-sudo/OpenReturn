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
const SENIORS = "irs-1040s1a-face-2025::sec::face-part-v::b01";
const FOREIGN_TAX = "irs-1040-inst-2025::sec::specific-instructions-2::b02";
const PAYERS = "irs-1040sb-inst-2025::sec::line-1::b01";
const SCHEDULE_B = "irs-1040sb-face-2025::sec::face-part-";
const SCHEDULE_D = "irs-1040sd-face-2025::sec::face-part-";
const FORM_8949 = "irs-8949-face-2025::sec::face-part-";
const SCHEDULE_8812 = "irs-1040s8-face-2025::sec::face-part-i::b0";

export const expected: FamilyExpected = {
  /*
   * Form 1040; Schedule 1-A (both are over 65); Schedule 3 (the foreign tax, on
   * line 1: no Form 1116 at $600 or less, all of it from a fund); Schedule B, with
   * a second page for the interest; Schedule D and Form 8949 (the shares sold);
   * Schedule 8812 (Beatrix's mother, 91: a parent, with no gross income, whom they
   * support, irs-1040-inst-2025::sec::is-your-qualifying-relative::b01). Her Social
   * Security is hers and on no line here: it is no benefit of theirs. No
   * Form 8960: the income is under $250,000. No Form 6251: 64,942 of its line 6 at
   * 26%, before the lower rates for gains, is 16,885 and the regular tax is 21,750.
   * No Form 8606: all of the IRA was deducted. No state return: Texas has no income
   * tax.
   */
  files: [
    "form-1040",
    "schedule-1-a",
    "schedule-3",
    "schedule-8812",
    "schedule-b",
    "schedule-d",
    "form-8949",
  ],
  lines: {
    /*
     * 16 payers' forms and 14 rows. "If you still need more space, attach separate
     * statements using the same format as lines 1 and 5, but show your totals on
     * Schedule B" (irs-1040sb-inst-2025::sec::general-instructions::b02). The order
     * is the documents'. Kestrel Row Bank took over Marshgate Savings Bank:
     * one form, one row. Vellacott's $4,125 of Treasury interest is taxable here.
     * The engine fills the 14 rows and makes no statement: the return shows neither
     * Juniper Flat's $1,394 for Beatrix nor Vellacott's $4,296. No total is wrong.
     */
    "schedule-b.0.line.1_amount_1": [
      8092,
      { cite: PAYERS, work: "First Prairie Bank, joint: 6,460.11 + 1,612.05 + 19.83 = 8,091.99" },
    ],
    "schedule-b.0.line.1_amount_2": [
      1688,
      { cite: PAYERS, work: "First Prairie Bank, Conrad: 1,688.30" },
    ],
    "schedule-b.0.line.1_amount_3": [
      5935,
      { cite: PAYERS, work: "Alderstone National Bank, joint: 5,935.40" },
    ],
    "schedule-b.0.line.1_amount_4": [
      1540,
      { cite: PAYERS, work: "Alderstone National Bank, Beatrix: 1,540.06" },
    ],
    "schedule-b.0.line.1_amount_5": [
      4121,
      { cite: PAYERS, work: "Alderstone National Bank of Prairie City: 4,120.88" },
    ],
    "schedule-b.0.line.1_amount_6": [
      4291,
      { cite: PAYERS, work: "Copperline Savings Bank, joint: 3,987.20 + 303.55 = 4,290.75" },
    ],
    "schedule-b.0.line.1_amount_7": [
      967,
      { cite: PAYERS, work: "Copperline Savings Bank, Beatrix: 967.42" },
    ],
    "schedule-b.0.line.1_amount_8": [
      5009,
      { cite: PAYERS, work: "Kestrel Row Bank, Marshgate until March: 5,008.93" },
    ],
    "schedule-b.0.line.1_amount_9": [
      5610,
      { cite: PAYERS, work: "Gulf Heron Community Bank, the late form: 5,610.25" },
    ],
    "schedule-b.0.line.1_amount_10": [
      2240,
      { cite: PAYERS, work: "Pennywhistle Direct Bank, Conrad: 2,240.17" },
    ],
    "schedule-b.0.line.1_amount_11": [
      2237,
      { cite: PAYERS, work: "Pennywhistle Direct Bank, Beatrix: 2,236.91" },
    ],
    "schedule-b.0.line.1_amount_12": [
      1498,
      { cite: PAYERS, work: "Sandhopper FCU, Conrad: 33.08 + 1,464.52 = 1,497.60" },
    ],
    "schedule-b.0.line.1_amount_13": [
      1353,
      { cite: PAYERS, work: "Sandhopper FCU, Beatrix: 1,352.71" },
    ],
    "schedule-b.0.line.1_amount_14": [
      1406,
      { cite: PAYERS, work: "Juniper Flat Bank, Conrad: 1,406.30" },
    ],
    "schedule-b.0.line.2_total_interest": [
      51_677,
      {
        cite: ROUNDING,
        work: "47,381.44 of 15 bank forms (Juniper Flat, Beatrix: 1,393.77) + Vellacott 171.05 + 4,125.00 = 51,677.49",
      },
    ],
    "schedule-b.0.line.4_taxable_interest": [
      51_677,
      { cite: `${SCHEDULE_B}i::b01`, work: "51,677 - 0 of savings bonds" },
    ],
    "schedule-b.0.line.5_amount_1": [
      8707,
      { cite: `${SCHEDULE_B}ii::b01`, work: "Brindlecroft: 8,706.94" },
    ],
    "schedule-b.0.line.5_amount_2": [
      6588,
      { cite: `${SCHEDULE_B}ii::b01`, work: "Hallowmere: 6,588.02" },
    ],
    "schedule-b.0.line.5_amount_3": [
      37,
      { cite: `${SCHEDULE_B}ii::b01`, work: "Quillwater: 36.55. Its 5,702.16 is tax-exempt" },
    ],
    "schedule-b.0.line.5_amount_4": [
      10_122,
      { cite: `${SCHEDULE_B}ii::b01`, work: "Vellacott: 10,122.36" },
    ],
    "schedule-b.0.line.6_total_ordinary_dividends": [
      25_454,
      { cite: ROUNDING, work: "8,706.94 + 6,588.02 + 36.55 + 10,122.36 = 25,453.87" },
    ],

    "form-1040.line.2a": [
      5702,
      {
        cite: "irs-1040-inst-2025::sec::line-2a::b01",
        work: "Quillwater, box 12 of Form 1099-DIV: 5,702.16",
      },
    ],
    "form-1040.line.2b": [
      51_677,
      { cite: "irs-1040-inst-2025::sec::line-2b::b01", work: "Schedule B, line 4" },
    ],
    "form-1040.line.3a": [
      22_654,
      { cite: ROUNDING, work: "box 1b: 8,295.12 + 4,981.40 + 9,377.81 = 22,654.33" },
    ],
    "form-1040.line.3b": [25_454, { cite: `${SCHEDULE_B}ii::b01`, work: "Schedule B, line 6" }],
    /* All of it is taxed: the total goes on line 4b, and line 4a stays blank. */
    "form-1040.line.4b": [
      96_000,
      { cite: "irs-1040-inst-2025::sec::lines-4a-and-4b::b02", work: "box 2a: 96,000.00" },
    ],

    /*
     * Three sales, three boxes: A and D with the basis reported, E without. Lines 1a
     * and 8a would do for A and D: a choice that changes no total.
     */
    "schedule-d.0.line.1b_proceeds": [
      5219,
      { cite: `${FORM_8949}i::b02`, work: "box A, Ochre Kiln: 5,218.77" },
    ],
    "schedule-d.0.line.1b_cost": [
      6423,
      { cite: `${FORM_8949}i::b02`, work: "box A, Ochre Kiln: 6,422.87" },
    ],
    "schedule-d.0.line.1b_gain_loss": [
      -1204,
      { cite: `${SCHEDULE_D}i::b01`, work: "5,219 - 6,423 = -1,204" },
    ],
    "schedule-d.0.line.7_net_short_term_gain_loss": [
      -1204,
      "tenforty",
      { cite: `${SCHEDULE_D}i::b02`, work: "line 1b alone" },
    ],
    "schedule-d.0.line.8b_proceeds": [
      27_914,
      { cite: `${FORM_8949}ii::b02`, work: "box D, Haygate Farm Stores: 27,914.05" },
    ],
    "schedule-d.0.line.8b_cost": [
      10_773,
      { cite: `${FORM_8949}ii::b02`, work: "box D, Haygate Farm Stores: 10,772.51" },
    ],
    "schedule-d.0.line.8b_gain_loss": [
      17_141,
      { cite: `${SCHEDULE_D}ii::b01`, work: "27,914 - 10,773 = 17,141" },
    ],
    "schedule-d.0.line.9_proceeds": [
      9378,
      { cite: `${FORM_8949}ii::b02`, work: "box E, Old Tannery: 9,377.92" },
    ],
    "schedule-d.0.line.9_cost": [
      2310,
      { cite: `${FORM_8949}ii::b02`, work: "box E, Old Tannery, shares of 2006: 2,310.40" },
    ],
    "schedule-d.0.line.9_gain_loss": [
      7068,
      { cite: `${SCHEDULE_D}ii::b01`, work: "9,378 - 2,310 = 7,068" },
    ],
    "schedule-d.0.line.13_capital_gain_distributions": [
      5806,
      { cite: ROUNDING, work: "box 2a: 4,417.03 + 1,388.90 = 5,805.93" },
    ],
    "schedule-d.0.line.15_net_long_term_gain_loss": [
      30_015,
      "tenforty",
      { cite: `${SCHEDULE_D}ii::b02`, work: "17,141 + 7,068 + 5,806 = 30,015" },
    ],
    "schedule-d.1.line.16_combined_gain_loss": [
      28_811,
      "tenforty",
      { cite: `${SCHEDULE_D}iii::b01`, work: "-1,204 + 30,015 = 28,811" },
    ],
    "form-1040.line.7a": [28_811, "taxcalc", "tenforty"],
    "form-1040.line.9": [201_942, "taxcalc", "tenforty"], // 51,677 + 25,454 + 96,000 + 28,811
    "form-1040.line.11a": [201_942, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.11b": [201_942, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.12e": [34_700, "taxcalc", "tenforty", "policyengine"], // 31,500 + 2 x 1,600

    /* The cut comes off each person's 6,000, and every dollar over 150,000 counts. */
    "schedule-1-a.0.line.1_agi_form_1040": [
      201_942,
      { cite: SENIORS, work: "Form 1040, line 11b" },
    ],
    "schedule-1-a.0.line.3_modified_agi": [
      201_942,
      { cite: SENIORS, work: "201,942 + 0 of income left out abroad" },
    ],
    "schedule-1-a.1.line.31_magi_from_line_3": [201_942, { cite: SENIORS, work: "line 3" }],
    "schedule-1-a.1.line.32_senior_threshold": [
      150_000,
      { cite: SENIORS, work: "married filing jointly: 150,000" },
    ],
    "schedule-1-a.1.line.33_magi_over_threshold": [
      51_942,
      { cite: SENIORS, work: "201,942 - 150,000 = 51,942" },
    ],
    "schedule-1-a.1.line.34_senior_phaseout": [
      3117,
      { cite: SENIORS, work: "51,942 x 6% = 3,116.52" },
    ],
    "schedule-1-a.1.line.35_senior_amount_per_person": [
      2883,
      "tenforty",
      { cite: SENIORS, work: "6,000 - 3,117 = 2,883" },
    ],
    "schedule-1-a.1.line.36a_senior_deduction_you": [
      2883,
      { cite: SENIORS, work: "Conrad, born in 1957: line 35" },
    ],
    "schedule-1-a.1.line.36b_senior_deduction_spouse": [
      2883,
      { cite: SENIORS, work: "Beatrix, born in 1959: line 35" },
    ],
    "schedule-1-a.1.line.37_enhanced_senior_deduction": [
      5766,
      "taxcalc",
      "tenforty",
      "policyengine",
    ], // 2,883 + 2,883; with cents to the end 5,766.96
    "schedule-1-a.1.line.38_total_additional_deductions": [
      5766,
      "tenforty",
      { cite: "irs-1040s1a-face-2025::sec::face-part-vi::b01", work: "line 37 alone" },
    ],
    "form-1040.line.13b": [5766, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.14": [
      40_466,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "34,700 + 5,766 = 40,466" },
    ],
    "form-1040.line.15": [161_476, "taxcalc", "tenforty", "policyengine"], // 201,942 - 40,466
    "form-1040.line.16": [
      21_750,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: TAX_WORKSHEET,
        work: "gains and dividends 28,811 + 22,654 = 51,465, all at 15%: 7,720; on 161,476 - 51,465 = 110,011: 22% - 10,172 = 14,030 (irs-1040-inst-2025::sec::2025-tax-computation-worksheet-line-16::b02)",
      },
    ],
    "form-1040.line.18": [21_750, "taxcalc", "tenforty", "policyengine"],
    "schedule-3.0.line.1": [
      438,
      { cite: FOREIGN_TAX, work: "Hallowmere, box 7: 437.90, not over 600 and under the tax" },
    ],
    "schedule-3.0.line.8": [
      438,
      "tenforty",
      { cite: "irs-1040s3-face-2025::sec::face-part-i::b02", work: "line 1 alone" },
    ],
    /* Leonora Bramwithy moved in on February 1, 2025. A parent need not live with them at all. */
    "schedule-8812.0.line.1_form_1040_line_11a": [
      201_942,
      { cite: `${SCHEDULE_8812}1`, work: "Form 1040 line 11a" },
    ],
    "schedule-8812.0.line.3_modified_agi": [
      201_942,
      { cite: `${SCHEDULE_8812}1`, work: "201,942 + 0" },
    ],
    "schedule-8812.0.line.6_other_dependents": [
      1,
      { cite: `${SCHEDULE_8812}1`, work: "Beatrix's mother" },
    ],
    "schedule-8812.0.line.7_other_dependents_times_500": [
      500,
      { cite: `${SCHEDULE_8812}1`, work: "1 x 500 = 500" },
    ],
    "schedule-8812.0.line.8_total_credit_before_limit": [
      500,
      { cite: `${SCHEDULE_8812}1`, work: "line 7 alone: no child" },
    ],
    "schedule-8812.0.line.9_filing_status_threshold": [
      400_000,
      { cite: `${SCHEDULE_8812}1`, work: "married filing jointly: 400,000" },
    ],
    "schedule-8812.0.line.12_credit_after_phaseout": [
      500,
      { cite: `${SCHEDULE_8812}2`, work: "500 - 0: 201,942 is under 400,000" },
    ],
    "schedule-8812.0.line.13_credit_limit_worksheet_a": [
      21_312,
      {
        cite: "irs-1040s8-inst-2025::sec::line-21::b02",
        work: "Form 1040 line 18 less Schedule 3 line 1: 21,750 - 438 = 21,312",
      },
    ],
    "schedule-8812.0.line.14_child_tax_credit_and_other_dependents": [
      500,
      { cite: `${SCHEDULE_8812}2`, work: "the smaller of 500 and 21,312" },
    ],
    "form-1040.line.19": [500, { cite: `${SCHEDULE_8812}2`, work: "Schedule 8812 line 14" }],
    "form-1040.line.20": [438, "taxcalc", "tenforty"],
    "form-1040.line.21": [938, { cite: `${FORM_1040}2::b01`, work: "500 + 438 = 938" }],
    "form-1040.line.22": [20_812, { cite: `${FORM_1040}2::b01`, work: "21,750 - 938 = 20,812" }],
    "form-1040.line.24": [
      20_812,
      { cite: `${FORM_1040}2::b01`, work: "20,812 + 0 of other taxes" },
    ],
    "form-1040.line.25b": [
      14_400,
      { cite: `${FORM_1040}2::b02`, work: "Form 1099-R, box 4: 14,400.00" },
    ],
    "form-1040.line.25d": [
      14_400,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25b alone" },
    ],
    "form-1040.line.26": [
      9600,
      { cite: `${FORM_1040}2::b02`, work: "4 x 2,400; the 248 of 2024 was refunded" },
    ],
    "form-1040.line.33": [
      24_000,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "14,400 + 9,600 = 24,000" },
    ],
    "form-1040.line.34": [3188, { cite: `${FORM_1040}2::b02`, work: "24,000 - 20,812 = 3,188" }],
    "form-1040.line.35a": [
      3188,
      { cite: `${FORM_1040}2::b02`, work: "all of line 34 is refunded" },
    ],
  },
};
