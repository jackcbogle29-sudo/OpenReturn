import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the four documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree.
 * { cite, work } is a hand calculation from the text it names.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const INSTRUCTIONS = "irs-1040-inst-2025::sec::";
const SCHEDULE_1A = "irs-1040s1a-face-2025::sec::face-part-";

export const expected: FamilyExpected = {
  /*
   * Form 1040: income over the filing threshold, and a refund. Schedule B: "if the total is over
   * $1,500" (line 2b), and hers is $1,660. Schedule 1-A: born before January 2, 1961, and income
   * under $75,000. No Schedule A: medical 660 (5,010 less 7.5% of 57,996), property tax 5,204, gifts
   * 6,740 and a sales tax of about 1,014 make 13,618, under the standard deduction of 17,750. No
   * Schedules 1 to 3: a pension, benefits and interest go on Form 1040 itself. No state return in Texas.
   */
  files: ["form-1040", "schedule-b", "schedule-1-a"],
  lines: {
    "form-1040.line.2b": [
      1660,
      {
        cite: `${INSTRUCTIONS}line-2b::b01`,
        work: "498.06 + 1,162.14 = 1,660.20, two Forms 1099-INT",
      },
    ],
    "schedule-b.0.line.1_amount_1": [
      498,
      { cite: "irs-1040sb-face-2025::sec::face-part-i::b01", work: "Chalk Hollow: 498.06" },
    ],
    "schedule-b.0.line.1_amount_2": [
      1162,
      { cite: "irs-1040sb-face-2025::sec::face-part-i::b01", work: "Kestrel Row: 1,162.14" },
    ],
    "schedule-b.0.line.2_total_interest": [
      1660,
      { cite: "irs-1040sb-face-2025::sec::face-part-i::b01", work: "498 + 1,162" },
    ],
    "schedule-b.0.line.4_taxable_interest": [
      1660,
      { cite: "irs-1040sb-face-2025::sec::face-part-i::b01", work: "line 2; no savings bonds" },
    ],
    "form-1040.line.5a": [
      44_268,
      { cite: `${INSTRUCTIONS}lines-5a-and-5b::b01`, work: "44,268.00, Form 1099-R box 1" },
    ],
    "form-1040.line.5b": [
      43_644,
      {
        cite: `${INSTRUCTIONS}partially-taxable-pensions-and::b01`,
        work: "43,644.00, box 2a, worked out by the payer: 44,268.00 less 624.00 of her own taxed money",
      },
    ],
    "form-1040.line.6a": [
      14_932,
      { cite: `${INSTRUCTIONS}lines-6a-and-6b::b01`, work: "14,931.60, Form SSA-1099 box 5" },
    ],
    "form-1040.line.6b": [
      12_692,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: `${INSTRUCTIONS}social-security-benefits-worksheet-lines-6a-and-6b::b03`,
        work: "7,466 + 43,644 + 1,660 = 52,770; less 25,000 and 9,000 = 18,770; x 85% = 15,955, + 4,500 = 20,455; the cap of 85% of 14,932 is less: 12,692",
      },
    ],
    "form-1040.line.9": [57_996, "taxcalc", "tenforty"], // 1,660 + 43,644 + 12,692
    "form-1040.line.11a": [57_996, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.11b": [57_996, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.12e": [17_750, "taxcalc", "tenforty", "policyengine"], // 15,750 + 2,000 at 65
    "schedule-1-a.0.line.1_agi_form_1040": [
      57_996,
      { cite: `${SCHEDULE_1A}i::b01`, work: "Form 1040, line 11b" },
    ],
    "schedule-1-a.0.line.3_modified_agi": [
      57_996,
      { cite: `${SCHEDULE_1A}i::b01`, work: "line 1; nothing from abroad" },
    ],
    "schedule-1-a.1.line.32_senior_threshold": [
      75_000,
      { cite: `${SCHEDULE_1A}v::b01`, work: "75,000, single" },
    ],
    "schedule-1-a.1.line.35_senior_amount_per_person": [
      6000,
      "tenforty",
      { cite: `${SCHEDULE_1A}v::b01`, work: "57,996 is under 75,000, so all of the 6,000" },
    ],
    "schedule-1-a.1.line.37_enhanced_senior_deduction": [
      6000,
      "taxcalc",
      "tenforty",
      "policyengine",
    ],
    "schedule-1-a.1.line.38_total_additional_deductions": [
      6000,
      "tenforty",
      { cite: `${SCHEDULE_1A}vi::b01`, work: "line 37 alone" },
    ],
    "form-1040.line.13b": [6000, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.14": [
      23_750,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "17,750 + 6,000" },
    ],
    "form-1040.line.15": [34_246, "taxcalc", "tenforty", "policyengine"], // 57,996 - 23,750
    "form-1040.line.16": [
      3869,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: `${INSTRUCTIONS}assemble-your::b30`,
        work: "Tax Table, 34,200 to 34,250, single: 3,869",
      },
    ],
    "form-1040.line.18": [3869, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.22": [3869, "taxcalc", "tenforty"],
    "form-1040.line.24": [3869, "taxcalc", "tenforty"],
    "form-1040.line.25b": [
      3983,
      {
        cite: `${INSTRUCTIONS}line-25b-form-s-1099::b01`,
        work: "3,198.84 from the pension and 783.90 from box 6 of Form SSA-1099 = 3,982.74",
      },
    ],
    "form-1040.line.25d": [
      3983,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25b alone" },
    ],
    "form-1040.line.33": [
      3983,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25d; no estimated payments" },
    ],
    "form-1040.line.34": [114, "tenforty", { cite: `${FORM_1040}2::b02`, work: "3,983 - 3,869" }],
    "form-1040.line.35a": [114, { cite: `${FORM_1040}2::b02`, work: "all of line 34" }],
  },
};
