import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree;
 * the first two were given the net operating loss and Schedule D by line. PolicyEngine
 * takes no such loss: its income, 43,637, is ours before line 8a. { cite, work } is a
 * hand calculation from the text it names. A line that adds other lines takes them in
 * whole dollars.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const SCHEDULE_1 = "irs-1040s1-face-2025::sec::face-part-i::b0";
const SCHEDULE_B = "irs-1040sb-face-2025::sec::face-part-i::b01";
const SCHEDULE_D = "irs-1040sd-face-2025::sec::face-part-";
const FORM_6781 = "irs-6781-form-2025::sec::face-part-i::b01";
const FORM_6252 = "irs-6252-form-2025::sec::face-part-";
const LOSS_LIMIT = "irs-172-inst-2025::sec::how-to-carry-an-nol-back-or-forward::b02";

export const expected: FamilyExpected = {
  /*
   * Form 1040; Schedule 1 (the slot wins, and the net operating loss on line 8a);
   * Schedule B (interest over $1,500, from three payers); Schedule D and Form 6781
   * (the futures); Form 6252 (the year's payments for the land). No Form 8949:
   * neither sale is reported on it. No Schedule C: a trader's futures are gains and
   * losses. No Schedule A: the 12,319 that he lost at the slots could go on its
   * line 16 (irs-1040sa-inst-2025::sec::other-itemized-deductions-2::b01), and with the
   * sales tax it is under the standard deduction of 15,750. No Form 2210: he owes
   * less than $1,000. No Form 6251: with the old loss added back his income is
   * 43,637, under the exemption of 88,100. No state return: Nevada has no income tax.
   *
   * Two papers go with this return, and the engine names neither. "Attach a Form 172
   * for each NOL to your Form 1040 or Form 1041 if it applies"
   * (irs-172-inst-2025::sec::deducting-a-carryforward::b01): the one that figures the
   * loss, for calendar year 2022. The engine's "form-172" is the one for 2025, a year
   * without a loss, so `files` leaves it out. And "Attach a statement to your tax
   * return showing how you figured the 80% limitation"
   * (irs-172-inst-2025::sec::line-10-nol-carryover-to-the-subsequent-year::b01).
   * No line is wrong without them, so they are not in `engineErrors`.
   */
  files: ["form-1040", "schedule-1", "schedule-b", "schedule-d", "form-6781", "form-6252"],
  lines: {
    "form-1040.line.2b": [
      21_687,
      { cite: "irs-1040-inst-2025::sec::line-2b::b01", work: "Schedule B line 4" },
    ],
    "form-1040.line.7a": [
      -3000,
      "taxcalc",
      "tenforty",
      { cite: `${SCHEDULE_D}iii::b02`, work: "Schedule D line 21, a loss" },
    ],
    "form-1040.line.8": [
      2640,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "Schedule 1 line 10" },
    ],
    "form-1040.line.9": [21_327, "taxcalc", "tenforty"], // 21,687 - 3,000 + 2,640
    "form-1040.line.11a": [21_327, "taxcalc", "tenforty"],
    "form-1040.line.11b": [21_327, "taxcalc", "tenforty"],
    "form-1040.line.12e": [15_750, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.14": [
      15_750,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "line 12e alone" },
    ],
    "form-1040.line.15": [5577, "taxcalc", "tenforty"], // 21,327 - 15,750
    /* No worksheet for gains: Schedule D line 16 is a loss, and there are no dividends. */
    "form-1040.line.16": [
      558,
      "taxcalc",
      "tenforty",
      {
        cite: "irs-1040-inst-2025::sec::assemble-your::b08",
        work: "Tax Table, 5,550 to 5,600, single: 558",
      },
    ],
    "form-1040.line.18": [558, "taxcalc", "tenforty"],
    "form-1040.line.22": [558, "taxcalc", "tenforty"],
    /* No earned income, so no earned income credit. */
    "form-1040.line.24": [558, "taxcalc", "tenforty"],
    /* Nothing was withheld, and he paid nothing during the year. */
    "form-1040.line.37": [558, "tenforty", { cite: `${FORM_1040}2::b03`, work: "558 - 0 = 558" }],
    /*
     * The loss of 2022. What 2024 left: 214,890 - 43,448 - 108,691 = 62,751. The
     * most that counts in 2025 is 80% of the taxable income before it.
     */
    "schedule-1.0.line.8a": [
      22_310,
      {
        cite: LOSS_LIMIT,
        work: "21,687 - 3,000 + 24,950 - 15,750 = 27,887 x 80% = 22,309.60, less than 62,751",
      },
    ],
    /* All of the wins: what he lost is an itemized deduction (Schedule A, line 16). */
    "schedule-1.0.line.8b": [
      24_950,
      {
        cite: "irs-1040-inst-2025::sec::line-8b::b01",
        work: "box 1 of both Forms W-2G: 6,200.00 + 18,750.00 = 24,950.00",
      },
    ],
    "schedule-1.0.line.9": [
      2640,
      "tenforty",
      { cite: `${SCHEDULE_1}2`, work: "24,950 - 22,310 = 2,640" },
    ],
    "schedule-1.0.line.10": [2640, "tenforty", { cite: `${SCHEDULE_1}2`, work: "line 9 alone" }],
    "schedule-b.0.line.2_total_interest": [
      21_687,
      { cite: SCHEDULE_B, work: "1,214.60 + 1,987.03 + 18,485.69 = 21,687.32" },
    ],
    "schedule-b.0.line.4_taxable_interest": [
      21_687,
      { cite: SCHEDULE_B, work: "line 2 alone: no savings bond interest" },
    ],
    /* The futures: 40% short-term and 60% long-term, however long he held them. */
    "form-6781.0.line.1_row1_col_b": [
      42_646,
      {
        cite: "irs-6781-form-2025::sec::specific-instructions::b01",
        work: "box 11: -38,112.75 - 3,893.25 - 640.00 = -42,646.00",
      },
    ],
    "form-6781.0.line.2_total_col_b": [42_646, { cite: FORM_6781, work: "line 1 alone" }],
    "form-6781.0.line.3_net_gain_or_loss": [-42_646, { cite: FORM_6781, work: "0 - 42,646" }],
    "form-6781.0.line.5_combine_lines_3_and_4": [
      -42_646,
      { cite: FORM_6781, work: "line 3 alone: no straddle, no hedge" },
    ],
    /* "If you didn't check box D, enter -0-": he does not carry the loss back. */
    "form-6781.0.line.6_loss_carried_back": [0, { cite: FORM_6781, work: "no election in box D" }],
    "form-6781.0.line.7_combine_lines_5_and_6": [
      -42_646,
      { cite: FORM_6781, work: "-42,646 + 0 = -42,646" },
    ],
    "form-6781.0.line.8_short_term_capital_gain_loss": [
      -17_058,
      { cite: FORM_6781, work: "-42,646 x 40% = -17,058.40" },
    ],
    "form-6781.0.line.9_long_term_capital_gain_loss": [
      -25_588,
      { cite: FORM_6781, work: "-42,646 x 60% = -25,587.60" },
    ],
    /* The land of 2022: "Complete ... Part I, and Part II ... for each year of the installment agreement". */
    "form-6252.0.line.5_selling_price": [
      480_000,
      { cite: `${FORM_6252}i::b01`, work: "48,000 down + a note of 432,000" },
    ],
    "form-6252.0.line.7_price_less_liabilities": [
      480_000,
      { cite: `${FORM_6252}i::b01`, work: "the buyer took over no debt" },
    ],
    "form-6252.0.line.8_cost_or_other_basis": [
      168_000,
      { cite: `${FORM_6252}i::b01`, work: "the answer" },
    ],
    "form-6252.0.line.10_adjusted_basis": [
      168_000,
      { cite: `${FORM_6252}i::b01`, work: "line 8 alone: land has no depreciation" },
    ],
    "form-6252.0.line.11_commissions_expenses_of_sale": [
      24_000,
      { cite: `${FORM_6252}i::b01`, work: "the answer" },
    ],
    "form-6252.0.line.13_basis_expenses_recapture_total": [
      192_000,
      { cite: `${FORM_6252}i::b01`, work: "168,000 + 24,000 = 192,000" },
    ],
    "form-6252.0.line.14_price_less_line_13": [
      288_000,
      { cite: `${FORM_6252}i::b01`, work: "480,000 - 192,000 = 288,000" },
    ],
    "form-6252.0.line.16_gross_profit": [
      288_000,
      { cite: `${FORM_6252}i::b01`, work: "line 14 alone: not his home" },
    ],
    "form-6252.0.line.18_contract_price": [
      480_000,
      { cite: `${FORM_6252}i::b01`, work: "line 7 alone" },
    ],
    /* Line 19 is 288,000 / 480,000 = 0.6000. The app keeps it as text, so line 24 holds it here. */
    "form-6252.0.line.21_payments_received_during_year": [
      49_640,
      {
        cite: `${FORM_6252}ii::b01`,
        work: "12 x 5,677.10 = 68,125.20, less the interest of 18,485.69 = 49,639.51",
      },
    ],
    "form-6252.0.line.22_total_payments_this_year": [
      49_640,
      { cite: `${FORM_6252}ii::b01`, work: "line 21 alone" },
    ],
    "form-6252.0.line.23_payments_received_prior_years": [
      149_399,
      {
        cite: `${FORM_6252}ii::b01`,
        work: "48,000.00 + 10,604.15 + 44,039.44 + 46,755.72 = 149,399.31",
      },
    ],
    "form-6252.0.line.24_installment_sale_income": [
      29_784,
      { cite: `${FORM_6252}ii::b01`, work: "49,640 x 0.6000 = 29,784" },
    ],
    "form-6252.0.line.26_income_less_recapture": [
      29_784,
      { cite: `${FORM_6252}ii::b01`, work: "line 24 alone: land has no recapture" },
    ],
    "schedule-d.0.line.4_short_term_gain_other_forms": [
      -17_058,
      { cite: `${SCHEDULE_D}i::b01`, work: "Form 6781 line 8" },
    ],
    "schedule-d.0.line.7_net_short_term_gain_loss": [
      -17_058,
      { cite: `${SCHEDULE_D}i::b02`, work: "line 4 alone" },
    ],
    "schedule-d.0.line.11_long_term_gain_other_forms": [
      4196,
      { cite: `${SCHEDULE_D}ii::b01`, work: "29,784 (Form 6252) - 25,588 (Form 6781) = 4,196" },
    ],
    "schedule-d.0.line.15_net_long_term_gain_loss": [
      4196,
      { cite: `${SCHEDULE_D}ii::b02`, work: "line 11 alone" },
    ],
    /* 3,000 counts now, and 9,862 of short-term loss goes to 2026. */
    "schedule-d.1.line.16_combined_gain_loss": [
      -12_862,
      "tenforty",
      { cite: `${SCHEDULE_D}iii::b01`, work: "-17,058 + 4,196 = -12,862" },
    ],
    "schedule-d.1.line.21_allowable_loss": [
      3000,
      { cite: `${SCHEDULE_D}iii::b02`, work: "the smaller of 12,862 and 3,000" },
    ],
  },
};
