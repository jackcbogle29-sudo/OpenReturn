import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the nine documents, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree.
 * { cite, work } is a hand calculation from the text it names. A line that adds
 * or subtracts other lines takes them in whole dollars, as the form prints them.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const SCHEDULE_1A = "irs-1040s1a-face-2025::sec::face-part-";
const SCHEDULE_D = "irs-1040sd-face-2025::sec::face-part-";

export const expected: FamilyExpected = {
  /*
   * Schedule 1-A for the deduction of $6,000 each from age 65. Schedule B: over $1,500
   * of interest, and of dividends. Schedule D and Form 8949: no basis was reported for
   * the shares of 1998.
   * No Form 8606: the IRA holds no after-tax money. No Form 5329: the required
   * withdrawal was taken. No Schedule 1 to 3: no income, tax or credit belongs there,
   * and the income is far over the limits of Schedule R.
   */
  files: ["form-1040", "schedule-1-a", "schedule-b", "schedule-d", "form-8949"],
  lines: {
    /* Mossgate, Alderstone, Harrowick, Stonequay and Vellacott, the last two with Treasury interest. */
    "form-1040.line.2b": [
      3213,
      {
        cite: "irs-1040-inst-2025::sec::line-2b::b01",
        work: "402.17 + 968.54 + 19.02 + (102.36 + 825.00) + (71.09 + 825.00) = 3,213.18",
      },
    ],
    "form-1040.line.3a": [
      9288,
      {
        cite: "irs-1040-inst-2025::sec::line-3a::b01",
        work: "box 1b: 3,655.14 + 4,325.15 + 1,307.54 = 9,287.83",
      },
    ],
    "form-1040.line.3b": [
      11_661,
      {
        cite: "irs-1040-inst-2025::sec::line-3b::b01",
        work: "box 1a: 4,018.77 + 5,738.65 + 1,903.26 = 11,660.68",
      },
    ],
    "schedule-b.0.line.2_total_interest": [
      3213,
      {
        cite: "irs-1040sb-face-2025::sec::face-part-i::b01",
        work: "402 + 969 + 19 + 927 + 896 = 3,213",
      },
    ],
    "schedule-b.0.line.4_taxable_interest": [
      3213,
      { cite: "irs-1040sb-face-2025::sec::face-part-i::b01", work: "3,213 - 0 = 3,213" },
    ],
    "schedule-b.0.line.6_total_ordinary_dividends": [
      11_661,
      {
        cite: "irs-1040sb-face-2025::sec::face-part-ii::b01",
        work: "4,019 + 5,739 + 1,903 = 11,661",
      },
    ],
    /* Fully taxable, so lines 4a and 5a stay blank: "don't make an entry on line 4a". */
    "form-1040.line.4b": [
      20_097,
      {
        cite: "irs-1040-inst-2025::sec::lines-4a-and-4b::b02",
        work: "20,097.13; the filer has no basis",
      },
    ],
    "form-1040.line.5b": [
      50_191,
      {
        cite: "irs-1040-inst-2025::sec::attach-form-s-1099-r-to-2::b01",
        work: "50,190.60; box 2a is all of box 1",
      },
    ],
    "form-1040.line.6a": [
      56_456,
      {
        cite: "irs-1040-inst-2025::sec::social-security-benefits-worksheet-lines-6a-and-6b::b01",
        work: "box 5: 35,349.60 + 21,106.80 = 56,456.40",
      },
    ],
    "form-1040.line.6b": [
      47_988,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: "irs-1040-inst-2025::sec::social-security-benefits-worksheet-lines-6a-and-6b::b04",
        work: "97,602 + half of 56,456 = 125,830: (125,830 - 44,000) x 0.85 + 6,000 = 75,556 is over 85% of the benefits, 47,987.94",
      },
    ],

    /* Box E: 160 shares of 1998, with their cost on the statement. */
    "schedule-d.0.line.9_proceeds": [12_694, { cite: `${SCHEDULE_D}ii::b01`, work: "12,694.11" }],
    "schedule-d.0.line.9_cost": [2730, { cite: `${SCHEDULE_D}ii::b01`, work: "2,730.00" }],
    "schedule-d.0.line.9_gain_loss": [
      9964,
      { cite: `${SCHEDULE_D}ii::b01`, work: "12,694 - 2,730 = 9,964" },
    ],
    /* The bond fund, box D, may go on line 8a or 8b. */
    "schedule-d.0.line.13_capital_gain_distributions": [
      2871,
      { cite: `${SCHEDULE_D}ii::b02`, work: "box 2a: 1,126.48 + 1,744.10 = 2,870.58" },
    ],
    "schedule-d.0.line.15_net_long_term_gain_loss": [
      12_440,
      "tenforty",
      {
        cite: `${SCHEDULE_D}ii::b02`,
        work: "9,813 - 10,208 = -395; -395 + 9,964 + 2,871 = 12,440",
      },
    ],
    "schedule-d.1.line.16_combined_gain_loss": [
      12_440,
      "tenforty",
      { cite: `${SCHEDULE_D}iii::b01`, work: "line 15 alone" },
    ],
    "form-1040.line.7a": [12_440, "taxcalc", "tenforty"],
    /* 3,213 + 11,661 + 20,097 + 50,191 + 47,988 + 12,440 */
    "form-1040.line.9": [145_590, "taxcalc", "tenforty"],
    "form-1040.line.11a": [145_590, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.11b": [145_590, "taxcalc", "tenforty", "policyengine"],

    /* 31,500 + 2 x 1,600: both born before January 2, 1961. */
    "form-1040.line.12e": [34_700, "taxcalc", "tenforty", "policyengine"],
    "schedule-1-a.0.line.1_agi_form_1040": [
      145_590,
      { cite: `${SCHEDULE_1A}i::b01`, work: "Form 1040 line 11b" },
    ],
    "schedule-1-a.0.line.3_modified_agi": [
      145_590,
      { cite: `${SCHEDULE_1A}i::b01`, work: "line 1 alone" },
    ],
    "schedule-1-a.1.line.31_magi_from_line_3": [
      145_590,
      { cite: `${SCHEDULE_1A}v::b01`, work: "line 3" },
    ],
    "schedule-1-a.1.line.32_senior_threshold": [
      150_000,
      { cite: `${SCHEDULE_1A}v::b01`, work: "married filing jointly" },
    ],
    "schedule-1-a.1.line.35_senior_amount_per_person": [
      6000,
      "tenforty",
      { cite: `${SCHEDULE_1A}v::b01`, work: "145,590 is not over 150,000: enter 6,000" },
    ],
    "schedule-1-a.1.line.36a_senior_deduction_you": [
      6000,
      { cite: `${SCHEDULE_1A}v::b01`, work: "Warren was born on February 19, 1951" },
    ],
    "schedule-1-a.1.line.36b_senior_deduction_spouse": [
      6000,
      { cite: `${SCHEDULE_1A}v::b01`, work: "Lorna was born on October 3, 1953" },
    ],
    "schedule-1-a.1.line.37_enhanced_senior_deduction": [
      12_000, // 6,000 + 6,000
      "taxcalc",
      "tenforty",
      "policyengine",
    ],
    "schedule-1-a.1.line.38_total_additional_deductions": [
      12_000,
      "tenforty",
      { cite: `${SCHEDULE_1A}vi::b01`, work: "line 37 alone" },
    ],
    "form-1040.line.13b": [12_000, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.14": [
      46_700,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "34,700 + 12,000 = 46,700" },
    ],
    "form-1040.line.15": [
      98_890,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "145,590 - 46,700 = 98,890" },
    ],
    /*
     * Qualified Dividends and Capital Gain Tax Worksheet: of 9,288 + 12,440 = 21,728,
     * 96,700 - 77,162 = 19,538 at 0% and 2,190 at 15%; 77,162 by the Tax Table. Line 23
     * is 9,112.50, and 50 cents round up.
     */
    "form-1040.line.16": [
      9113,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: "irs-1040-inst-2025::sec::assemble-your::b63",
        work: "Tax Table, 77,150 to 77,200, joint: 8,784; + 2,190 x 0.15 = 328.50: 9,112.50",
      },
    ],
    "form-1040.line.18": [9113, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.22": [9113, "taxcalc", "tenforty"],
    "form-1040.line.24": [
      9113,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "9,113 + 0 = 9,113" },
    ],

    "form-1040.line.25b": [
      11_843,
      {
        cite: "irs-1040-inst-2025::sec::line-25b-form-s-1099::b01",
        work: "1099-R box 4: 5,293.92 + 3,014.57; SSA-1099 box 6: 3,534.96; together 11,843.45",
      },
    ],
    "form-1040.line.25d": [
      11_843,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25b alone" },
    ],
    "form-1040.line.33": [
      11_843,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25d alone" },
    ],
    "form-1040.line.34": [
      2730,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "11,843 - 9,113 = 2,730" },
    ],
    "form-1040.line.35a": [
      2730,
      { cite: `${FORM_1040}2::b02`, work: "all of line 34 is refunded" },
    ],
  },
};
