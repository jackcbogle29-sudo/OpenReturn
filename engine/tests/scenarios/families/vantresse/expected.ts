import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree.
 * { cite, work } is a hand calculation from the text it names. A line that adds
 * or subtracts other lines takes them in whole dollars, as the form prints them.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const INSTRUCTIONS = "irs-1040-inst-2025::sec::";
const K1 = "irs-1065k1-inst-2025::sec::";
const SCHEDULE_A = "irs-1040sa-face-2025::sec::face-page-1::b0";
const SCHEDULE_B = "irs-1040sb-face-2025::sec::face-part-";
const SCHEDULE_D = "irs-1040sd-face-2025::sec::face-part-";
const SCHEDULE_E = "irs-1040se-face-2025::sec::face-part-";
const SCHEDULE_8812 = "irs-1040s8-face-2025::sec::face-part-i::b0";
const FORM_8582 = "irs-8582-face-2025::sec::face-";
const FORM_8959 = "irs-8959-face-2025::sec::face-part-";
const FORM_8960 = "irs-8960-face-2025::sec::face-part-";
const FORM_8995A = "irs-8995a-face-2025::sec::face-part-";
const LOSS_NETTING = "irs-8995a-schc-face-2025::sec::face-page-1::b0";

export const expected: FamilyExpected = {
  /*
   * Schedule 1: Schedule E line 41 goes to its line 5, also when it is 0. Schedule 2 with
   * Forms 8959 and 8960: wages and income over $250,000. Schedule 3: the foreign tax credit
   * of $241, with no Form 1116 up to $600. Schedule B: interest and dividends over $1,500.
   * Form 8949: a wash sale, and two lots with no basis on Form 1099-B. Form 8582: losses held
   * back since 2023. Form 8995-A: taxable income over $394,600; its Schedule C takes the part
   * of Fund I's 2024 loss that was business income. Schedule 8812: it works out that nothing
   * is left of the credit for three children. No text says that it must be attached then.
   * No Form 6251: the minimum tax, 205,127, is under the regular tax, 245,122. No Form 2210:
   * withholding of 46,902 a quarter and the four payments cover a quarter of 90% of the tax,
   * 57,072, each time. No Form 6198: all that she put into both funds is at risk.
   */
  files: [
    "form-1040",
    "schedule-1",
    "schedule-2",
    "form-8959",
    "form-8960",
    "schedule-3",
    "schedule-a",
    "schedule-b",
    "schedule-d",
    "form-8949",
    "schedule-e",
    "form-8582",
    "form-8995-a",
    "form-8995-a-schedule-c",
    "schedule-8812",
  ],
  lines: {
    "form-1040.line.1a": [887_023, { cite: `${INSTRUCTIONS}line-1a::b01`, work: "887,022.90" }],
    "form-1040.line.1z": [
      887_023,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2a": [
      3219,
      { cite: `${INSTRUCTIONS}line-2a::b01`, work: "Form 1099-DIV box 12: 3,218.90" },
    ],
    /* Harrowick's boxes 1 and 3, Alderstone, and box 5 of both funds. */
    "form-1040.line.2b": [
      8173,
      {
        cite: `${INSTRUCTIONS}line-2b::b01`,
        work: "1,893.27 + 2,125.00 + 2,306.18 + 1,107 + 742 = 8,173.45",
      },
    ],
    "form-1040.line.3a": [
      11_497,
      { cite: `${K1}box-6b-qualified-dividends::b01`, work: "8,906.51 + 2,590 = 11,496.51" },
    ],
    "form-1040.line.3b": [
      16_929,
      {
        cite: `${K1}box-6a-ordinary-dividends::b01`,
        work: "11,482.36 + 3,184 + 2,263 = 16,929.36",
      },
    ],
    "schedule-b.0.line.2_total_interest": [
      8173,
      { cite: `${SCHEDULE_B}i::b01`, work: "4,018 + 2,306 + 1,107 + 742 = 8,173" },
    ],
    "schedule-b.0.line.4_taxable_interest": [
      8173,
      { cite: `${SCHEDULE_B}i::b01`, work: "8,173 - 0" },
    ],
    "schedule-b.0.line.6_total_ordinary_dividends": [
      16_929,
      { cite: `${SCHEDULE_B}ii::b01`, work: "11,482 + 3,184 + 2,263 = 16,929" },
    ],

    /* The Larkfield shares. A third of the loss of 5,265.23 waits for the shares bought back. */
    "schedule-d.0.line.1b_proceeds": [
      14_211,
      { cite: `${SCHEDULE_D}i::b01`, work: "Form 8949 box A, one lot: 14,211.07" },
    ],
    "schedule-d.0.line.1b_cost": [19_476, { cite: `${SCHEDULE_D}i::b01`, work: "19,476.30" }],
    "schedule-d.0.line.1b_adjustments": [
      1755,
      {
        cite: "irs-8949-inst-2025::sec::part-ii::b39",
        work: "100 of the 300 shares: 5,265.23 / 3 = 1,755.08, code W",
      },
    ],
    "schedule-d.0.line.1b_gain_loss": [
      -3510,
      { cite: `${SCHEDULE_D}i::b01`, work: "14,211 - 19,476 + 1,755 = -3,510" },
    ],
    /* Her employer's shares: the basis is what was taxed as pay when they vested. */
    "schedule-d.0.line.2_proceeds": [
      69_894,
      { cite: `${SCHEDULE_D}i::b01`, work: "Form 8949 box B, one lot: 69,894.36" },
    ],
    "schedule-d.0.line.2_cost": [
      66_850,
      { cite: `${SCHEDULE_D}i::b01`, work: "the value at vest: 1,000 x 66.85" },
    ],
    "schedule-d.0.line.2_gain_loss": [
      3044,
      { cite: `${SCHEDULE_D}i::b01`, work: "69,894 - 66,850 = 3,044" },
    ],
    "schedule-d.0.line.5_net_short_term_passthrough": [
      412,
      { cite: `${K1}box-8-net-short-term-capital-gain-loss::b01`, work: "Fund I box 8" },
    ],
    "schedule-d.0.line.7_net_short_term_gain_loss": [
      -54,
      "tenforty",
      { cite: `${SCHEDULE_D}i::b02`, work: "-3,510 + 3,044 + 412 = -54" },
    ],
    /* All three lots of box D are on Form 8949: line 8a, for lots with no adjustment, is a choice. */
    "schedule-d.0.line.8b_proceeds": [
      50_480,
      { cite: `${SCHEDULE_D}ii::b01`, work: "31,706.40 + 12,455.29 + 6,318.55 = 50,480.24" },
    ],
    "schedule-d.0.line.8b_cost": [
      55_004,
      { cite: `${SCHEDULE_D}ii::b01`, work: "19,883.25 + 12,980.11 + 22,140.90 = 55,004.26" },
    ],
    "schedule-d.0.line.8b_gain_loss": [
      -4524,
      { cite: `${SCHEDULE_D}ii::b01`, work: "50,480 - 55,004 = -4,524" },
    ],
    "schedule-d.0.line.9_proceeds": [
      58_205,
      { cite: `${SCHEDULE_D}ii::b01`, work: "Form 8949 box E, one lot: 58,204.71" },
    ],
    "schedule-d.0.line.9_cost": [
      50_536,
      { cite: `${SCHEDULE_D}ii::b01`, work: "the value at vest: 800 x 63.17" },
    ],
    "schedule-d.0.line.9_gain_loss": [
      7669,
      { cite: `${SCHEDULE_D}ii::b01`, work: "58,205 - 50,536 = 7,669" },
    ],
    "schedule-d.0.line.12_net_long_term_passthrough": [
      36_915,
      { cite: `${K1}box-9a-net-long-term-capital-gain-loss::b01`, work: "Fund I box 9a" },
    ],
    "schedule-d.0.line.13_capital_gain_distributions": [
      1205,
      { cite: `${SCHEDULE_D}ii::b02`, work: "Form 1099-DIV box 2a: 1,204.88" },
    ],
    "schedule-d.0.line.15_net_long_term_gain_loss": [
      41_265,
      "tenforty",
      { cite: `${SCHEDULE_D}ii::b02`, work: "-4,524 + 7,669 + 36,915 + 1,205 = 41,265" },
    ],
    "schedule-d.1.line.16_combined_gain_loss": [
      41_211,
      "tenforty",
      { cite: `${SCHEDULE_D}iii::b01`, work: "-54 + 41,265 = 41,211" },
    ],
    "form-1040.line.7a": [41_211, "taxcalc", "tenforty"],

    /*
     * Both funds are passive: she is a limited partner who takes no part, so Fund II's rental
     * loss has no special allowance and is in Part V. Fund I's profit pays for its own loss of
     * 2024 first. What is left of it, 32,054, is all that Fund II may use.
     */
    "form-8582.1.part5.row_1_col_a_net_income": [
      41_266,
      { cite: `${FORM_8582}part-v::b01`, work: "Fund I box 1" },
    ],
    "form-8582.1.part5.row_1_col_c_unallowed_loss": [
      9212,
      {
        cite: "irs-8582-inst-2025::sec::part-v::b01",
        work: "Fund I's 2024 loss, all of it held back: no passive income that year",
      },
    ],
    "form-8582.1.part5.row_1_col_d_gain": [
      32_054,
      { cite: `${FORM_8582}part-v::b01`, work: "41,266 - 9,212 = 32,054" },
    ],
    "form-8582.1.part5.row_2_col_b_net_loss": [
      23_918,
      { cite: `${FORM_8582}part-v::b01`, work: "Fund II box 2" },
    ],
    "form-8582.1.part5.row_2_col_c_unallowed_loss": [
      59_635,
      {
        cite: "irs-8582-inst-2025::sec::part-v::b01",
        work: "Fund II: 12,905 left from 2023 + 46,730 of 2024 = 59,635",
      },
    ],
    "form-8582.1.part5.row_2_col_e_loss": [
      83_553,
      { cite: `${FORM_8582}part-v::b01`, work: "23,918 + 59,635 = 83,553" },
    ],
    "form-8582.0.line.2a_other_net_income": [
      41_266,
      { cite: `${FORM_8582}header::b01`, work: "Part V column (a)" },
    ],
    "form-8582.0.line.2b_other_net_loss": [
      23_918,
      { cite: `${FORM_8582}header::b01`, work: "Part V column (b)" },
    ],
    "form-8582.0.line.2c_other_prior_unallowed": [
      68_847,
      { cite: `${FORM_8582}header::b01`, work: "Part V column (c): 9,212 + 59,635 = 68,847" },
    ],
    "form-8582.0.line.2d_other_combined": [
      -51_499,
      { cite: `${FORM_8582}header::b01`, work: "41,266 - 23,918 - 68,847 = -51,499" },
    ],
    "form-8582.0.line.3_combined": [
      -51_499,
      { cite: `${FORM_8582}header::b02`, work: "line 2d alone. Part II is skipped" },
    ],
    "form-8582.0.line.10_income_lines_1a_2a": [
      41_266,
      { cite: `${FORM_8582}part-iii::b01`, work: "line 2a" },
    ],
    "form-8582.0.line.11_total_losses_allowed": [
      41_266,
      { cite: `${FORM_8582}part-iii::b01`, work: "0 + 41,266" },
    ],
    "form-8582.1.part7.row_1_col_a_loss": [
      83_553,
      {
        cite: "irs-8582-inst-2025::sec::part-vii-allocation-of-unallowed-losses::b01",
        work: "Fund II alone has an overall loss",
      },
    ],
    /* What Fund II carries to 2026. */
    "form-8582.1.part7.row_1_col_c_unallowed_loss": [
      51_499,
      {
        cite: "irs-8582-inst-2025::sec::part-vii-allocation-of-unallowed-losses::b02",
        work: "1.00 x 51,499 of line 3",
      },
    ],
    "form-8582.1.part8.row_1_col_c_allowed_loss": [
      32_054,
      {
        cite: "irs-8582-inst-2025::sec::part-viii-allowed-losses::b02",
        work: "83,553 - 51,499 = 32,054",
      },
    ],
    "schedule-e.1.line.28_row_a_col_g_passive_loss_allowed": [
      9212,
      {
        cite: "irs-8582-inst-2025::sec::parts-iv-and-v::b01",
        work: "Fund I has an overall gain, so all of its earlier loss counts",
      },
    ],
    "schedule-e.1.line.28_row_a_col_h_passive_income": [
      41_266,
      { cite: `${SCHEDULE_E}ii::b02`, work: "Fund I box 1" },
    ],
    "schedule-e.1.line.28_row_b_col_g_passive_loss_allowed": [
      32_054,
      { cite: `${SCHEDULE_E}ii::b02`, work: "Fund II, Form 8582 Part VIII column (c)" },
    ],
    "schedule-e.1.line.29a_totals_col_h": [
      41_266,
      { cite: `${SCHEDULE_E}ii::b02`, work: "row A alone" },
    ],
    "schedule-e.1.line.29b_totals_col_g": [
      41_266,
      { cite: `${SCHEDULE_E}ii::b02`, work: "9,212 + 32,054 = 41,266" },
    ],
    "schedule-e.1.line.30_add_income_columns": [
      41_266,
      { cite: `${SCHEDULE_E}ii::b02`, work: "41,266 + 0" },
    ],
    "schedule-e.1.line.31_add_loss_columns": [
      41_266,
      { cite: `${SCHEDULE_E}ii::b02`, work: "41,266 + 0 + 0" },
    ],
    /* The point of the family: the losses held back take all of the profit, and no more. */
    "schedule-e.1.line.32_total_partnership_s_corp_income": [
      0,
      { cite: `${SCHEDULE_E}ii::b02`, work: "41,266 - 41,266" },
    ],
    "schedule-e.1.line.41_total_income_or_loss": [
      0,
      { cite: `${SCHEDULE_E}v::b01`, work: "line 32 alone" },
    ],
    "schedule-1.0.line.5": [
      0,
      { cite: "irs-1040s1-face-2025::sec::face-part-i::b01", work: "Schedule E line 41" },
    ],

    "form-1040.line.9": [953_336, "taxcalc", "tenforty"], // 887,023 + 8,173 + 16,929 + 41,211
    "form-1040.line.11a": [953_336, "taxcalc", "tenforty", "policyengine"],
    "form-1040.line.11b": [953_336, "taxcalc", "tenforty", "policyengine"],

    /* The medical bills are under 7.5% of the income: line 4 is 0. */
    "schedule-a.0.line.1_medical_dental_expenses": [
      3413,
      { cite: `${SCHEDULE_A}1`, work: "as stated: 3,412.60" },
    ],
    "schedule-a.0.line.2_agi_from_1040": [
      953_336,
      { cite: `${SCHEDULE_A}1`, work: "Form 1040 line 11b" },
    ],
    "schedule-a.0.line.3_agi_multiplied": [
      71_500,
      "tenforty",
      { cite: `${SCHEDULE_A}1`, work: "953,336 x 7.5% = 71,500.20" },
    ],
    "schedule-a.0.line.5b_real_estate_taxes": [
      16_690,
      { cite: `${SCHEDULE_A}1`, work: "as stated: 16,690.37" },
    ],
    "schedule-a.0.line.5d_total_state_local_taxes": [
      16_690,
      "tenforty",
      { cite: `${SCHEDULE_A}1`, work: "line 5b alone" },
    ],
    /* The limit of 40,000 falls by 30% of the income over 500,000, but not under 10,000. */
    "schedule-a.0.line.5e_salt_cap": [
      10_000,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: "irs-1040sa-inst-2025::sec::interest-you-paid::b03",
        work: "40,000 - 30% x (953,336 - 500,000) = -96,000.80, so 10,000",
      },
    ],
    "schedule-a.0.line.7_total_taxes": [
      10_000,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 5e alone" },
    ],
    /*
     * A loan of 2021, so only 750,000 of it counts. First and last balance: 1,144,068.00 on
     * January 1 and 1,114,840.79 on December 31, twelve payments of 5,144.67 later.
     */
    "schedule-a.0.line.8a_mortgage_interest_form1098": [
      21_586,
      {
        cite: "irs-pub-936-2025::sec::part-ii-deductible-home-mortgage-interest::b01",
        work: "750,000 / 1,129,454.40 = 0.664; 32,508.83 x 0.664 = 21,585.86",
      },
    ],
    "schedule-a.0.line.8e_total_mortgage_interest_points": [
      21_586,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 8a alone" },
    ],
    "schedule-a.0.line.10_total_interest": [
      21_586,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 8e alone" },
    ],
    "schedule-a.0.line.11_gifts_cash_check": [
      22_987,
      {
        cite: `${K1}box-13-other-deductions::b01`,
        work: "22,800 stated + 187 of Fund I's box 13 code A",
      },
    ],
    "schedule-a.0.line.14_total_gifts": [22_987, "taxcalc", "tenforty", "policyengine"],
    "schedule-a.0.line.17_total_itemized_deductions": [
      54_573, // 10,000 + 21,586 + 22,987. The standard deduction is 31,500
      "taxcalc",
      "tenforty",
      "policyengine",
    ],
    "form-1040.line.12e": [54_573, "taxcalc", "tenforty", "policyengine"],

    /*
     * The business deduction. The part of Fund I's 2024 loss that was business income counts in
     * the year Form 8582 lets it through, as a loss of a separate business. Fund II's freed
     * loss is of net leases: no trade or business, so it takes nothing here.
     */
    "form-8995-a-schedule-c.0.line.1_col_a_qbi_a": [
      39_871,
      { cite: `${LOSS_NETTING}1`, work: "Fund I's statement, Corvane Dental Supply" },
    ],
    "form-8995-a-schedule-c.0.line.1_col_b_loss_netting_a": [
      8906,
      { cite: `${LOSS_NETTING}2`, work: "line 5, all of it to the one business" },
    ],
    "form-8995-a-schedule-c.0.line.1_col_c_adjusted_qbi_a": [
      30_965,
      { cite: `${LOSS_NETTING}1`, work: "39,871 - 8,906 = 30,965" },
    ],
    "form-8995-a-schedule-c.0.line.2_prior_year_carryforward": [
      8906,
      {
        cite: "irs-8995a-inst-2025::sec::line-2::b01",
        work: "8,906 of the 9,212 held back in 2024 was business income, and all of it is let through",
      },
    ],
    "form-8995-a-schedule-c.0.line.3_total_losses": [
      8906,
      { cite: `${LOSS_NETTING}1`, work: "line 2 alone" },
    ],
    "form-8995-a-schedule-c.0.line.4_total_income": [
      39_871,
      { cite: `${LOSS_NETTING}1`, work: "row A alone" },
    ],
    "form-8995-a-schedule-c.0.line.5_losses_netted": [
      8906,
      { cite: `${LOSS_NETTING}2`, work: "the smaller of 8,906 and 39,871" },
    ],
    "form-8995-a.0.line.2_a": [
      30_965,
      { cite: `${FORM_8995A}ii::b01`, work: "Schedule C line 1 column (c)" },
    ],
    "form-8995-a.0.line.3_a": [6193, { cite: `${FORM_8995A}ii::b01`, work: "30,965 x 20%" }],
    "form-8995-a.0.line.4_a": [
      11_386,
      { cite: `${FORM_8995A}ii::b01`, work: "Fund I's statement: W-2 wages" },
    ],
    "form-8995-a.0.line.5_a": [5693, { cite: `${FORM_8995A}ii::b01`, work: "11,386 x 50%" }],
    "form-8995-a.0.line.6_a": [
      2847,
      { cite: `${FORM_8995A}ii::b01`, work: "11,386 x 25% = 2,846.50" },
    ],
    "form-8995-a.0.line.7_a": [
      61_730,
      { cite: `${FORM_8995A}ii::b01`, work: "Fund I's statement: UBIA" },
    ],
    "form-8995-a.0.line.8_a": [
      1543,
      { cite: `${FORM_8995A}ii::b01`, work: "61,730 x 2.5% = 1,543.25" },
    ],
    "form-8995-a.0.line.9_a": [
      4390,
      { cite: `${FORM_8995A}ii::b01`, work: "2,847 + 1,543 = 4,390" },
    ],
    "form-8995-a.0.line.10_a": [
      5693,
      { cite: `${FORM_8995A}ii::b01`, work: "the greater of 5,693 and 4,390" },
    ],
    /* The wages decide. Over 494,600 of taxable income there is no phase-in (Part III). */
    "form-8995-a.0.line.11_a": [
      5693,
      { cite: `${FORM_8995A}ii::b01`, work: "the smaller of 6,193 and 5,693" },
    ],
    "form-8995-a.0.line.13_a": [5693, { cite: `${FORM_8995A}ii::b01`, work: "line 11" }],
    "form-8995-a.0.line.15_a": [5693, { cite: `${FORM_8995A}ii::b01`, work: "line 13 - 0" }],
    "form-8995-a.0.line.16": [5693, { cite: `${FORM_8995A}ii::b01`, work: "column A alone" }],
    "form-8995-a.1.line.27": [5693, { cite: `${FORM_8995A}iv::b01`, work: "line 16" }],
    "form-8995-a.1.line.28": [
      2376,
      {
        cite: `${FORM_8995A}iv::b01`,
        work: "the broker's box 5 and Fund II's statement: 318.44 + 2,058 = 2,376.44",
      },
    ],
    "form-8995-a.1.line.30": [2376, { cite: `${FORM_8995A}iv::b01`, work: "line 28 alone" }],
    "form-8995-a.1.line.31": [475, { cite: `${FORM_8995A}iv::b01`, work: "2,376 x 20% = 475.20" }],
    "form-8995-a.1.line.32": [6168, { cite: `${FORM_8995A}iv::b01`, work: "5,693 + 475 = 6,168" }],
    "form-8995-a.1.line.33": [
      898_763,
      { cite: `${FORM_8995A}iv::b01`, work: "953,336 - 54,573 = 898,763" },
    ],
    "form-8995-a.1.line.34": [
      52_708,
      {
        cite: "irs-8995a-inst-2025::sec::line-34::b01",
        work: "11,497 + the smaller of 41,265 and 41,211 = 52,708",
      },
    ],
    "form-8995-a.1.line.35": [
      846_055,
      { cite: `${FORM_8995A}iv::b01`, work: "898,763 - 52,708 = 846,055" },
    ],
    "form-8995-a.1.line.36": [
      169_211,
      { cite: `${FORM_8995A}iv::b01`, work: "846,055 x 20% = 169,211" },
    ],
    "form-8995-a.1.line.37": [
      6168,
      { cite: `${FORM_8995A}iv::b01`, work: "the smaller of 6,168 and 169,211" },
    ],
    "form-8995-a.1.line.39": [6168, { cite: `${FORM_8995A}iv::b02`, work: "6,168 + 0" }],
    "form-1040.line.13a": [
      6168,
      { cite: "irs-8995a-inst-2025::sec::line-39::b01", work: "Form 8995-A line 39" },
    ],

    "form-1040.line.14": [
      60_741,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "54,573 + 6,168 = 60,741" },
    ],
    "form-1040.line.15": [
      892_595,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "953,336 - 60,741 = 892,595" },
    ],
    /*
     * The worksheet for qualified dividends and gains: 11,497 + 41,211 = 52,708 at 20%, because
     * the other income is over 600,050. The rest is taxed by the row of the Tax Computation
     * Worksheet over $751,600. The calculator keeps the cents: 245,362.29, so 245,362 here,
     * and $1 less on lines 18, 22 and 24. The IRS rounding text allows both.
     */
    "form-1040.line.16": [
      245_363,
      "tenforty",
      {
        cite: `${INSTRUCTIONS}2025-tax-computation-worksheet-line-16::b02`,
        work: "839,887 x 37% - 75,937.50 = 234,820.69; 52,708 x 20% = 10,541.60; 234,821 + 10,542",
      },
    ],
    "form-1040.line.18": [
      245_363,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "line 16 alone" },
    ],

    /* Three children under 17, and an income that leaves nothing of the credit. */
    "schedule-8812.0.line.1_form_1040_line_11a": [
      953_336,
      { cite: `${SCHEDULE_8812}1`, work: "Form 1040 line 11a" },
    ],
    "schedule-8812.0.line.3_modified_agi": [
      953_336,
      { cite: `${SCHEDULE_8812}1`, work: "953,336 + 0" },
    ],
    "schedule-8812.0.line.4_qualifying_children_under_17": [
      3,
      { cite: `${SCHEDULE_8812}1`, work: "born in 2011, 2014 and 2017" },
    ],
    "schedule-8812.0.line.5_qualifying_children_times_2200": [
      6600,
      { cite: `${SCHEDULE_8812}1`, work: "3 x 2,200" },
    ],
    "schedule-8812.0.line.8_total_credit_before_limit": [
      6600,
      { cite: `${SCHEDULE_8812}1`, work: "6,600 + 0" },
    ],
    "schedule-8812.0.line.9_filing_status_threshold": [
      400_000,
      { cite: `${SCHEDULE_8812}1`, work: "married filing jointly" },
    ],
    "schedule-8812.0.line.10_excess_over_threshold": [
      554_000,
      { cite: `${SCHEDULE_8812}1`, work: "553,336, up to the next 1,000" },
    ],
    "schedule-8812.0.line.11_phaseout_amount": [
      27_700,
      { cite: `${SCHEDULE_8812}2`, work: "554,000 x 5%" },
    ],

    "schedule-3.0.line.1": [
      241,
      {
        cite: `${INSTRUCTIONS}specific-instructions-2::b01`,
        work: "Form 1099-DIV box 7: 241.17, not over 600",
      },
    ],
    "schedule-3.0.line.8": [
      241,
      "tenforty",
      { cite: "irs-1040s3-face-2025::sec::face-part-i::b02", work: "line 1 alone" },
    ],
    "form-1040.line.20": [241, "taxcalc", "tenforty"],
    "form-1040.line.21": [
      241,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "0 of the child credit + 241" },
    ],
    "form-1040.line.22": [
      245_122,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "245,363 - 241 = 245,122" },
    ],

    "form-8959.0.line.1_medicare_wages_tips": [
      918_023,
      { cite: `${FORM_8959}i::b01`, work: "box 5: 918,022.90" },
    ],
    "form-8959.0.line.4_total_medicare_wages": [
      918_023,
      { cite: `${FORM_8959}i::b01`, work: "line 1 alone" },
    ],
    "form-8959.0.line.5_filing_status_threshold_wages": [
      250_000,
      { cite: `${FORM_8959}i::b01`, work: "married filing jointly" },
    ],
    "form-8959.0.line.6_excess_medicare_wages": [
      668_023,
      { cite: `${FORM_8959}i::b01`, work: "918,023 - 250,000 = 668,023" },
    ],
    "form-8959.0.line.7_additional_medicare_tax_wages": [
      6012,
      { cite: `${FORM_8959}i::b01`, work: "668,023 x 0.9% = 6,012.21" },
    ],
    "form-8959.0.line.18_total_additional_medicare_tax": [6012, "taxcalc", "policyengine"],
    "form-8959.0.line.19_medicare_tax_withheld": [
      19_774,
      { cite: `${FORM_8959}v::b01`, work: "box 6: 19,773.54" },
    ],
    "form-8959.0.line.20_medicare_wages_from_line1": [
      918_023,
      { cite: `${FORM_8959}v::b01`, work: "line 1" },
    ],
    "form-8959.0.line.21_regular_medicare_tax_on_wages": [
      13_311,
      { cite: `${FORM_8959}v::b01`, work: "918,023 x 1.45% = 13,311.33" },
    ],
    /* With cents: 19,773.54 - 13,311.33 = 6,462.21. The form subtracts its own lines. */
    "form-8959.0.line.22_additional_medicare_tax_withholding_wages": [
      6463,
      { cite: `${FORM_8959}v::b01`, work: "19,774 - 13,311 = 6,463" },
    ],
    "form-8959.0.line.24_total_additional_medicare_tax_withholding": [
      6463,
      { cite: `${FORM_8959}v::b01`, work: "line 22 alone" },
    ],
    "schedule-2.0.line.11_additional_medicare_tax": [6012, "taxcalc", "policyengine"],

    "form-8960.0.line.1": [8173, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 2b" }],
    "form-8960.0.line.2": [16_929, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 3b" }],
    /* The funds are passive, so their net would count here. It is 0. */
    "form-8960.0.line.4a": [
      0,
      {
        cite: "irs-8960-inst-2025::sec::line-4a-income-from-trades-businesses::b01",
        work: "Schedule 1 line 5",
      },
    ],
    "form-8960.0.line.5a": [41_211, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 7a" }],
    "form-8960.0.line.5d": [41_211, { cite: `${FORM_8960}i::b01`, work: "line 5a alone" }],
    "form-8960.0.line.8": [
      66_313,
      { cite: `${FORM_8960}i::b01`, work: "8,173 + 16,929 + 0 + 41,211 = 66,313" },
    ],
    "form-8960.0.line.12": [
      66_313,
      { cite: `${FORM_8960}iii::b01`, work: "66,313 - 0: Florida has no income tax" },
    ],
    "form-8960.0.line.13": [953_336, { cite: `${FORM_8960}iii::b01`, work: "Form 1040 line 11a" }],
    "form-8960.0.line.14": [
      250_000,
      { cite: `${FORM_8960}iii::b01`, work: "married filing jointly" },
    ],
    "form-8960.0.line.15": [
      703_336,
      { cite: `${FORM_8960}iii::b01`, work: "953,336 - 250,000 = 703,336" },
    ],
    "form-8960.0.line.16": [
      66_313,
      { cite: `${FORM_8960}iii::b01`, work: "the smaller of 66,313 and 703,336" },
    ],
    "form-8960.0.line.17": [2520, "taxcalc", "policyengine"], // 66,313 x 3.8% = 2,519.89
    "schedule-2.0.line.12_net_investment_income_tax": [2520, "taxcalc", "policyengine"],
    "schedule-2.1.line.21_total_other_taxes": [8532, "taxcalc", "tenforty"], // 6,012 + 2,520
    "form-1040.line.23": [8532, "taxcalc", "tenforty"],
    "form-1040.line.24": [
      253_654,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "245,122 + 8,532 = 253,654" },
    ],

    "form-1040.line.25a": [
      181_145,
      { cite: `${INSTRUCTIONS}line-25a-form-s-w-2::b01`, work: "box 2: 181,144.91" },
    ],
    "form-1040.line.25c": [
      6463,
      { cite: `${INSTRUCTIONS}line-25c-other-forms::b01`, work: "Form 8959 line 24" },
    ],
    "form-1040.line.25d": [
      187_608,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "181,145 + 6,463 = 187,608" },
    ],
    /* She tells of the four payments when the year-over-year check asks. */
    "form-1040.line.26": [
      62_000,
      { cite: `${INSTRUCTIONS}line-26::b01`, work: "4 x 15,500 = 62,000" },
    ],
    "form-1040.line.33": [
      249_608,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "187,608 + 62,000 = 249,608" },
    ],
    /* The same with all cents kept: 253,653 - 249,607. The calculator mixes both and says 4,045. */
    "form-1040.line.37": [
      4046,
      "tenforty",
      { cite: `${FORM_1040}2::b03`, work: "253,654 - 249,608 = 4,046" },
    ],
  },
};
