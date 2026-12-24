import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the six documents and the answers, without the engine.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree. They were
 * given the firm's gifts, California's addition and Form 540-ES by hand, and none knows the
 * credit for the tax the firm paid.
 * { cite, work } is a hand calculation from the text it names. A line that adds or
 * subtracts other lines takes them in whole dollars, as the form prints them.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const SCHEDULE_A = "irs-1040sa-face-2025::sec::face-page-1::b0";
const SCHEDULE_E = "irs-1040se-face-2025::sec::face-part-";
const FORM_7203 = "irs-7203-face-2025::sec::face-part-";
const FORM_8960 = "irs-8960-face-2025::sec::face-part-";
const FORM_8995A = "irs-8995a-face-2025::sec::face-part-";
const FORM_540 = "ca-540-face-2025::sec::face-page-";
const SCHEDULE_CA = "ca-540-sched-ca-face-2025::sec::face-part-";
const FORM_3804CR = "ca-3804cr-face-2025::sec::face-part-";

/*
 * No effect on the tax: the federal limit is 10,000, and California's deduction is 24,316 either
 * way.
 */
const CENTS_IN_SCHEDULE_A =
  'The engine adds the lines of Schedule A with their cents: 24,367.64 + 9,970.82 + 438 is 34,776.46, so line 5d shows 34,776 under 24,368, 9,971 and 438, and Schedule CA takes that on. "Add lines 5a through 5c" (irs-1040sa-face-2025::sec::face-page-1::b01) takes those lines in whole dollars (AGENTS.md, "Whole-dollar rounding convention").';

export const expected: FamilyExpected = {
  /*
   * Schedule 1 and E: the firm's profit. Schedule 2 and Form 8960: investment income, and more
   * than $250,000 in all. Schedule 3: foreign tax under $600, taken without Form 1116.
   * Schedule A: the mortgage. Schedule B: interest and dividends over $1,500.
   * Form 8995-A: taxable income over the limit of Form 8995. No Schedule C (Form 8995-A): no loss.
   * Form 7203: the firm paid out money that was no dividend.
   * No Schedule D: nothing sold, no gain distributions. No Form 8959: nobody has over $200,000 of
   * Medicare wages, and both together stay under $250,000. No Form 7206: the college offers a plan.
   * No Form 6251: its line 7 (114,188) is under the regular tax.
   *
   * Form 540, and Schedule CA for the firm's higher California income and the state's own Schedule A
   * amounts. Form FTB 3804-CR: the credit for the tax the firm paid. No form FTB 5805: the
   * withholding and Form 540-ES cover the tax. No Schedule P (540): it is worked out, but attached
   * only for a tax, a third credit, a credit of Section A or C, or an adjustment, and there is none
   * (ca-540-sched-p-inst-2025::sec::b-who-must-file::b01).
   */
  files: [
    "form-1040",
    "schedule-1",
    "schedule-2",
    "schedule-3",
    "schedule-a",
    "schedule-b",
    "schedule-e",
    "form-7203",
    "form-8960",
    "form-8995-a",
    "form-540",
    "schedule-ca",
    "form-3804-cr",
  ],
  lines: {
    "form-1040.line.1a": [
      222_401,
      {
        cite: "irs-1040-inst-2025::sec::line-1a::b01",
        work: "186,614.36 + 35,786.20 = 222,400.56",
      },
    ],
    "form-1040.line.1z": [
      222_401,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "line 1a alone" },
    ],
    "form-1040.line.2b": [
      2899,
      {
        cite: "irs-1040-inst-2025::sec::line-2b::b01",
        work: "176.90 + 1,377.85 + box 4 of the K-1 1,344 = 2,898.75",
      },
    ],
    "form-1040.line.3a": [
      11_641,
      { cite: "irs-1040-inst-2025::sec::line-3a::b01", work: "box 1b: 11,640.72" },
    ],
    "form-1040.line.3b": [
      13_718,
      { cite: "irs-1040-inst-2025::sec::line-3b::b01", work: "box 1a: 13,718.35" },
    ],
    "schedule-b.0.line.2_total_interest": [
      2899,
      {
        cite: "irs-1040sb-face-2025::sec::face-part-i::b01",
        work: "Stonequay 177 + Copperline 1,378 + the firm 1,344 = 2,899",
      },
    ],
    "schedule-b.0.line.4_taxable_interest": [
      2899,
      { cite: "irs-1040sb-face-2025::sec::face-part-i::b01", work: "2,899 - 0 = 2,899" },
    ],
    "schedule-b.0.line.6_total_ordinary_dividends": [
      13_718,
      { cite: "irs-1040sb-face-2025::sec::face-part-ii::b01", work: "Stonequay alone: 13,718.35" },
    ],
    /*
     * Form 7203: income first, then the money paid out, then what nobody deducts, then the
     * gifts.
     */
    "form-7203.0.line.1_stock_basis_beginning": [
      320_406,
      {
        cite: "irs-7203-inst-2025::sec::line-1::b01",
        work: "his answer, and the 2024 papers: 255,301 + 413,809 + 1,502 - 346,000 - 2,106 - 2,100 = 320,406",
      },
    ],
    "form-7203.0.line.3a_ordinary_business_income": [
      441_125,
      { cite: `${FORM_7203}i::b01`, work: "box 1" },
    ],
    "form-7203.0.line.3d_interest_income": [1344, { cite: `${FORM_7203}i::b01`, work: "box 4" }],
    "form-7203.0.line.4_total_basis_increases": [
      442_469,
      { cite: `${FORM_7203}i::b01`, work: "441,125 + 1,344 = 442,469" },
    ],
    "form-7203.0.line.5_stock_basis_before_distributions": [
      762_875,
      { cite: `${FORM_7203}i::b01`, work: "320,406 + 442,469 = 762,875" },
    ],
    "form-7203.0.line.6_distributions": [
      372_000,
      {
        cite: `${FORM_7203}i::b01`,
        work: "box 16, code D: less than line 5, so none of it is a gain",
      },
    ],
    "form-7203.0.line.7_stock_basis_after_distributions": [
      390_875,
      { cite: `${FORM_7203}i::b01`, work: "762,875 - 372,000 = 390,875" },
    ],
    "form-7203.0.line.8a_nondeductible_expenses": [
      1918,
      { cite: `${FORM_7203}i::b01`, work: "box 16, code C" },
    ],
    "form-7203.0.line.9_total_basis_decreases": [
      1918,
      { cite: `${FORM_7203}i::b02`, work: "line 8a alone" },
    ],
    "form-7203.0.line.10_stock_basis_before_loss_items": [
      388_957,
      { cite: `${FORM_7203}i::b02`, work: "390,875 - 1,918 = 388,957" },
    ],
    "form-7203.1.line.42_charitable_contributions_col_a": [
      2400,
      { cite: `${FORM_7203}iii::b01`, work: "box 12, code A" },
    ],
    "form-7203.1.line.42_charitable_contributions_col_c": [
      2400,
      { cite: `${FORM_7203}iii::b01`, work: "all of it: line 10 is far more" },
    ],
    "form-7203.1.line.47_total_loss_col_a": [
      2400,
      { cite: `${FORM_7203}iii::b01`, work: "line 42 alone" },
    ],
    "form-7203.1.line.47_total_loss_col_c": [
      2400,
      { cite: `${FORM_7203}iii::b01`, work: "line 42 alone" },
    ],
    "form-7203.0.line.11_allowable_loss_deduction_items": [
      2400,
      { cite: `${FORM_7203}i::b02`, work: "line 47, column (c)" },
    ],
    "form-7203.0.line.14_total_loss_restoration_other": [
      2400,
      { cite: `${FORM_7203}i::b02`, work: "line 11 alone" },
    ],
    "form-7203.0.line.15_stock_basis_end": [
      386_557,
      { cite: `${FORM_7203}i::b02`, work: "388,957 - 2,400 = 386,557" },
    ],
    "schedule-e.1.line.28_row_a_col_k_nonpassive_income": [
      441_125,
      { cite: `${SCHEDULE_E}ii::b01`, work: "box 1: he works in the firm" },
    ],
    "schedule-e.1.line.29a_totals_col_k": [
      441_125,
      { cite: `${SCHEDULE_E}ii::b02`, work: "one row" },
    ],
    "schedule-e.1.line.30_add_income_columns": [
      441_125,
      { cite: `${SCHEDULE_E}ii::b02`, work: "0 + 441,125 = 441,125" },
    ],
    "schedule-e.1.line.32_total_partnership_s_corp_income": [
      441_125,
      { cite: `${SCHEDULE_E}ii::b02`, work: "441,125 - 0 = 441,125" },
    ],
    "schedule-e.1.line.41_total_income_or_loss": [
      441_125,
      { cite: `${SCHEDULE_E}v::b01`, work: "line 32 alone" },
    ],
    "schedule-1.0.line.5": [
      441_125,
      { cite: "irs-1040s1-face-2025::sec::face-part-i::b01", work: "Schedule E line 41" },
    ],
    "schedule-1.0.line.10": [
      441_125,
      "tenforty",
      { cite: "irs-1040s1-face-2025::sec::face-part-i::b02", work: "line 5 alone" },
    ],
    "form-1040.line.8": [
      441_125,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "Schedule 1 line 10" },
    ],
    "form-1040.line.9": [
      680_143,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "222,401 + 2,899 + 13,718 + 441,125 = 680,143" },
    ],
    "form-1040.line.11a": [
      680_143,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}1::b04`, work: "680,143 - 0 = 680,143" },
    ],
    "form-1040.line.11b": [
      680_143,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "line 11a" },
    ],
    /*
     * The premiums are no deduction on Schedule 1: his wife could join her college's plan
     * (irs-7206-inst-2025::sec::general-instructions::b09). They count here, under the floor.
     */
    "schedule-a.0.line.1_medical_dental_expenses": [
      26_405,
      {
        cite: `${SCHEDULE_A}1`,
        work: "the premiums in his pay 23,214.36 + dentists and pharmacies 3,190.50 = 26,404.86",
      },
    ],
    "schedule-a.0.line.2_agi_from_1040": [
      680_143,
      { cite: `${SCHEDULE_A}1`, work: "Form 1040 line 11b" },
    ],
    "schedule-a.0.line.3_agi_multiplied": [
      51_011,
      "tenforty",
      { cite: `${SCHEDULE_A}1`, work: "680,143 x 0.075 = 51,010.73, so none of the 26,405 counts" },
    ],
    "schedule-a.0.line.5a_state_local_income_or_sales_tax": [
      24_368,
      {
        cite: "irs-1040sa-inst-2025::sec::state-and-local-income-taxes::b01",
        work: "box 17 7,647.84 + 387.00, SDI 2,332.80, and Form 540-ES paid during 2025: 4,200 in January, 4,200 in April, 5,600 in June = 24,367.64",
      },
    ],
    "schedule-a.0.line.5b_real_estate_taxes": [
      9971,
      { cite: `${SCHEDULE_A}1`, work: "4,936.05 + 5,034.77 = 9,970.82" },
    ],
    "schedule-a.0.line.5c_personal_property_taxes": [
      438,
      { cite: `${SCHEDULE_A}1`, work: "his answer: 438" },
    ],
    "schedule-a.0.line.5d_total_state_local_taxes": [
      34_777,
      "tenforty",
      { cite: `${SCHEDULE_A}1`, work: "24,368 + 9,971 + 438 = 34,777" },
    ],
    "schedule-a.0.line.5e_salt_cap": [
      10_000,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: "irs-1040sa-inst-2025::sec::interest-you-paid::b03",
        work: "(680,143 - 500,000) x 0.30 = 54,043 is more than the limit of 40,000, so the least it can be: 10,000",
      },
    ],
    "schedule-a.0.line.7_total_taxes": [
      10_000,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 5e alone" },
    ],
    "schedule-a.0.line.8a_mortgage_interest_form1098": [
      15_801,
      { cite: `${SCHEDULE_A}2`, work: "box 1: 15,801.02, on a loan of 556,289 to buy the home" },
    ],
    "schedule-a.0.line.8e_total_mortgage_interest_points": [
      15_801,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 8a alone" },
    ],
    "schedule-a.0.line.10_total_interest": [
      15_801,
      "tenforty",
      { cite: `${SCHEDULE_A}2`, work: "line 8e alone" },
    ],
    "schedule-a.0.line.11_gifts_cash_check": [
      8650,
      {
        cite: "irs-1120sk1-inst-2025::sec::list-of-codes::b02",
        work: "6,250 of their own + box 12, code A, 2,400 = 8,650",
      },
    ],
    "schedule-a.0.line.14_total_gifts": [
      8650,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_A}3`, work: "line 11 alone" },
    ],
    "schedule-a.0.line.17_total_itemized_deductions": [
      34_451,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_A}3`, work: "10,000 + 15,801 + 8,650 = 34,451" },
    ],
    "form-1040.line.12e": [
      34_451,
      "taxcalc",
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "Schedule A line 17, over the standard 31,500" },
    ],
    /*
     * Form 8995-A: the income is over 494,600, so half of the firm's wages is the limit. It is
     * four times what 20% of the profit comes to.
     */
    "form-8995-a.0.line.2_a": [441_125, { cite: `${FORM_8995A}ii::b01`, work: "box 17, code V" }],
    "form-8995-a.0.line.3_a": [
      88_225,
      { cite: `${FORM_8995A}ii::b01`, work: "441,125 x 0.20 = 88,225" },
    ],
    "form-8995-a.0.line.4_a": [
      710_041,
      { cite: `${FORM_8995A}ii::b01`, work: "his share of the firm's wages" },
    ],
    "form-8995-a.0.line.5_a": [
      355_021,
      { cite: `${FORM_8995A}ii::b01`, work: "710,041 x 0.50 = 355,020.50" },
    ],
    "form-8995-a.0.line.6_a": [
      177_510,
      { cite: `${FORM_8995A}ii::b01`, work: "710,041 x 0.25 = 177,510.25" },
    ],
    "form-8995-a.0.line.7_a": [
      507_690,
      { cite: `${FORM_8995A}ii::b01`, work: "his share of the property" },
    ],
    "form-8995-a.0.line.8_a": [
      12_692,
      { cite: `${FORM_8995A}ii::b01`, work: "507,690 x 0.025 = 12,692.25" },
    ],
    "form-8995-a.0.line.9_a": [
      190_202,
      { cite: `${FORM_8995A}ii::b01`, work: "177,510 + 12,692 = 190,202" },
    ],
    "form-8995-a.0.line.10_a": [
      355_021,
      { cite: `${FORM_8995A}ii::b01`, work: "the greater of 355,021 and 190,202" },
    ],
    "form-8995-a.0.line.11_a": [
      88_225,
      { cite: `${FORM_8995A}ii::b01`, work: "the smaller of 88,225 and 355,021" },
    ],
    "form-8995-a.0.line.13_a": [
      88_225,
      { cite: `${FORM_8995A}ii::b01`, work: "line 11: Part III is not used over 494,600" },
    ],
    "form-8995-a.0.line.15_a": [
      88_225,
      { cite: `${FORM_8995A}ii::b01`, work: "88,225 - 0 = 88,225" },
    ],
    "form-8995-a.0.line.16": [88_225, { cite: `${FORM_8995A}ii::b01`, work: "one business" }],
    "form-8995-a.1.line.27": [88_225, { cite: `${FORM_8995A}iv::b01`, work: "line 16" }],
    "form-8995-a.1.line.28": [
      846,
      { cite: `${FORM_8995A}iv::b01`, work: "box 5 of the broker's form: 846.12" },
    ],
    "form-8995-a.1.line.30": [846, { cite: `${FORM_8995A}iv::b01`, work: "line 28 alone" }],
    "form-8995-a.1.line.31": [169, { cite: `${FORM_8995A}iv::b01`, work: "846 x 0.20 = 169.20" }],
    "form-8995-a.1.line.32": [
      88_394,
      { cite: `${FORM_8995A}iv::b01`, work: "88,225 + 169 = 88,394" },
    ],
    "form-8995-a.1.line.33": [
      645_692,
      { cite: `${FORM_8995A}iv::b01`, work: "680,143 - 34,451 = 645,692" },
    ],
    "form-8995-a.1.line.34": [
      11_641,
      { cite: `${FORM_8995A}iv::b01`, work: "the qualified dividends: no gain in 2025" },
    ],
    "form-8995-a.1.line.35": [
      634_051,
      { cite: `${FORM_8995A}iv::b01`, work: "645,692 - 11,641 = 634,051" },
    ],
    "form-8995-a.1.line.36": [
      126_810,
      { cite: `${FORM_8995A}iv::b01`, work: "634,051 x 0.20 = 126,810.20" },
    ],
    "form-8995-a.1.line.37": [
      88_394,
      { cite: `${FORM_8995A}iv::b01`, work: "the smaller of 88,394 and 126,810" },
    ],
    "form-8995-a.1.line.39": [88_394, { cite: `${FORM_8995A}iv::b02`, work: "line 37 alone" }],
    "form-1040.line.13a": [
      88_394,
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "Form 8995-A line 39" },
    ],
    "form-1040.line.14": [
      122_845,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "34,451 + 88,394 = 122,845" },
    ],
    "form-1040.line.15": [
      557_298,
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "680,143 - 122,845 = 557,298" },
    ],
    /*
     * Qualified Dividends and Capital Gain Tax Worksheet: the dividends of 11,641 at 15% (up to
     * 600,050), and 545,657 by the Tax Computation Worksheet. Each line in whole dollars; with
     * cents to the end it is 131,820.60, so the outside calculators have a dollar more here and
     * on lines 18, 22, 24 and 37.
     */
    "form-1040.line.16": [
      131_820,
      "tenforty",
      "policyengine",
      {
        cite: "irs-1040-inst-2025::sec::2025-tax-computation-worksheet-line-16::b02",
        work: "545,657 x 0.35 - 60,905.50 = 130,074.45, 130,074; 11,641 x 0.15 = 1,746.15, 1,746; together 131,820",
      },
    ],
    "form-1040.line.18": [
      131_820,
      "tenforty",
      "policyengine",
      { cite: `${FORM_1040}2::b01`, work: "line 16 alone" },
    ],
    "schedule-3.0.line.1": [
      72,
      {
        cite: "irs-1040-inst-2025::sec::specific-instructions-2::b01",
        work: "box 7: 71.55, under 600 and all of it on a Form 1099",
      },
    ],
    "schedule-3.0.line.8": [
      72,
      "tenforty",
      { cite: "irs-1040s3-face-2025::sec::face-part-i::b02", work: "line 1 alone" },
    ],
    "form-1040.line.20": [
      72,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "Schedule 3 line 8" },
    ],
    "form-1040.line.21": [
      72,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "0 + 72 = 72" },
    ],
    "form-1040.line.22": [
      131_748,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "131,820 - 72 = 131,748" },
    ],
    /*
     * Form 8960: the firm's profit goes in on line 4a and comes out again on line 4b, because he
     * works in it.
     */
    "form-8960.0.line.1": [
      2899,
      { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 2b, the firm's interest too" },
    ],
    "form-8960.0.line.2": [13_718, { cite: `${FORM_8960}i::b01`, work: "Form 1040 line 3b" }],
    "form-8960.0.line.4a": [
      441_125,
      {
        cite: "irs-8960-inst-2025::sec::line-4a-income-from-trades-businesses::b01",
        work: "Schedule 1 line 5",
      },
    ],
    "form-8960.0.line.4b": [
      -441_125,
      {
        cite: "irs-8960-inst-2025::sec::line-4a-income-from-trades-businesses::b01",
        work: "all of it is nonpassive",
      },
    ],
    "form-8960.0.line.8": [
      16_617,
      { cite: `${FORM_8960}i::b01`, work: "2,899 + 13,718 + 0 = 16,617" },
    ],
    "form-8960.0.line.12": [16_617, { cite: `${FORM_8960}iii::b01`, work: "16,617 - 0 = 16,617" }],
    "form-8960.0.line.13": [680_143, { cite: `${FORM_8960}iii::b01`, work: "Form 1040 line 11b" }],
    "form-8960.0.line.14": [
      250_000,
      { cite: `${FORM_8960}iii::b01`, work: "married filing jointly" },
    ],
    "form-8960.0.line.15": [
      430_143,
      { cite: `${FORM_8960}iii::b01`, work: "680,143 - 250,000 = 430,143" },
    ],
    "form-8960.0.line.16": [
      16_617,
      { cite: `${FORM_8960}iii::b01`, work: "the smaller of 16,617 and 430,143" },
    ],
    "form-8960.0.line.17": [
      631,
      "taxcalc",
      "policyengine",
      { cite: `${FORM_8960}iii::b01`, work: "16,617 x 0.038 = 631.45" },
    ],
    "schedule-2.0.line.12_net_investment_income_tax": [
      631,
      "taxcalc",
      "policyengine",
      { cite: "irs-1040s2-face-2025::sec::face-part-ii::b01", work: "Form 8960 line 17" },
    ],
    "schedule-2.1.line.21_total_other_taxes": [
      631,
      "taxcalc",
      "tenforty",
      { cite: "irs-1040s2-face-2025::sec::face-part-ii-2::b02", work: "line 12 alone" },
    ],
    "form-1040.line.23": [
      631,
      "taxcalc",
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "Schedule 2 line 21" },
    ],
    "form-1040.line.24": [
      132_379,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "131,748 + 631 = 132,379" },
    ],
    "form-1040.line.25a": [
      21_772,
      {
        cite: "irs-1040-inst-2025::sec::line-25a-form-s-w-2::b01",
        work: "19,176.00 + 2,595.60 = 21,771.60",
      },
    ],
    "form-1040.line.25d": [
      21_772,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 25a alone" },
    ],
    "form-1040.line.26": [
      110_560,
      { cite: `${FORM_1040}2::b02`, work: "4 x 27,500 + 560 left over from 2024 = 110,560" },
    ],
    "form-1040.line.33": [
      132_332,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "21,772 + 110,560 = 132,332" },
    ],
    /* No Form 2210: less than $1,000 is owed. */
    "form-1040.line.37": [
      47,
      "tenforty",
      { cite: `${FORM_1040}2::b03`, work: "132,379 - 132,332 = 47" },
    ],
    /*
     * Schedule CA, Part I: California takes none of the firm's three deductions for its own two
     * taxes and faster depreciation.
     */
    "schedule-ca.0.line.1a_federal": [
      222_401,
      { cite: `${SCHEDULE_CA}i::b01`, work: "Form 1040 line 1a" },
    ],
    "schedule-ca.0.line.1z_federal": [
      222_401,
      "tenforty",
      { cite: `${SCHEDULE_CA}i::b01`, work: "line 1a alone" },
    ],
    "schedule-ca.0.line.2b_federal": [
      2899,
      { cite: `${SCHEDULE_CA}i::b01`, work: "Form 1040 line 2b" },
    ],
    "schedule-ca.0.line.3b_federal": [
      13_718,
      { cite: `${SCHEDULE_CA}i::b01`, work: "Form 1040 line 3b" },
    ],
    "schedule-ca.0.line.b5_federal": [
      441_125,
      { cite: `${SCHEDULE_CA}i::b02`, work: "Schedule 1 line 5" },
    ],
    "schedule-ca.0.line.b5_additions": [
      62_781,
      {
        cite: `${SCHEDULE_CA}i::b02`,
        work: "the California page of the K-1 503,906 - 441,125 = 62,781, which is 46,988 + 7,579 + 8,214",
      },
    ],
    "schedule-ca.2.line.b10_federal": [
      680_143,
      "tenforty",
      { cite: `${SCHEDULE_CA}i::b05`, work: "222,401 + 2,899 + 13,718 + 441,125 = 680,143" },
    ],
    "schedule-ca.2.line.b10_additions": [
      62_781,
      { cite: `${SCHEDULE_CA}i::b05`, work: "line 5 alone" },
    ],
    "schedule-ca.3.line.c27_federal": [
      680_143,
      "tenforty",
      { cite: `${SCHEDULE_CA}i::b08`, work: "680,143 - 0 = 680,143" },
    ],
    "schedule-ca.3.line.c27_additions": [
      62_781,
      "tenforty",
      { cite: `${SCHEDULE_CA}i::b08`, work: "62,781 - 0 = 62,781" },
    ],
    /*
     * Part II: no state income tax and no SDI, but the property tax and the vehicle fee without
     * the federal limit.
     */
    "schedule-ca.4.page2.taxes_5a_federal": [
      24_368,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 5a" },
    ],
    "schedule-ca.4.page2.taxes_5a_subtractions": [
      24_368,
      {
        cite: "ca-540-sched-ca-inst-2025::sec::line-5a-state-and-local-taxes::b01",
        work: "all of it: withheld, SDI and Form 540-ES",
      },
    ],
    "schedule-ca.4.page2.taxes_5b_federal": [
      9971,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 5b" },
    ],
    "schedule-ca.4.page2.taxes_5c_federal": [
      438,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 5c" },
    ],
    "schedule-ca.4.page2.taxes_5d_federal": [
      34_777,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii::b01`, work: "24,368 + 9,971 + 438 = 34,777" },
    ],
    "schedule-ca.4.page2.taxes_5e_federal": [
      10_000,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 5e" },
    ],
    "schedule-ca.4.page2.taxes_5e_subtractions": [
      24_368,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5a, column B" },
    ],
    "schedule-ca.4.page2.taxes_5e_additions": [
      24_777,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "34,777 - 10,000 = 24,777" },
    ],
    "schedule-ca.4.page2.taxes_7_federal": [
      10_000,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5e alone" },
    ],
    "schedule-ca.4.page2.taxes_7_subtractions": [
      24_368,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5e alone" },
    ],
    "schedule-ca.4.page2.taxes_7_additions": [
      24_777,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 5e alone" },
    ],
    "schedule-ca.4.page2.interest_8a_federal": [
      15_801,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "Schedule A line 8a" },
    ],
    "schedule-ca.4.page2.interest_8e_federal": [
      15_801,
      { cite: `${SCHEDULE_CA}ii::b01`, work: "line 8a alone" },
    ],
    "schedule-ca.4.page2.interest_10_federal": [
      15_801,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii::b02`, work: "line 8e alone" },
    ],
    "schedule-ca.5.page2.charity_11_federal": [
      8650,
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "Schedule A line 11" },
    ],
    "schedule-ca.5.page2.charity_14_federal": [
      8650,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "line 11 alone" },
    ],
    "schedule-ca.5.page2.total_itemized_17_federal": [
      34_451,
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "10,000 + 15,801 + 8,650 = 34,451" },
    ],
    "schedule-ca.5.page2.total_itemized_17_subtractions": [
      24_368,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "line 7 alone" },
    ],
    "schedule-ca.5.page2.total_itemized_17_additions": [
      24_777,
      { cite: `${SCHEDULE_CA}ii-2::b01`, work: "line 7 alone" },
    ],
    "schedule-ca.5.page2.total_itemized_18_combined": [
      34_860,
      "tenforty",
      {
        cite: `${SCHEDULE_CA}ii-2::b01`,
        work: "34,451 - 24,368 + 24,777 = 34,860, which is 9,971 + 438 + 15,801 + 8,650",
      },
    ],
    "schedule-ca.5.page2.total_itemized_26": [
      34_860,
      "tenforty",
      { cite: `${SCHEDULE_CA}ii-2::b02`, work: "line 18 alone: no job expenses" },
    ],
    "schedule-ca.5.page2.total_itemized_28": [
      34_860,
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_CA}ii-2::b02`, work: "34,860 + 0 = 34,860" },
    ],
    "schedule-ca.5.page2.total_itemized_29": [
      24_316,
      "tenforty",
      "policyengine",
      {
        cite: "ca-540-sched-ca-inst-2025::sec::itemized-deductions-worksheet::b01",
        work: "(680,143 - 504,411) x 0.06 = 10,543.92, less than 34,860 x 0.80 = 27,888; 34,860 - 10,544 = 24,316",
      },
    ],
    "schedule-ca.5.page2.total_itemized_30_standard_or_itemized": [
      24_316,
      "tenforty",
      "policyengine",
      { cite: `${SCHEDULE_CA}ii-2::b02`, work: "over the standard 11,412" },
    ],
    "form-540.line.7_personal_exemption_count": [
      2,
      { cite: `${FORM_540}1::b02`, work: "married filing jointly: 2" },
    ],
    "form-540.line.7_personal_exemption_amount": [
      306,
      "tenforty",
      { cite: `${FORM_540}1::b02`, work: "2 x 153 = 306" },
    ],
    "form-540.line.11_total_exemption_amount": [
      306,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "line 7 alone" },
    ],
    "form-540.line.12_state_wages": [
      222_401,
      {
        cite: "ca-540-inst-2025::sec::line-12-state-wages::b01",
        work: "box 16: 186,614.36 + 35,786.20 = 222,400.56",
      },
    ],
    "form-540.line.13_federal_agi": [
      680_143,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b01`, work: "Form 1040 line 11b" },
    ],
    "form-540.line.15_ca_agi_before_additions": [
      680_143,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "680,143 - 0 = 680,143" },
    ],
    "form-540.line.16_ca_adjustments_additions": [
      62_781,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "Schedule CA Part I line 27, column C" },
    ],
    "form-540.line.17_ca_agi": [
      742_924,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "680,143 + 62,781 = 742,924" },
    ],
    "form-540.line.18_deductions": [
      24_316,
      "tenforty",
      "policyengine",
      { cite: `${FORM_540}2::b01`, work: "Schedule CA Part II line 30" },
    ],
    "form-540.line.19_taxable_income": [
      718_608,
      "tenforty",
      { cite: `${FORM_540}2::b01`, work: "742,924 - 24,316 = 718,608" },
    ],
    "form-540.line.31_tax_amount": [
      59_708,
      "tenforty",
      {
        cite: "ca-540nr-booklet-2025::sec::schedule-x::b01",
        work: "Schedule Y: 6,403.94 + 9.3% of (718,608 - 145,448) = 6,403.94 + 53,303.88 = 59,707.82",
      },
    ],
    "form-540.line.32_exemption_credits": [
      0,
      {
        cite: "ca-540-inst-2025::sec::agi-limitation-worksheet::b01",
        work: "175,732 / 2,500 = 70.3, up to 71; 71 x 6 x 2 = 852 is more than the 306",
      },
    ],
    "form-540.line.33_tax_after_exemption_credits": [
      59_708,
      "tenforty",
      { cite: `${FORM_540}2::b02`, work: "59,708 - 0 = 59,708" },
    ],
    "form-540.line.35_total_tax_after_credits": [
      59_708,
      "tenforty",
      { cite: `${FORM_540}2::b02`, work: "line 33 alone" },
    ],
    /*
     * The credit for the tax the firm paid. It comes last and can take the tax below the
     * tentative minimum tax, 47,939, so all of it is used (ca-3804cr-
     * inst-2025::sec::e-limitations::b01).
     */
    "form-3804-cr.0.part1.1a_electing_pte_col_c": [
      46_988,
      {
        cite: `${FORM_3804CR}i::b01`,
        work: "line 13d of the California page: 9.3% of (503,906 + 1,344) = 46,988.25",
      },
    ],
    "form-3804-cr.0.part1.2_total_pte_elective_tax_credit": [
      46_988,
      { cite: `${FORM_3804CR}i::b01`, work: "one firm" },
    ],
    "form-3804-cr.0.part2.1_total_credit_from_ptes": [
      46_988,
      { cite: `${FORM_3804CR}ii::b01`, work: "Part I line 2" },
    ],
    "form-3804-cr.0.part2.3_total_available_credit": [
      46_988,
      {
        cite: `${FORM_3804CR}ii::b01`,
        work: "46,988 + 0: all of the 2024 credit was used, 65,106 of tax",
      },
    ],
    "form-3804-cr.0.part2.4_credit_claimed_current_year": [
      46_988,
      {
        cite: "ca-3804cr-inst-2025::sec::line-4-credit-claimed::b01",
        work: "less than the tax of 59,708",
      },
    ],
    "form-3804-cr.0.part2.5_credit_carryover_future_years": [
      0,
      { cite: `${FORM_3804CR}ii::b01`, work: "46,988 - 46,988 = 0" },
    ],
    "form-540.line.43_credit_amount": [
      46_988,
      {
        cite: "ca-540-sched-p-inst-2025::sec::how-to-claim-your-credits::b01",
        work: "code 242, form FTB 3804-CR",
      },
    ],
    "form-540.line.47_total_credits": [
      46_988,
      { cite: `${FORM_540}3::b01`, work: "line 43 alone" },
    ],
    "form-540.line.48_tax_after_credits": [
      12_720,
      { cite: `${FORM_540}3::b01`, work: "59,708 - 46,988 = 12,720" },
    ],
    "form-540.line.64_total_tax": [
      12_720,
      {
        cite: `${FORM_540}3::b01`,
        work: "line 48 alone: the tentative minimum tax is under line 31, and line 19 is under a million",
      },
    ],
    "form-540.line.71_ca_income_tax_withheld": [
      8035,
      {
        cite: "ca-540-inst-2025::sec::line-71-california-income-tax-withheld::b01",
        work: "box 17: 7,647.84 + 387.00 = 8,034.84",
      },
    ],
    "form-540.line.72_ca_estimated_tax_payments": [
      14_000,
      {
        cite: "ca-540-inst-2025::sec::line-72-2025-california-estimated-tax-and-other-payments::b01",
        work: "for 2025: 4,200 in April, 5,600 in June, 4,200 in January 2026",
      },
    ],
    "form-540.line.78_total_payments": [
      22_035,
      "tenforty",
      { cite: `${FORM_540}3::b01`, work: "8,035 + 14,000 = 22,035" },
    ],
    "form-540.line.91_use_tax": [64, { cite: `${FORM_540}3::b01`, work: "their answer" }],
    "form-540.line.93_payments_balance": [
      21_971,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "22,035 - 64 = 21,971" },
    ],
    "form-540.line.95_payments_after_isr_penalty": [
      21_971,
      "tenforty",
      { cite: `${FORM_540}3::b02`, work: "21,971 - 0: covered all year" },
    ],
    "form-540.line.97_overpaid_tax": [
      9251,
      { cite: `${FORM_540}3::b02`, work: "21,971 - 12,720 = 9,251" },
    ],
    "form-540.line.99_overpaid_tax_available": [
      9251,
      { cite: `${FORM_540}4::b01`, work: "nothing applied to 2026" },
    ],
    "form-540.line.115_refund_or_no_amount_due": [
      9251,
      { cite: `${FORM_540}5::b01`, work: "all of line 99 is refunded" },
    ],
  },
  engineErrors: {
    "schedule-a.0.line.5d_total_state_local_taxes": CENTS_IN_SCHEDULE_A,
    "schedule-ca.4.page2.taxes_5d_federal": CENTS_IN_SCHEDULE_A,
    "schedule-ca.4.page2.taxes_5e_additions": CENTS_IN_SCHEDULE_A,
    "schedule-ca.4.page2.taxes_7_additions": CENTS_IN_SCHEDULE_A,
    "schedule-ca.5.page2.total_itemized_17_additions": CENTS_IN_SCHEDULE_A,
  },
};
