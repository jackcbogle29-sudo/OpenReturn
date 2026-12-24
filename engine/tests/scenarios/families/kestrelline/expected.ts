import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree.
 * { cite, work } is a hand calculation from the text it names. A line that adds
 * or subtracts other lines takes them in whole dollars, as the form prints them.
 * No outside calculator was told of the health savings account or of the course:
 * the deduction and the credit were worked by hand and given to them.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const INSTRUCTIONS = "irs-1040-inst-2025::sec::";
const SCHEDULE_1 = "irs-1040s1-face-2025::sec::face-part-ii::b0";
const SCHEDULE_3 = "irs-1040s3-face-2025::sec::face-part-i::b0";
const FORM_8863 = "irs-8863-face-2025::sec::face-part-";
const FORM_8889 = "irs-8889-face-2025::sec::face-part-i::b0";

export const expected: FamilyExpected = {
  /*
   * Schedule 1: the health savings account (line 13) and student loan interest (line 21). Schedule
   * 3: the education credit. Form 8863: that credit. Form 8889: "You ... made contributions to your
   * HSA" (irs-8889-inst-2025::sec::who-must-file::b01), one form, since she has no account.
   * No Schedule B: $298 of interest. No Schedule 2 and no Form 8959: Medicare wages of 154,502,
   * under $250,000. No Form 8880: she puts money in a 401(k), but the income is over $79,000. No
   * Form 8958: Washington has community property, but they file one return together. No state
   * return: Washington does not tax wages.
   */
  files: ["form-1040", "schedule-1", "schedule-3", "form-8863", "form-8889"],
  lines: {
    "form-1040.line.1a": [
      151_018,
      { cite: `${INSTRUCTIONS}line-1a::b01`, work: "86,950.00 + 64,068.00 = 151,018.00" },
    ],
    "form-1040.line.1z": [
      151_018,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2b": [
      298,
      { cite: `${INSTRUCTIONS}line-2b::b01`, work: "241.07 + 57.19 = 298.26" },
    ],
    "form-1040.line.9": [
      151_316,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "151,018 + 298" },
    ],
    /*
     * Form 8889, for his account. He had the high-deductible plan, on his own, on the first day of
     * nine months. Since October 1 her plan covers him, and it is no such plan: one is eligible
     * only while the "spouse's coverage doesn't cover you"
     * (irs-pub-969-2025::sec::qualifying-for-an-hsa-contribution::b01). Not eligible on December 1
     * either, so the last-month rule does not give him the whole year.
     */
    "form-8889.0.line.2_hsa_contributions": [
      3225,
      {
        cite: "irs-8889-inst-2025::sec::line-2::b01",
        work: "9 x 250 = 2,250 in 2025, and 975 in January 2026 for 2025, all from his own bank",
      },
    ],
    "form-8889.0.line.3_annual_hsa_contribution_limit": [
      3225,
      {
        cite: "irs-8889-inst-2025::sec::line-3::b02",
        work: "rule 5, the Limitation Chart: 4,300 for each of 9 months and 0 for 3 = 38,700, / 12",
      },
    ],
    "form-8889.0.line.5_subtract_line4_from_line3": [
      3225,
      { cite: `${FORM_8889}2`, work: "3,225 - 0" },
    ],
    "form-8889.0.line.6_adjusted_limit_separate_hsa": [
      3225,
      {
        cite: `${FORM_8889}2`,
        work: "line 5: no family coverage under a high-deductible plan, and no account of hers",
      },
    ],
    "form-8889.0.line.8_add_lines_6_and_7": [3225, { cite: `${FORM_8889}2`, work: "3,225 + 0" }],
    "form-8889.0.line.12_subtract_line11_from_line8": [
      3225,
      { cite: `${FORM_8889}2`, work: "3,225 - 0: no code W on his Form W-2" },
    ],
    "form-8889.0.line.13_hsa_deduction": [
      3225,
      {
        cite: "irs-8889-inst-2025::sec::line-13::b01",
        work: "the smaller of 3,225 (line 2) and 3,225 (line 12): all that he may",
      },
    ],
    "schedule-1.1.line.13": [3225, { cite: `${SCHEDULE_1}1`, work: "Form 8889 line 13" }],
    /*
     * Two forms, one limit: "Don't enter more than $2,500". The income for this deduction is
     * 151,316 - 3,225 = 148,091, not more than 170,000, so nothing is taken off.
     */
    "schedule-1.1.line.21": [
      2500,
      "tenforty",
      {
        cite: `${INSTRUCTIONS}line-24e::b01`,
        work: "1,688.30 + 1,203.77 = 2,892.07, and 2,500 at most",
      },
    ],
    "schedule-1.1.line.26": [
      5725,
      "taxcalc",
      "tenforty",
      { cite: `${SCHEDULE_1}2`, work: "3,225 + 2,500" },
    ],
    "form-1040.line.10": [
      5725,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "Schedule 1 line 26" },
    ],
    "form-1040.line.11a": [
      145_591,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}1::b04`, work: "151,316 - 5,725" },
    ],
    "form-1040.line.11b": [
      145_591,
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
      114_091,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "145,591 - 31,500" },
    ],
    "form-1040.line.16": [
      14_928,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: `${INSTRUCTIONS}2025-tax-computation-worksheet-line-16::b02`,
        work: "Section B, 100,000 to 206,700: 114,091 x 22% - 10,172 = 14,928.02",
      },
    ],
    "form-1040.line.18": [
      14_928,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "line 16 alone" },
    ],
    /*
     * Form 8863, the lifetime learning credit alone. She has had a degree since 2016 (line 25) and
     * takes one evening course a term (line 24), so "Stop! Go to line 31 for this student".
     */
    "form-8863.1.line.31_llc_adjusted_qualified_expenses": [
      6440,
      {
        cite: `${FORM_8863}iii::b03`,
        work: "Form 1098-T: box 1, 6,940.00, less the grant of box 5, 500.00",
      },
    ],
    "form-8863.0.line.10_total_part3_line_31": [
      6440,
      { cite: `${FORM_8863}ii::b01`, work: "one student" },
    ],
    "form-8863.0.line.11_smaller_of_line_10_or_10000": [
      6440,
      { cite: `${FORM_8863}ii::b01`, work: "the smaller of 6,440 and 10,000" },
    ],
    "form-8863.0.line.12_tentative_lifetime_learning_credit": [
      1288,
      { cite: `${FORM_8863}ii::b01`, work: "6,440 x 20%" },
    ],
    "form-8863.0.line.13_filing_status_limit": [
      180_000,
      { cite: `${FORM_8863}ii::b01`, work: "married filing jointly: 180,000" },
    ],
    "form-8863.0.line.14_modified_agi": [
      145_591,
      { cite: `${FORM_8863}ii::b01`, work: "Form 1040 line 11b" },
    ],
    "form-8863.0.line.15_limit_minus_agi": [
      34_409,
      { cite: `${FORM_8863}ii::b01`, work: "180,000 - 145,591" },
    ],
    "form-8863.0.line.16_phaseout_range": [
      20_000,
      { cite: `${FORM_8863}ii::b01`, work: "married filing jointly: 20,000" },
    ],
    "form-8863.0.line.18_lifetime_learning_credit_after_phaseout": [
      1288,
      { cite: `${FORM_8863}ii::b02`, work: "34,409 is over 20,000: 1,288 x 1.000" },
    ],
    "form-8863.0.line.19_nonrefundable_education_credits": [
      1288,
      { cite: `${FORM_8863}ii::b02`, work: "1,288, under the tax of 14,928" },
    ],
    "schedule-3.0.line.3": [1288, { cite: `${SCHEDULE_3}1`, work: "Form 8863 line 19" }],
    "schedule-3.0.line.8": [1288, "tenforty", { cite: `${SCHEDULE_3}2`, work: "line 3 alone" }],
    "form-1040.line.20": [
      1288,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "Schedule 3 line 8" },
    ],
    "form-1040.line.21": [1288, "tenforty", { cite: `${FORM_1040}2::b01`, work: "0 + 1,288" }],
    "form-1040.line.22": [
      13_640,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "14,928 - 1,288" },
    ],
    "form-1040.line.24": [
      13_640,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "13,640, and no other tax" },
    ],
    "form-1040.line.25a": [
      16_478,
      {
        cite: `${INSTRUCTIONS}line-25a-form-s-w-2::b01`,
        work: "10,742.96 + 5,734.96 = 16,477.92",
      },
    ],
    "form-1040.line.25d": [
      16_478,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25a alone" },
    ],
    "form-1040.line.33": [
      16_478,
      "tenforty",
      {
        cite: `${FORM_1040}2::b02`,
        work: "line 25d alone: no refundable education credit without line 30 of Form 8863",
      },
    ],
    "form-1040.line.34": [
      2838,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "16,478 - 13,640" },
    ],
    "form-1040.line.35a": [
      2838,
      { cite: `${FORM_1040}2::b02`, work: "all of line 34 is refunded" },
    ],
  },
};
