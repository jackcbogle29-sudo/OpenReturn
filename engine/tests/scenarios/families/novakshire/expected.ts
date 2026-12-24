import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the seven documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree. They were given the
 * two parts of the college credit, worked out by hand from Form 8863.
 * { cite, work } is a hand calculation from the text it names. A line that adds or subtracts other
 * lines takes them in whole dollars, as the form prints them.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const SCHEDULE_1 = "irs-1040s1-face-2025::sec::face-part-";
const SCHEDULE_3 = "irs-1040s3-face-2025::sec::face-part-";
const SCHEDULE_8812 = "irs-1040s8-face-2025::sec::face-part-";
const FORM_8863 = "irs-8863-face-2025::sec::face-part-";

export const expected: FamilyExpected = {
  /*
   * Schedule 1: the interest lost when the certificate was broken, line 18.
   * Schedule 3 and Form 8863: the American opportunity credit for Annika. A part of it is refundable
   * and goes to Form 1040 line 29.
   * Schedule 8812: the credit for other dependents, for Annika at 19 and Felix at 17. Nobody is under
   * 17, so there is no child tax credit.
   * No Schedule B: $1,381.79 of interest is under $1,500. No Schedule A: Florida has no income tax and
   * the standard deduction is more than what they could list. No Form 5329 and nothing on Schedule 1
   * for the savings plan: all that it paid went to college. No state return in Florida.
   */
  files: ["form-1040", "schedule-1", "schedule-3", "schedule-8812", "form-8863"],
  lines: {
    "form-1040.line.1a": [
      154_368,
      {
        cite: `${FORM_1040}1::b03`,
        work: "box 1 of both Forms W-2: 91,416.00 + 62,951.70 = 154,367.70. The 3% to the state pension is out of box 1 already",
      },
    ],
    "form-1040.line.1z": [
      154_368,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2b": [
      1382,
      {
        cite: "irs-1040-inst-2025::sec::line-2b::b01",
        work: "box 1 of Form 1099-INT: 1,381.79, all of it, before the penalty",
      },
    ],
    "form-1040.line.9": [
      155_750,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "154,368 + 1,382" },
    ],
    "schedule-1.1.line.18": [
      713,
      { cite: "irs-1040-inst-2025::sec::line-18::b01", work: "box 2 of Form 1099-INT: 712.59" },
    ],
    "schedule-1.1.line.26": [
      713,
      "taxcalc",
      "tenforty",
      { cite: `${SCHEDULE_1}ii::b02`, work: "line 18 alone" },
    ],
    "form-1040.line.10": [
      713,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "Schedule 1 line 26" },
    ],
    "form-1040.line.11a": [
      155_037,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}1::b04`, work: "155,750 - 713" },
    ],
    "form-1040.line.11b": [
      155_037,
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
      { cite: `${FORM_1040}2::b01`, work: "joint, both under 65" },
    ],
    "form-1040.line.14": [31_500, "tenforty", { cite: `${FORM_1040}2::b01`, work: "31,500 + 0" }],
    "form-1040.line.15": [
      123_537,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "155,037 - 31,500" },
    ],
    "form-1040.line.16": [
      17_006,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: "irs-1040-inst-2025::sec::2025-tax-computation-worksheet-line-16::b02",
        work: "123,537 x 22% - 10,172 = 17,006.14",
      },
    ],
    "form-1040.line.18": [
      17_006,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "17,006 + 0" },
    ],
    "form-8863.1.line.27_aoc_adjusted_qualified_expenses": [
      4000,
      {
        cite: `${FORM_8863}iii::b03`,
        work: "Annika: 14,734.50 and 486.25 of books, less the grant of 6,000, is 9,220.75, over 4,000. The savings plan paid the dormitory and meals, 9,600 of 11,350, and none of this",
      },
    ],
    "form-8863.1.line.28_subtract_2000_from_line27": [
      2000,
      { cite: `${FORM_8863}iii::b03`, work: "4,000 - 2,000" },
    ],
    "form-8863.1.line.29_multiply_line28_by_25_percent": [
      500,
      { cite: `${FORM_8863}iii::b03`, work: "2,000 x 25%" },
    ],
    "form-8863.1.line.30_aoc_tentative_credit_student": [
      2500,
      { cite: `${FORM_8863}iii::b03`, work: "2,000 + 500" },
    ],
    "form-8863.0.line.1_total_part3_line_30": [
      2500,
      {
        cite: `${FORM_8863}i::b01`,
        work: "Annika alone. Dashiell, 24 in March, is no dependent, so his tuition counts only on his own return",
      },
    ],
    "form-8863.0.line.2_filing_status_limit": [
      180_000,
      { cite: `${FORM_8863}i::b01`, work: "joint" },
    ],
    "form-8863.0.line.3_modified_agi": [
      155_037,
      { cite: `${FORM_8863}i::b01`, work: "Form 1040 line 11b" },
    ],
    "form-8863.0.line.4_limit_minus_agi": [
      24_963,
      {
        cite: `${FORM_8863}i::b01`,
        work: "180,000 - 155,037: more than 20,000, so the whole credit",
      },
    ],
    "form-8863.0.line.7_tentative_american_opportunity_credit": [
      2500,
      { cite: `${FORM_8863}i::b01`, work: "2,500 x 1.000" },
    ],
    "form-8863.0.line.8_refundable_american_opportunity_credit": [
      1000,
      { cite: `${FORM_8863}i::b02`, work: "2,500 x 40%" },
    ],
    "form-8863.0.line.9_nonrefundable_american_opportunity_credit": [
      1500,
      { cite: `${FORM_8863}ii::b01`, work: "2,500 - 1,000" },
    ],
    "form-8863.0.line.19_nonrefundable_education_credits": [
      1500,
      {
        cite: "irs-8863-inst-2025::sec::line-19::b01",
        work: "the smaller of 1,500 and the tax of 17,006",
      },
    ],
    "schedule-3.0.line.3": [1500, { cite: `${SCHEDULE_3}i::b01`, work: "Form 8863 line 19" }],
    "schedule-3.0.line.8": [
      1500,
      "tenforty",
      { cite: `${SCHEDULE_3}i::b02`, work: "line 3 alone" },
    ],
    "schedule-8812.0.line.1_form_1040_line_11a": [
      155_037,
      { cite: `${SCHEDULE_8812}i::b01`, work: "Form 1040 line 11a" },
    ],
    "schedule-8812.0.line.3_modified_agi": [
      155_037,
      { cite: `${SCHEDULE_8812}i::b01`, work: "155,037 + 0" },
    ],
    "schedule-8812.0.line.4_qualifying_children_under_17": [
      0,
      { cite: `${SCHEDULE_8812}i::b01`, work: "Felix turned 17 on October 2, 2025" },
    ],
    "schedule-8812.0.line.6_other_dependents": [
      2,
      { cite: `${SCHEDULE_8812}i::b01`, work: "Annika, a student of 19, and Felix, 17" },
    ],
    "schedule-8812.0.line.7_other_dependents_times_500": [
      1000,
      { cite: `${SCHEDULE_8812}i::b01`, work: "2 x 500" },
    ],
    "schedule-8812.0.line.8_total_credit_before_limit": [
      1000,
      { cite: `${SCHEDULE_8812}i::b01`, work: "0 + 1,000" },
    ],
    "schedule-8812.0.line.9_filing_status_threshold": [
      400_000,
      { cite: `${SCHEDULE_8812}i::b01`, work: "joint" },
    ],
    "schedule-8812.0.line.12_credit_after_phaseout": [
      1000,
      "taxcalc",
      "policyengine",
      { cite: `${SCHEDULE_8812}i::b02`, work: "1,000 - 0" },
    ],
    "schedule-8812.0.line.13_credit_limit_worksheet_a": [
      15_506,
      {
        cite: "irs-1040s8-inst-2025::sec::line-21::b02",
        work: "17,006 - Schedule 3 line 3, 1,500",
      },
    ],
    "schedule-8812.0.line.14_child_tax_credit_and_other_dependents": [
      1000,
      { cite: `${SCHEDULE_8812}i::b02`, work: "the smaller of 1,000 and 15,506" },
    ],
    "form-1040.line.19": [1000, { cite: `${FORM_1040}2::b01`, work: "Schedule 8812 line 14" }],
    "form-1040.line.20": [
      1500,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "Schedule 3 line 8" },
    ],
    "form-1040.line.21": [2500, "tenforty", { cite: `${FORM_1040}2::b01`, work: "1,000 + 1,500" }],
    "form-1040.line.22": [
      14_506,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "17,006 - 2,500" },
    ],
    "form-1040.line.24": [14_506, "tenforty", { cite: `${FORM_1040}2::b02`, work: "14,506 + 0" }],
    "form-1040.line.25a": [
      14_263,
      {
        cite: `${FORM_1040}2::b02`,
        work: "box 2 of both Forms W-2: 8,725.60 + 5,537.18 = 14,262.78",
      },
    ],
    "form-1040.line.25d": [
      14_263,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25a alone" },
    ],
    "form-1040.line.29": [1000, { cite: `${FORM_8863}i::b02`, work: "Form 8863 line 8" }],
    "form-1040.line.32": [1000, "tenforty", { cite: `${FORM_1040}2::b02`, work: "line 29 alone" }],
    "form-1040.line.33": [
      15_263,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "14,263 + 1,000" },
    ],
    "form-1040.line.34": [757, "tenforty", { cite: `${FORM_1040}2::b02`, work: "15,263 - 14,506" }],
    "form-1040.line.35a": [757, { cite: `${FORM_1040}2::b02`, work: "all of line 34" }],
  },
};
