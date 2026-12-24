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
const REFUND_WORKSHEET = "irs-1040-inst-2025::sec::line-7::b05";
const DIGITAL_ASSETS = "irs-1040-inst-2025::sec::line-8v::b01";
const SCHEDULE_1 = "irs-1040s1-face-2025::sec::face-part-i::b0";
const SCHEDULE_D = "irs-1040sd-face-2025::sec::face-part-";
const FORM_8949 = "irs-8949-face-2025::sec::face-part-";
const FORM_540 = "ca-540-face-2025::sec::face-page-";
const SCHEDULE_CA = "ca-540-sched-ca-face-2025::sec::face-part-i::b0";
const SAME_AS_FEDERAL =
  "ca-540-sched-ca-inst-2025::sec::section-a-line-1a-through-line-7a-and-section-b-line-1-through-line-9a::b01";
const NO_TAX_ON_REFUND =
  "ca-540-sched-ca-inst-2025::sec::line-1-taxable-refunds-credits-or-offsets-of-state-and-local-income-taxes::b01";

const STAKING_ON_LINE_8Z =
  'The engine puts every Form 1099-MISC box 3 on line 8z: 1,847 there and 215 on line 8v. "Income from forks, staking, or mining" goes on line 8v (irs-1040-inst-2025::sec::line-8v::b01), and no fact can say that a box 3 is staking. Line 9 is the same.';

export const expected: FamilyExpected = {
  /*
   * Schedule 1: the state refund and the staking rewards. No Schedule A: 11,116 of
   * state tax and disability insurance, 171 for the car and 2,150 of gifts are
   * 13,437, under 15,750. Form 8949 and Schedule D: every sale has its basis from
   * the filer (boxes H, K and L). No Schedule B (interest and dividends under
   * $1,500), no Form 8960 (income under $200,000). Schedule CA: California does not
   * tax its own refund. No Schedule D (540): the gains are the same for both. No
   * Form 2210 or 5805: the tax withheld, 20,407 and 9,476, is over the whole tax of
   * 2024, 17,684 and 7,231.
   */
  files: ["form-1040", "schedule-1", "schedule-d", "form-8949", "form-540", "schedule-ca"],
  lines: {
    "form-1040.line.1a": [125_501, { cite: ROUNDING, work: "box 1: 125,500.96" }],
    "form-1040.line.1z": [
      125_501,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2b": [238, { cite: ROUNDING, work: "Stonequay, box 1: 238.09" }],
    "form-1040.line.3a": [846, { cite: ROUNDING, work: "Stonequay, box 1b: 846.30" }],
    "form-1040.line.3b": [989, { cite: ROUNDING, work: "Stonequay, box 1a: 988.71" }],

    /*
     * Which box a sale belongs in. Coinhollow reports the first four on Form 1099-DA
     * with box 2 not checked, "showing basis was not reported to the IRS": H for the
     * two held a year or less, K for the two held longer. The Ether of his own wallet
     * is "not reported to you on Form 1099-DA or Form 1099-B" and was held 17 months: L.
     * The rewards sold in August cost what was income on the day they came: $362.18.
     */
    "form-8949.0.part1.row1_proceeds": [
      6768,
      { cite: `${FORM_8949}i::b02`, work: "Solana, February to June 2025, box H: 6,768.12" },
    ],
    "form-8949.0.part1.row1_cost_basis": [
      9841,
      { cite: `${FORM_8949}i::b02`, work: "Solana: 9,840.55" },
    ],
    "form-8949.0.part1.row2_proceeds": [
      942,
      { cite: `${FORM_8949}i::b02`, work: "Ether rewards, April to August 2025, box H: 942.04" },
    ],
    "form-8949.0.part1.row2_cost_basis": [
      362,
      { cite: `${FORM_8949}i::b02`, work: "Ether rewards: 362.18" },
    ],
    "form-8949.0.part1.totals_proceeds": [
      7710,
      { cite: `${FORM_8949}i::b02`, work: "6,768.12 + 942.04 = 7,710.16" },
    ],
    "form-8949.0.part1.totals_cost_basis": [
      10_203,
      { cite: `${FORM_8949}i::b02`, work: "9,840.55 + 362.18 = 10,202.73" },
    ],
    "form-8949.0.part1.totals_gain_loss": [
      -2493,
      { cite: `${FORM_8949}i::b02`, work: "7,710 - 10,203 = -2,493" },
    ],
    "form-8949.1.part2.row1_proceeds": [
      49_358,
      { cite: `${FORM_8949}ii::b02`, work: "Bitcoin of March 2021, box K: 49,357.60" },
    ],
    "form-8949.1.part2.row1_cost_basis": [
      23_196,
      { cite: `${FORM_8949}ii::b02`, work: "Bitcoin: 23,195.60" },
    ],
    "form-8949.1.part2.row2_proceeds": [
      30_616,
      { cite: `${FORM_8949}ii::b02`, work: "Ether of August 2022, box K: 30,616.30" },
    ],
    "form-8949.1.part2.row2_cost_basis": [
      10_732,
      { cite: `${FORM_8949}ii::b02`, work: "Ether: 10,731.50" },
    ],
    /* Box L has a second page 2, so its amounts are held by Schedule D line 10. */
    "form-8949.1.part2.totals_proceeds": [
      79_974,
      { cite: `${FORM_8949}ii::b02`, work: "49,357.60 + 30,616.30 = 79,973.90, without box L" },
    ],
    "form-8949.1.part2.totals_cost_basis": [
      33_927,
      { cite: `${FORM_8949}ii::b02`, work: "23,195.60 + 10,731.50 = 33,927.10" },
    ],
    "form-8949.1.part2.totals_gain_loss": [
      46_047,
      { cite: `${FORM_8949}ii::b02`, work: "79,974 - 33,927 = 46,047" },
    ],
    "schedule-d.0.line.2_proceeds": [7710, { cite: `${SCHEDULE_D}i::b01`, work: "box H" }],
    "schedule-d.0.line.2_cost": [10_203, { cite: `${SCHEDULE_D}i::b01`, work: "box H" }],
    "schedule-d.0.line.2_gain_loss": [
      -2493,
      { cite: `${SCHEDULE_D}i::b01`, work: "7,710 - 10,203 = -2,493" },
    ],
    "schedule-d.0.line.7_net_short_term_gain_loss": [
      -2493,
      "tenforty",
      { cite: `${SCHEDULE_D}i::b02`, work: "line 2 alone" },
    ],
    "schedule-d.0.line.9_proceeds": [79_974, { cite: `${SCHEDULE_D}ii::b01`, work: "box K" }],
    "schedule-d.0.line.9_cost": [33_927, { cite: `${SCHEDULE_D}ii::b01`, work: "box K" }],
    "schedule-d.0.line.9_gain_loss": [
      46_047,
      { cite: `${SCHEDULE_D}ii::b01`, work: "79,974 - 33,927 = 46,047" },
    ],
    "schedule-d.0.line.10_proceeds": [
      3978,
      { cite: `${SCHEDULE_D}ii::b01`, work: "box L, Ether of May 2024: 3,978.42" },
    ],
    "schedule-d.0.line.10_cost": [2516, { cite: `${SCHEDULE_D}ii::b01`, work: "box L: 2,516.18" }],
    "schedule-d.0.line.10_gain_loss": [
      1462,
      { cite: `${SCHEDULE_D}ii::b01`, work: "3,978 - 2,516 = 1,462" },
    ],
    "schedule-d.0.line.15_net_long_term_gain_loss": [
      47_509,
      "tenforty",
      { cite: `${SCHEDULE_D}ii::b02`, work: "46,047 + 1,462 = 47,509" },
    ],
    "schedule-d.1.line.16_combined_gain_loss": [
      45_016,
      "tenforty",
      { cite: `${SCHEDULE_D}iii::b01`, work: "-2,493 + 47,509 = 45,016" },
    ],
    "form-1040.line.7a": [45_016, "taxcalc", "tenforty"],

    /*
     * The worksheet with 2024's numbers. The refund is under the state income tax he
     * deducted (line 5a, 9,722). Line 5d, 9,906, is not over line 5e, so the $10,000
     * limit took nothing. None of the exceptions fits: sales tax would have to be over
     * 9,722 - 1,163 = 8,559 (::sec::exception-see-itemized-deduction-re::b02, case 4).
     */
    "schedule-1.0.line.1": [
      1163,
      {
        cite: REFUND_WORKSHEET,
        work: "the smaller of the refund, 1,163, and 19,506 - 14,600 = 4,906",
      },
    ],
    /*
     * Line 8v names "income from forks, staking, or mining", line 8z is for "any taxable
     * income not reported elsewhere". So both rewards go on 8v, with a form or without.
     */
    "schedule-1.0.line.8v": [
      2062,
      { cite: DIGITAL_ASSETS, work: "Form 1099-MISC 1,846.72 + his wallet 214.90 = 2,061.62" },
    ],
    "schedule-1.0.line.9": [2062, "tenforty", { cite: `${SCHEDULE_1}2`, work: "line 8v alone" }],
    "schedule-1.0.line.10": [
      3225,
      "tenforty",
      { cite: `${SCHEDULE_1}2`, work: "1,163 + 2,062 = 3,225" },
    ],
    "form-1040.line.8": [
      3225,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "Schedule 1, line 10" },
    ],
    "form-1040.line.9": [174_969, "taxcalc", "tenforty"], // 125,501 + 238 + 989 + 45,016 + 3,225
    "form-1040.line.11a": [174_969, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.11b": [174_969, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.12e": [15_750, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.14": [
      15_750,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "line 12e alone" },
    ],
    "form-1040.line.15": [159_219, "taxcalc", "tenforty", "policyengine"], // 174,969 - 15,750
    "form-1040.line.16": [
      26_932,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: TAX_WORKSHEET,
        work: "gains and dividends 45,016 + 846 = 45,862, all at 15%: 6,879.30; on 159,219 - 45,862 = 113,357: 24% - 7,153 = 20,052.68 (irs-1040-inst-2025::sec::2025-tax-computation-worksheet-line-16::b02)",
      },
    ],
    "form-1040.line.18": [26_932, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.22": [26_932, "taxcalc", "tenforty"],
    "form-1040.line.24": [26_932, "taxcalc", "tenforty"],
    "form-1040.line.25a": [20_407, { cite: ROUNDING, work: "box 2: 20,406.88" }],
    "form-1040.line.25d": [
      20_407,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25a alone" },
    ],
    "form-1040.line.33": [
      20_407,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25d alone" },
    ],
    "form-1040.line.37": [
      6525,
      "tenforty",
      { cite: `${FORM_1040}2::b03`, work: "26,932 - 20,407 = 6,525" },
    ],

    /*
     * California takes the federal amounts but one: "California does not tax the state
     * income tax refund." Its law on the coins and the rewards is the federal one, and
     * nothing in the instructions of lines 7a and 8v asks for an adjustment.
     */
    "schedule-ca.0.line.1a_federal": [125_501, { cite: SAME_AS_FEDERAL, work: "Form 1040, 1a" }],
    "schedule-ca.0.line.1z_federal": [
      125_501,
      "tenforty",
      { cite: `${SCHEDULE_CA}1`, work: "line 1a alone" },
    ],
    "schedule-ca.0.line.2b_federal": [238, { cite: SAME_AS_FEDERAL, work: "Form 1040, 2b" }],
    "schedule-ca.0.line.3b_federal": [989, { cite: SAME_AS_FEDERAL, work: "Form 1040, 3b" }],
    "schedule-ca.0.line.7a_federal": [45_016, { cite: SAME_AS_FEDERAL, work: "Form 1040, 7a" }],
    "schedule-ca.0.line.b1_federal": [1163, { cite: SAME_AS_FEDERAL, work: "Schedule 1, line 1" }],
    "schedule-ca.0.line.b1_subtractions": [
      1163,
      { cite: NO_TAX_ON_REFUND, work: "all of column A" },
    ],
    "schedule-ca.1.line.b8v_federal": [2062, { cite: SAME_AS_FEDERAL, work: "Schedule 1, 8v" }],
    "schedule-ca.2.line.b9a_federal": [2062, { cite: `${SCHEDULE_CA}5`, work: "line 8v alone" }],
    "schedule-ca.2.line.b10_federal": [
      174_969,
      "tenforty",
      { cite: `${SCHEDULE_CA}5`, work: "125,501 + 238 + 989 + 45,016 + 1,163 + 2,062 = 174,969" },
    ],
    "schedule-ca.2.line.b10_subtractions": [
      1163,
      "tenforty",
      { cite: `${SCHEDULE_CA}5`, work: "line 1 alone" },
    ],
    "schedule-ca.3.line.c27_federal": [
      174_969,
      "tenforty",
      { cite: `${SCHEDULE_CA}8`, work: "174,969 - 0 = 174,969" },
    ],
    "schedule-ca.3.line.c27_subtractions": [
      1163,
      "tenforty",
      { cite: `${SCHEDULE_CA}8`, work: "1,163 - 0 = 1,163" },
    ],

    "form-540.line.7_personal_exemption_count": [
      1,
      { cite: `${FORM_540}1::b02`, work: "box 1 (single): 1" },
    ],
    "form-540.line.7_personal_exemption_amount": [
      153,
      "tenforty",
      { cite: `${FORM_540}1::b02`, work: "1 x 153 = 153" },
    ],
    "form-540.line.11_total_exemption_amount": [
      153,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "line 7 alone" },
    ],
    "form-540.line.12_state_wages": [
      125_501,
      { cite: "ca-540-inst-2025::sec::line-12-state-wages::b01", work: "box 16: 125,500.96" },
    ],
    "form-540.line.13_federal_agi": [174_969, "tenforty", "policyengine"],
    "form-540.line.14_ca_adjustments_subtractions": [
      1163,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "Schedule CA, line 27, column B" },
    ],
    "form-540.line.15_ca_agi_before_additions": [
      173_806,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "174,969 - 1,163 = 173,806" },
    ],
    "form-540.line.17_ca_agi": [173_806, "tenforty", "policyengine"],
    /* His own deductions, 171 for the car and 2,150 of gifts, are 2,321. */
    "form-540.line.18_deductions": [5706, "tenforty", "policyengine"],
    "form-540.line.19_taxable_income": [168_100, "tenforty", "policyengine"], // 173,806 - 5,706
    "form-540.line.31_tax_amount": [
      12_072,
      "tenforty",
      "policyengine",
      {
        cite: "ca-540nr-booklet-2025::sec::schedule-x::b01",
        work: "3,201.97 + 9.3% x (168,100 - 72,724 = 95,376) = 12,071.94",
      },
    ],
    "form-540.line.32_exemption_credits": [153, "tenforty", "policyengine"],
    "form-540.line.33_tax_after_exemption_credits": [11_919, "tenforty", "policyengine"], // 12,072 - 153
    "form-540.line.35_total_tax_after_credits": [11_919, "tenforty", "policyengine"],
    /* No renter's credit: the California income is over $53,994. */
    "form-540.line.48_tax_after_credits": [11_919, "tenforty", "policyengine"],
    "form-540.line.64_total_tax": [11_919, "tenforty", "policyengine"],
    "form-540.line.71_ca_income_tax_withheld": [
      9476,
      {
        cite: "ca-540-inst-2025::sec::line-71-california-income-tax-withheld::b01",
        work: "box 17: 9,476.22. The 1,639.45 of disability insurance is no payment",
      },
    ],
    "form-540.line.78_total_payments": [
      9476,
      "tenforty",
      { cite: `${FORM_540}3::b01`, work: "line 71 alone" },
    ],
    "form-540.line.93_payments_balance": [
      9476,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "9,476 - 0 of use tax = 9,476" },
    ],
    "form-540.line.95_payments_after_isr_penalty": [
      9476,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "9,476 - 0: covered all year" },
    ],
    /* Tax is due, so lines 97, 99 and 115 have no refund. */
    "form-540.line.100_tax_due": [
      2443,
      "tenforty",
      { cite: `${FORM_540}4::b01`, work: "11,919 - 9,476 = 2,443" },
    ],
    "form-540.line.111_amount_you_owe": [
      2443,
      "tenforty",
      { cite: `${FORM_540}5::b01`, work: "line 100 alone" },
    ],
    "form-540.line.114_total_amount_due": [
      2443,
      "tenforty",
      { cite: `${FORM_540}5::b01`, work: "2,443 with no penalty" },
    ],
  },
  engineErrors: {
    "schedule-1.0.line.8v": STAKING_ON_LINE_8Z,
    "schedule-ca.1.line.b8v_federal": STAKING_ON_LINE_8Z,
  },
};
