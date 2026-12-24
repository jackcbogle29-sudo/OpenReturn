import type { FamilyExpected } from "../family.js";

/*
 * Worked out on paper from the 2025 documents and the answers, the basis of 13,500 included,
 * without the engine. "taxcalc", "tenforty" and "policyengine" are outside calculators that agree.
 * { cite, work } is a hand calculation from the text it names.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const INSTRUCTIONS = "irs-1040-inst-2025::sec::";
const FORM_8606 = "irs-8606-face-2025::sec::face-part-i";
const SCHEDULE_A = "irs-1040sa-face-2025::sec::face-page-1::";
const SCHEDULE_2 = "irs-1040s2-face-2025::sec::face-part-ii";
const FORM_8959 = "irs-8959-face-2025::sec::face-part-";
const FORM_8960 = "irs-8960-face-2025::sec::face-part-";

export const expected: FamilyExpected = {
  /*
   * Schedule A: "you are married filing a separate return and your spouse itemizes" leaves no
   * standard deduction, so it files with less than $15,750. Form 8606: a contribution that is not
   * deducted, and a conversion with basis. Form 8959: Medicare wages over the $125,000 of a
   * separate return. Form 8960: interest, and an income over the same $125,000. Schedule 2 carries
   * both. No Schedule B (interest of $1,500 or less) and no Form 5329 (code 2: a conversion).
   */
  files: ["form-1040", "schedule-2", "schedule-a", "form-8606", "form-8959", "form-8960"],
  lines: {
    "form-1040.line.1a": [
      189_994,
      { cite: `${INSTRUCTIONS}line-1a::b01`, work: "box 1 of the Form W-2: 189,993.72" },
    ],
    "form-1040.line.1z": [
      189_994,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2b": [
      1358,
      {
        cite: `${INSTRUCTIONS}line-2b::b01`,
        work: "Sandwick Tern 1,264.07 + her half of the joint account 93.62 = 1,357.69",
      },
    ],
    "form-1040.line.4a": [
      25_000,
      {
        cite: `${INSTRUCTIONS}attach-form-s-1099-r-to::b01`,
        work: "Exception 2, a part of the IRA converted, with basis: box 1 of the Form 1099-R",
      },
    ],
    "form-1040.line.4b": [
      17_000,
      { cite: `${FORM_8606}-2::b02`, work: "Form 8606 line 15c, 0, + line 18, 17,000" },
    ],
    "form-1040.line.9": [
      208_352,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "189,994 + 1,358 + 17,000 = 208,352" },
    ],
    /* No deduction for the IRA: a separate return with a plan at work ends it at $10,000 of income. */
    "form-1040.line.11a": [
      208_352,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: "irs-pub-590a-2025::sec::deduction-phaseout::b04",
        work: "line 9; no IRA deduction: $10,000 or more of income, filing apart and living together",
      },
    ],
    "form-1040.line.11b": [
      208_352,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "line 11a" },
    ],
    "form-1040.line.12e": [
      8844,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: `${INSTRUCTIONS}exception-1-dependent-line-12a-if::b01`,
        work: "her standard deduction is zero, because Desmond itemizes: Schedule A line 17",
      },
    ],
    "form-1040.line.14": [8844, "tenforty", { cite: `${FORM_1040}2::b01`, work: "line 12e alone" }],
    "form-1040.line.15": [
      199_508,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "208,352 - 8,844 = 199,508" },
    ],
    "form-1040.line.16": [
      40_906,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: `${INSTRUCTIONS}2025-tax-computation-worksheet-line-16::b03`,
        work: "Tax Computation Worksheet, filing apart, 197,300 to 250,525: 199,508 x 32% - 22,937 = 40,905.56",
      },
    ],
    "form-1040.line.18": [
      40_906,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "line 16 alone" },
    ],
    "form-1040.line.22": [
      40_906,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "no credits" },
    ],
    "form-1040.line.23": [
      848,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "Schedule 2 line 21" },
    ],
    "form-1040.line.24": [
      41_754,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "40,906 + 848 = 41,754" },
    ],
    "form-1040.line.25a": [
      40_866,
      { cite: `${INSTRUCTIONS}line-25a-form-s-w-2::b01`, work: "box 2 of the Form W-2: 40,866.28" },
    ],
    "form-1040.line.25c": [
      121,
      { cite: `${INSTRUCTIONS}line-25c-other-forms::b01`, work: "Form 8959 line 24" },
    ],
    "form-1040.line.25d": [
      40_987,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "40,866 + 121 = 40,987" },
    ],
    "form-1040.line.33": [
      40_987,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25d alone" },
    ],
    "form-1040.line.37": [
      767,
      "tenforty",
      { cite: `${FORM_1040}2::b03`, work: "41,754 - 40,987 = 767; under $1,000, so no penalty" },
    ],

    "form-8606.0.line.1_nondeductible_traditional_contributions": [
      7000,
      {
        cite: "irs-8606-inst-2025::sec::line-1::b01",
        work: "for 2025, paid on March 3, 2026, none of it deductible",
      },
    ],
    "form-8606.0.line.2_total_traditional_basis": [
      13_500,
      {
        cite: "irs-8606-inst-2025::sec::line-2::b01",
        work: "line 14 of the 2024 Form 8606: 6,500 for 2023 + 7,000 for 2024",
      },
    ],
    "form-8606.0.line.3_total_contributions_and_basis": [
      20_500,
      { cite: `${FORM_8606}::b02`, work: "7,000 + 13,500" },
    ],
    "form-8606.0.line.4_contributions_made_in_2026": [
      7000,
      { cite: `${FORM_8606}::b02`, work: "all of line 1 was paid in 2026" },
    ],
    "form-8606.0.line.5_basis_less_2026_contributions": [
      13_500,
      { cite: `${FORM_8606}::b02`, work: "20,500 - 7,000" },
    ],
    "form-8606.0.line.6_traditional_ira_year_end_value": [
      17_187,
      { cite: "irs-8606-inst-2025::sec::line-6::b01", work: "17,187.46 on December 31, 2025" },
    ],
    "form-8606.0.line.8_net_roth_conversion_amount": [
      25_000,
      { cite: `${FORM_8606}::b03`, work: "converted in May 2025" },
    ],
    "form-8606.0.line.9_total_value_distributions_conversions": [
      42_187,
      { cite: `${FORM_8606}::b03`, work: "17,187 + 0 + 25,000" },
    ],
    "form-8606.0.line.11_nontaxable_conversion_portion": [
      8000,
      {
        cite: `${FORM_8606}::b03`,
        work: "line 10: 13,500 / 42,187 = 0.320, also with five places; 25,000 x 0.320 = 8,000",
      },
    ],
    "form-8606.0.line.13_total_nontaxable_distributions": [
      8000,
      { cite: `${FORM_8606}::b03`, work: "8,000 + 0" },
    ],
    "form-8606.0.line.14_total_traditional_basis_end": [
      12_500,
      { cite: `${FORM_8606}::b03`, work: "20,500 - 8,000: the basis that goes to 2026" },
    ],
    "form-8606.1.line.16_net_amount_converted": [
      25_000,
      { cite: `${FORM_8606}-2::b01`, work: "line 8" },
    ],
    "form-8606.1.line.17_basis_in_conversion": [
      8000,
      { cite: `${FORM_8606}-2::b02`, work: "line 11" },
    ],
    "form-8606.1.line.18_taxable_conversion_amount": [
      17_000,
      { cite: `${FORM_8606}-2::b02`, work: "25,000 - 8,000" },
    ],

    "schedule-a.0.line.1_medical_dental_expenses": [
      1612,
      { cite: `${SCHEDULE_A}b01`, work: "1,612.40" },
    ],
    "schedule-a.0.line.2_agi_from_1040": [
      208_352,
      { cite: `${SCHEDULE_A}b01`, work: "Form 1040 line 11b" },
    ],
    "schedule-a.0.line.3_agi_multiplied": [
      15_626,
      "tenforty",
      { cite: `${SCHEDULE_A}b01`, work: "208,352 x 7.5% = 15,626.40" },
    ],
    "schedule-a.0.line.4_net_medical_dental": [
      0,
      { cite: `${SCHEDULE_A}b01`, work: "15,626 is more than 1,612" },
    ],
    /*
     * The table for Florida, $200,000 to $225,000, one person: 1,179. An income with the 8,000 that
     * is not taxed is in the same row. Local rate, prorated by days as in the example for line 3:
     * 0.5 x 151/365 + 1.5 x 214/365 = 1.086 (Florida TIP 24A01-15 and 25A01-02).
     */
    "schedule-a.0.line.5a_state_local_income_or_sales_tax": [
      1392,
      {
        cite: "irs-1040sa-inst-2025::sec::line-3::b01",
        work: "1,179 x (1.086 / 6.0 = 0.181) = 213; 1,179 + 213 = 1,392",
      },
    ],
    "schedule-a.0.line.5b_real_estate_taxes": [
      6102,
      { cite: "irs-1040sa-inst-2025::sec::line-5b::b01", work: "6,102.44, from her own account" },
    ],
    "schedule-a.0.line.5d_total_state_local_taxes": [
      7494,
      "tenforty",
      { cite: `${SCHEDULE_A}b01`, work: "1,392 + 6,102" },
    ],
    "schedule-a.0.line.5e_salt_cap": [
      7494,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: "irs-1040sa-inst-2025::sec::line-5e::b01",
        work: "filing apart, income under 250,000: the smaller of 7,494 and 20,000",
      },
    ],
    "schedule-a.0.line.7_total_taxes": [
      7494,
      "tenforty",
      { cite: `${SCHEDULE_A}b02`, work: "7,494 + 0" },
    ],
    "schedule-a.0.line.11_gifts_cash_check": [
      1350,
      { cite: "irs-1040sa-inst-2025::sec::line-11::b01", work: "1,350, far below 60% of income" },
    ],
    "schedule-a.0.line.14_total_gifts": [
      1350,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_A}b03`, work: "line 11 alone" },
    ],
    "schedule-a.0.line.17_total_itemized_deductions": [
      8844,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_A}b03`, work: "0 + 7,494 + 0 + 1,350 = 8,844" },
    ],

    "schedule-2.0.line.11_additional_medicare_tax": [
      796,
      "taxcalc",
      "policyengine",
      { cite: `${SCHEDULE_2}::b01`, work: "Form 8959 line 18" },
    ],
    "schedule-2.0.line.12_net_investment_income_tax": [
      52,
      "taxcalc",
      "policyengine",
      { cite: `${SCHEDULE_2}::b01`, work: "Form 8960 line 17" },
    ],
    "schedule-2.1.line.21_total_other_taxes": [
      848,
      "taxcalc",
      "tenforty",
      { cite: `${SCHEDULE_2}-2::b02`, work: "796 + 52" },
    ],

    "form-8959.0.line.1_medicare_wages_tips": [
      213_494,
      { cite: `${FORM_8959}i::b01`, work: "box 5: 213,493.72" },
    ],
    "form-8959.0.line.4_total_medicare_wages": [
      213_494,
      { cite: `${FORM_8959}i::b01`, work: "line 1 alone" },
    ],
    "form-8959.0.line.5_filing_status_threshold_wages": [
      125_000,
      { cite: `${FORM_8959}i::b01`, work: "married filing separately" },
    ],
    "form-8959.0.line.6_excess_medicare_wages": [
      88_494,
      { cite: `${FORM_8959}i::b01`, work: "213,494 - 125,000" },
    ],
    "form-8959.0.line.7_additional_medicare_tax_wages": [
      796,
      { cite: `${FORM_8959}i::b01`, work: "88,494 x 0.9% = 796.45" },
    ],
    "form-8959.0.line.18_total_additional_medicare_tax": [
      796,
      "taxcalc",
      "policyengine",
      { cite: `${FORM_8959}iv::b01`, work: "line 7 alone" },
    ],
    "form-8959.0.line.19_medicare_tax_withheld": [
      3217,
      { cite: `${FORM_8959}v::b01`, work: "box 6: 3,217.10" },
    ],
    "form-8959.0.line.20_medicare_wages_from_line1": [
      213_494,
      { cite: `${FORM_8959}v::b01`, work: "line 1" },
    ],
    "form-8959.0.line.21_regular_medicare_tax_on_wages": [
      3096,
      { cite: `${FORM_8959}v::b01`, work: "213,494 x 1.45% = 3,095.66" },
    ],
    /* The employer takes the 0.9% from $200,000, as for a single person: 675 less than the tax. */
    "form-8959.0.line.22_additional_medicare_tax_withholding_wages": [
      121,
      { cite: `${FORM_8959}v::b01`, work: "3,217 - 3,096 = 121" },
    ],
    "form-8959.0.line.24_total_additional_medicare_tax_withholding": [
      121,
      { cite: `${FORM_8959}v::b01`, work: "line 22 alone" },
    ],

    "form-8960.0.line.1": [1358, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 2b" }],
    "form-8960.0.line.8": [1358, { cite: `${FORM_8960}i::b01`, work: "line 1 alone" }],
    "form-8960.0.line.12": [
      1358,
      { cite: `${FORM_8960}iii::b01`, work: "1,358 - 0: sales tax is not a tax on income" },
    ],
    "form-8960.0.line.13": [208_352, { cite: `${FORM_8960}iii::b01`, work: "Form 1040 line 11a" }],
    "form-8960.0.line.14": [
      125_000,
      {
        cite: "irs-8960-inst-2025::sec::application-to-individuals::b01",
        work: "married filing separately",
      },
    ],
    "form-8960.0.line.15": [
      83_352,
      { cite: `${FORM_8960}iii::b01`, work: "208,352 - 125,000 = 83,352" },
    ],
    "form-8960.0.line.16": [
      1358,
      { cite: `${FORM_8960}iii::b01`, work: "the smaller of 1,358 and 83,352" },
    ],
    "form-8960.0.line.17": [
      52,
      "taxcalc",
      "policyengine",
      { cite: `${FORM_8960}iii::b01`, work: "1,358 x 3.8% = 51.60" },
    ],
  },
};
