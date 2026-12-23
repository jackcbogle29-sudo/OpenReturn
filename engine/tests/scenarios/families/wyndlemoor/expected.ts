import type { FamilyExpected } from "../family.js";

/*
 * Worked out on paper from the 2025 documents, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree.
 * { cite, work } is a hand calculation from the text it names.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const INSTRUCTIONS = "irs-1040-inst-2025::sec::";
const SCHEDULE_1 = "irs-1040s1-face-2025::sec::face-part-i::";
const SCHEDULE_B = "irs-1040sb-face-2025::sec::face-part-";
const SCHEDULE_E = "irs-1040se-face-2025::sec::face-part-";
const SCHEDULE_8812 = "irs-1040s8-face-2025::sec::face-part-i::";

export const expected: FamilyExpected = {
  /*
   * Form 1040: income over the filing threshold. Schedule B: over $1,500 of interest. Schedule E,
   * page 2: box 5 of the estate's K-1. Schedule 1: it carries line 41 of Schedule E. Schedule 8812:
   * one child under 17. No Schedule D: the one 2025 K-1 has no gain. No Form 8606: an inherited IRA
   * with no basis, and "you converted" or "contributed" fits nothing here. No Form 5329: code 4.
   * No Form 8960: the income is under the $250,000 of a surviving spouse.
   */
  files: ["form-1040", "schedule-1", "schedule-b", "schedule-e", "schedule-8812"],
  lines: {
    "form-1040.line.1a": [
      70_402,
      { cite: `${INSTRUCTIONS}line-1a::b01`, work: "box 1 of the Form W-2: 70,401.50" },
    ],
    "form-1040.line.1z": [
      70_402,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2b": [
      4747,
      {
        cite: "irs-1041k1-inst-2025::sec::box-1-interest-income::b01",
        work: "credit union 4,628.93 + box 1 of the estate's K-1 118 = 4,746.93",
      },
    ],
    "form-1040.line.3a": [
      1083,
      { cite: `${INSTRUCTIONS}line-3a::b01`, work: "box 1b of the Form 1099-DIV: 1,083.46" },
    ],
    "form-1040.line.3b": [
      1083,
      { cite: `${INSTRUCTIONS}line-3b::b01`, work: "box 1a of the Form 1099-DIV: 1,083.46" },
    ],
    "form-1040.line.4b": [
      11_841,
      {
        cite: `${INSTRUCTIONS}lines-4a-and-4b::b02`,
        work: "the inherited IRA, 11,840.55, all of it taxable: nothing on line 4a",
      },
    ],
    "form-1040.line.5a": [
      38_913,
      {
        cite: `${INSTRUCTIONS}age-or-combined-ages-at::b01`,
        work: "Lorelle's plan, 38,912.60, moved whole into his own IRA (codes 4 and G)",
      },
    ],
    "form-1040.line.5b": [
      0,
      {
        cite: `${INSTRUCTIONS}age-or-combined-ages-at::b02`,
        work: "38,912.60 - 38,912.60 rolled over = 0",
      },
    ],
    /* Lines 6a and 6b stay blank: the $19,404 of the Form SSA-1099 is Tamsin's. */
    "form-1040.line.8": [
      4270,
      "tenforty",
      { cite: `${SCHEDULE_1}b02`, work: "Schedule 1 line 10" },
    ],
    /* 70,402 + 4,747 + 1,083 + 11,841 + 0 + 4,270 */
    "form-1040.line.9": [
      92_343,
      "taxcalc",
      "tenforty",
      {
        cite: `${FORM_1040}1::b04`,
        work: "70,402 + 4,747 + 1,083 + 11,841 + 0 + 4,270 = 92,343",
      },
    ],
    "form-1040.line.11a": [
      92_343,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}1::b04`, work: "line 9, no adjustments" },
    ],
    "form-1040.line.11b": [
      92_343,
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
      {
        cite: `${INSTRUCTIONS}qualifying-surviving::b01`,
        work: "surviving spouse for a death in 2024, with Tamsin at home all year: 31,500, as a joint return",
      },
    ],
    "form-1040.line.14": [
      31_500,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "line 12e alone" },
    ],
    "form-1040.line.15": [
      60_843,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "92,343 - 31,500 = 60,843" },
    ],
    "form-1040.line.16": [
      6696,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: `${INSTRUCTIONS}assemble-your::b49`,
        work: "Qualified Dividends worksheet: 1,083 at 0% (under 96,700); 60,843 - 1,083 = 59,760, Tax Table 59,750 to 59,800, joint column (surviving spouse too): 6,696",
      },
    ],
    "form-1040.line.18": [
      6696,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "line 16 alone" },
    ],
    "form-1040.line.19": [
      2200,
      "taxcalc",
      { cite: `${SCHEDULE_8812}b02`, work: "Schedule 8812 line 14" },
    ],
    "form-1040.line.21": [
      2200,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "line 19 alone" },
    ],
    "form-1040.line.22": [
      4496,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "6,696 - 2,200 = 4,496" },
    ],
    "form-1040.line.24": [
      4496,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 22, no other taxes" },
    ],
    "form-1040.line.25a": [
      2371,
      { cite: `${INSTRUCTIONS}line-25a-form-s-w-2::b01`, work: "box 2 of the Form W-2: 2,371.20" },
    ],
    "form-1040.line.25b": [
      2368,
      { cite: `${INSTRUCTIONS}line-25b-form-s-1099::b01`, work: "box 4, inherited IRA: 2,368.11" },
    ],
    "form-1040.line.25d": [
      4739,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "2,371 + 2,368 = 4,739" },
    ],
    "form-1040.line.33": [4739, "tenforty", { cite: `${FORM_1040}2::b02`, work: "line 25d alone" }],
    "form-1040.line.34": [
      243,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "4,739 - 4,496 = 243" },
    ],
    "form-1040.line.35a": [243, { cite: `${FORM_1040}2::b02`, work: "all of line 34 is refunded" }],
    "schedule-1.0.line.5": [4270, { cite: `${SCHEDULE_E}v::b01`, work: "Schedule E line 41" }],
    "schedule-1.0.line.10": [4270, "tenforty", { cite: `${SCHEDULE_1}b02`, work: "line 5 alone" }],
    "schedule-b.0.line.2_total_interest": [
      4747,
      { cite: `${SCHEDULE_B}i::b01`, work: "4,628.93 + 118 = 4,746.93" },
    ],
    "schedule-b.0.line.4_taxable_interest": [
      4747,
      { cite: `${SCHEDULE_B}i::b01`, work: "4,747 - 0" },
    ],
    "schedule-b.0.line.6_total_ordinary_dividends": [
      1083,
      { cite: `${SCHEDULE_B}ii::b01`, work: "one payer: 1,083.46" },
    ],
    /* Box 5: other income of the estate, here pay that Lorelle had earned before she died. */
    "schedule-e.1.line.33_row_a_col_f_other_income": [
      4270,
      {
        cite: "irs-1041k1-inst-2025::sec::box-5-other-portfolio-and-nonbusiness-income::b01",
        work: "box 5: income in respect of a decedent, not subject to the passive rules",
      },
    ],
    "schedule-e.1.line.34a_totals_col_f": [
      4270,
      { cite: `${SCHEDULE_E}iii::b01`, work: "one K-1" },
    ],
    "schedule-e.1.line.35_add_income_columns": [
      4270,
      { cite: `${SCHEDULE_E}iii::b01`, work: "column (d) 0 + column (f) 4,270" },
    ],
    "schedule-e.1.line.37_total_estate_trust_income": [
      4270,
      { cite: `${SCHEDULE_E}iii::b01`, work: "4,270 - 0" },
    ],
    "schedule-e.1.line.41_total_income_or_loss": [
      4270,
      { cite: `${SCHEDULE_E}v::b01`, work: "line 37 alone" },
    ],
    "schedule-8812.0.line.1_form_1040_line_11a": [
      92_343,
      { cite: `${SCHEDULE_8812}b01`, work: "Form 1040 line 11a" },
    ],
    "schedule-8812.0.line.3_modified_agi": [
      92_343,
      { cite: `${SCHEDULE_8812}b01`, work: "92,343 + 0" },
    ],
    "schedule-8812.0.line.4_qualifying_children_under_17": [
      1,
      { cite: `${SCHEDULE_8812}b01`, work: "Tamsin, 12" },
    ],
    "schedule-8812.0.line.5_qualifying_children_times_2200": [
      2200,
      { cite: `${SCHEDULE_8812}b01`, work: "1 x 2,200" },
    ],
    "schedule-8812.0.line.8_total_credit_before_limit": [
      2200,
      { cite: `${SCHEDULE_8812}b01`, work: "2,200 + 0" },
    ],
    "schedule-8812.0.line.9_filing_status_threshold": [
      200_000,
      {
        cite: `${SCHEDULE_8812}b01`,
        work: '"All other filing statuses": a surviving spouse has not the 400,000 of a joint return',
      },
    ],
    "schedule-8812.0.line.12_credit_after_phaseout": [
      2200,
      "taxcalc",
      "policyengine",
      { cite: `${SCHEDULE_8812}b02`, work: "92,343 is under 200,000: 2,200 - 0" },
    ],
    "schedule-8812.0.line.13_credit_limit_worksheet_a": [
      6696,
      { cite: `${SCHEDULE_8812}b02`, work: "Form 1040 line 18, less no other credit" },
    ],
    "schedule-8812.0.line.14_child_tax_credit_and_other_dependents": [
      2200,
      "taxcalc",
      { cite: `${SCHEDULE_8812}b02`, work: "the smaller of 2,200 and 6,696" },
    ],
  },
};
