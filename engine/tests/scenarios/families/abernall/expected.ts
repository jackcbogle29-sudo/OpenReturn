import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree.
 * { cite, work } is a hand calculation from the text it names.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const ROUNDING = "irs-1040-inst-2025::sec::rounding-off-to-whole::b01";
const SCHEDULE_D = "irs-1040sd-face-2025::sec::face-part-";
const SCHEDULE_8812 = "irs-1040s8-face-2025::sec::face-part-i::b0";
const FORM_540 = "ca-540-face-2025::sec::face-page-";

export const expected: FamilyExpected = {
  /*
   * Schedule D: a sale and a loss carried over. Form 8949: the sale is put in its
   * box D (its basis is on Form 1099-B, so Schedule D line 8a was allowed too).
   * Schedule 8812: one child. Form FTB 3532: head of household. No Schedule B
   * (under $1,500), no Schedule 1 to 3, no Form 2210 (more was withheld than the
   * tax), no Schedule CA (nothing differs). No Form 8958: the community ended when
   * the spouses separated, in December 2024 (Family Code 771), so all of this pay is
   * the filer's own.
   */
  files: ["form-1040", "schedule-d", "form-8949", "schedule-8812", "form-540", "form-3532"],
  lines: {
    "form-1040.line.1a": [99_829, { cite: ROUNDING, work: "box 1: 99,828.56" }],
    "form-1040.line.1z": [
      99_829,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2b": [236, { cite: ROUNDING, work: "box 1: 236.18" }],
    "form-1040.line.3a": [881, { cite: ROUNDING, work: "box 1b: 881.20" }],
    "form-1040.line.3b": [1018, { cite: ROUNDING, work: "box 1a: 1,018.35" }],

    "schedule-d.0.line.8b_proceeds": [
      6870,
      { cite: `${SCHEDULE_D}ii::b01`, work: "Form 8949 box D, one lot: 6,870.30" },
    ],
    "schedule-d.0.line.8b_cost": [
      5013,
      { cite: `${SCHEDULE_D}ii::b01`, work: "5,012.85, as the broker reported it" },
    ],
    "schedule-d.0.line.8b_gain_loss": [
      1857,
      { cite: `${SCHEDULE_D}ii::b01`, work: "6,870 - 5,013 = 1,857" },
    ],
    "schedule-d.0.line.13_capital_gain_distributions": [
      215,
      { cite: `${SCHEDULE_D}ii::b02`, work: "box 2a: 214.60" },
    ],
    /*
     * The joint return leaves 10,698. The community account lost 9,412, half of it this
     * filer's, 4,706. The other 4,286 were lost on inherited shares, the spouse's alone.
     */
    "schedule-d.0.line.14_long_term_loss_carryover": [
      3675,
      {
        cite: "irs-1040sd-inst-2025::sec::capital-loss-carryover-worksheet-lines-6-and-14::b01",
        work: "10,698 x 4,706 / 13,698 = 3,675.34",
      },
    ],
    "schedule-d.0.line.15_net_long_term_gain_loss": [
      -1603,
      "tenforty",
      { cite: `${SCHEDULE_D}ii::b02`, work: "1,857 + 215 - 3,675 = -1,603" },
    ],
    "schedule-d.1.line.16_combined_gain_loss": [
      -1603,
      "tenforty",
      { cite: `${SCHEDULE_D}iii::b01`, work: "0 - 1,603 = -1,603" },
    ],
    "schedule-d.1.line.21_allowable_loss": [
      1603,
      { cite: `${SCHEDULE_D}iii::b02`, work: "the smaller of 1,603 and 3,000" },
    ],
    "form-1040.line.7a": [-1603, "taxcalc", "tenforty"],
    "form-1040.line.9": [99_480, "taxcalc", "tenforty"], // 99,829 + 236 + 1,018 - 1,603
    "form-1040.line.11a": [99_480, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.11b": [99_480, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.12e": [23_625, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.14": [
      23_625,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "line 12e alone" },
    ],
    "form-1040.line.15": [75_855, "taxcalc", "tenforty", "policyengine"], // 99,480 - 23,625
    /* taxcalc and policyengine say 9,801: they use the rates and not the table. */
    "form-1040.line.16": [
      9802,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: "irs-1040-inst-2025::sec::assemble-your::b61",
        work: "Tax Table on 74,974, 74,950 to 75,000, head of household: 9,670; 881 x 15% = 132",
      },
    ],
    "form-1040.line.18": [9802, "taxcalc", "tenforty", "policyengine"],

    "schedule-8812.0.line.1_form_1040_line_11a": [
      99_480,
      { cite: `${SCHEDULE_8812}1`, work: "Form 1040 line 11a" },
    ],
    "schedule-8812.0.line.3_modified_agi": [
      99_480,
      { cite: `${SCHEDULE_8812}1`, work: "99,480 + 0" },
    ],
    "schedule-8812.0.line.4_qualifying_children_under_17": [
      1,
      { cite: `${SCHEDULE_8812}1`, work: "Maren, 16 at the end of 2025" },
    ],
    "schedule-8812.0.line.5_qualifying_children_times_2200": [
      2200,
      { cite: `${SCHEDULE_8812}1`, work: "1 x 2,200 = 2,200" },
    ],
    "schedule-8812.0.line.8_total_credit_before_limit": [
      2200,
      { cite: `${SCHEDULE_8812}1`, work: "line 5 alone" },
    ],
    "schedule-8812.0.line.9_filing_status_threshold": [
      200_000,
      { cite: `${SCHEDULE_8812}1`, work: "all other filing statuses: 200,000" },
    ],
    "schedule-8812.0.line.12_credit_after_phaseout": [2200, "taxcalc", "policyengine"],
    "schedule-8812.0.line.13_credit_limit_worksheet_a": [
      9802,
      { cite: `${SCHEDULE_8812}2`, work: "Form 1040 line 18, with no credit before it" },
    ],
    "schedule-8812.0.line.14_child_tax_credit_and_other_dependents": [
      2200,
      "taxcalc",
      { cite: `${SCHEDULE_8812}2`, work: "the smaller of 2,200 and 9,802" },
    ],
    "form-1040.line.19": [
      2200,
      "taxcalc",
      { cite: `${SCHEDULE_8812}2`, work: "Schedule 8812 line 14" },
    ],
    "form-1040.line.21": [2200, "taxcalc", "tenforty"],
    "form-1040.line.22": [7602, "taxcalc", "tenforty"], // 9,802 - 2,200
    "form-1040.line.24": [7602, "taxcalc", "tenforty"],

    "form-1040.line.25a": [9087, { cite: ROUNDING, work: "box 2: 9,087.36" }],
    "form-1040.line.25d": [
      9087,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25a alone" },
    ],
    "form-1040.line.26": [
      455,
      {
        cite: "irs-1040-inst-2025::sec::line-26::b01",
        work: "the overpayment of the joint return, as both agree: 910 / 2 = 455",
      },
    ],
    "form-1040.line.33": [
      9542,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "9,087 + 455 = 9,542" },
    ],
    "form-1040.line.34": [
      1940,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "9,542 - 7,602 = 1,940" },
    ],
    "form-1040.line.35a": [
      1940,
      { cite: `${FORM_1040}2::b02`, work: "all of line 34 is refunded" },
    ],

    "form-3532.0.line.4_gross_income": [
      1140,
      { cite: "ca-3532-face-2025::sec::face-part-iii::b01", work: "Maren's summer job: 1,140" },
    ],
    /* The spouses never shared a home in 2025, so no day counts half. */
    "form-3532.0.line.5_days_lived_with_you": [
      294,
      { cite: "ca-3532-inst-2025::sec::line-5::b02", work: "294 nights, over 182.5" },
    ],
    "form-540.line.12_state_wages": [
      99_829,
      {
        cite: "ca-540-inst-2025::sec::line-12-state-wages::b01",
        work: "box 16: 99,828.56",
      },
    ],
    "form-540.line.13_federal_agi": [99_480, "tenforty", "policyengine"],
    "form-540.line.15_ca_agi_before_additions": [
      99_480,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "99,480 - 0 = 99,480" },
    ],
    "form-540.line.17_ca_agi": [99_480, "tenforty", "policyengine"],
    "form-540.line.18_deductions": [11_412, "tenforty", "policyengine"],
    "form-540.line.19_taxable_income": [88_068, "tenforty", "policyengine"], // 99,480 - 11,412
    "form-540.line.7_personal_exemption_count": [
      1,
      { cite: `${FORM_540}1::b02`, work: "box 4 (head of household): 1" },
    ],
    "form-540.line.7_personal_exemption_amount": [
      153,
      "tenforty",
      { cite: `${FORM_540}1::b02`, work: "1 x 153 = 153" },
    ],
    "form-540.line.10_dependent_exemption_count": [
      1,
      { cite: `${FORM_540}2::b01`, work: "Maren alone" },
    ],
    "form-540.line.10_dependent_exemption_amount": [
      475,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "1 x 475 = 475" },
    ],
    "form-540.line.11_total_exemption_amount": [
      628,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "153 + 475 = 628" },
    ],
    "form-540.line.31_tax_amount": [
      2745,
      "tenforty",
      "policyengine",
      {
        cite: "ca-540nr-booklet-2025::sec::if-your-taxable-4::b08",
        work: "Tax Table, 88,051 to 88,150, head of household: 2,745",
      },
    ],
    "form-540.line.32_exemption_credits": [628, "tenforty", "policyengine"],
    "form-540.line.33_tax_after_exemption_credits": [2117, "tenforty", "policyengine"], // 2,745 - 628
    "form-540.line.35_total_tax_after_credits": [2117, "tenforty", "policyengine"],
    /*
     * Rent all year, and an income of 99,480: under the limit of 107,988. The calculators were
     * not told of the rent, so they confirm line 35 and nothing that follows from the credit.
     */
    "form-540.line.46_renters_credit": [
      120,
      {
        cite: "ca-540-2ez-booklet-2025::sec::nonrefundable-renter-s-credit-qualification-record::b05",
        work: "head of household: 120",
      },
    ],
    "form-540.line.47_total_credits": [120, { cite: `${FORM_540}3::b01`, work: "line 46 alone" }],
    "form-540.line.48_tax_after_credits": [
      1997,
      { cite: `${FORM_540}3::b01`, work: "2,117 - 120 = 1,997" },
    ],
    "form-540.line.64_total_tax": [
      1997,
      { cite: `${FORM_540}3::b01`, work: "line 48 alone: 2,117 of two calculators, less 120" },
    ],
    "form-540.line.71_ca_income_tax_withheld": [
      3714,
      {
        cite: "ca-540-inst-2025::sec::line-71-california-income-tax-withheld::b01",
        work: "box 17: 3,714.36",
      },
    ],
    "form-540.line.72_ca_estimated_tax_payments": [
      784,
      {
        cite: "ca-540-inst-2025::sec::line-72-2025-california-estimated-tax-and-other-payments::b02",
        work: "the overpayment of the joint return: 1,568 / 2 = 784",
      },
    ],
    "form-540.line.78_total_payments": [
      4498,
      "tenforty",
      { cite: `${FORM_540}3::b01`, work: "3,714 + 784 = 4,498" },
    ],
    "form-540.line.93_payments_balance": [
      4498,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "4,498 - 0 of use tax = 4,498" },
    ],
    "form-540.line.95_payments_after_isr_penalty": [
      4498,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "4,498 - 0: covered all year" },
    ],
    "form-540.line.97_overpaid_tax": [
      2501,
      { cite: `${FORM_540}3::b02`, work: "4,498 - 1,997 = 2,501" },
    ],
    "form-540.line.99_overpaid_tax_available": [
      2501,
      { cite: `${FORM_540}4::b01`, work: "nothing applied to 2026" },
    ],
    "form-540.line.115_refund_or_no_amount_due": [
      2501,
      { cite: `${FORM_540}5::b01`, work: "all of line 99 is refunded" },
    ],
  },
};
