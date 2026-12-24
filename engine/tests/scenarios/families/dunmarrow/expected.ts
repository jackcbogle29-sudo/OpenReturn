import type { FamilyExpected } from "../family.js";

/*
 * Worked out from the five documents, the books and the answers, without the engine. The SEP-IRA of
 * $27,500, told when he is asked, is in.
 * "taxcalc", "tenforty" and "policyengine" are outside calculators that agree; the profit, the SEP and
 * the health premiums were given to them.
 * { cite, work } is a hand calculation from the text it names.
 */
const FORM_1040 = "irs-1040-face-2025::sec::face-page-";
const INSTRUCTIONS = "irs-1040-inst-2025::sec::";
const SCHEDULE_1 = "irs-1040s1-face-2025::sec::face-part-";
const SCHEDULE_2 = "irs-1040s2-face-2025::sec::face-part-";
const SCHEDULE_C = "irs-1040sc-face-2025::sec::face-part-";
const SCHEDULE_C_INSTRUCTIONS = "irs-1040sc-inst-2025::sec::";
const SCHEDULE_SE = "irs-1040sse-face-2025::sec::face-part-i::";
const FORM_4562 = "irs-4562-face-2025::sec::face-part-";
const FORM_4562_INSTRUCTIONS = "irs-4562-inst-2025::sec::";
const FORM_8829 = "irs-8829-face-2025::sec::face-part-";
const FORM_8995 = "irs-8995-face-2025::sec::face-page-1::";

const MILES_LEFT_OUT =
  'The return says nothing about the car. With a Form 4562 on file, Part IV of Schedule C is rightly blank, and the miles belong in Part V of Form 4562: "Complete Form 4562, Part V, if ... you are required to file Form 4562 for any other reason" (irs-1040sc-inst-2025::sec::line-9::b04); at the standard mileage rate, lines 24a and 24b, columns (a) to (c) of Section A and all of Section B (irs-4562-face-2025::sec::face-part-v::b01). No amount of tax changes. src/federal/4562/QUESTIONS.md knows of it.';

export const expected: FamilyExpected = {
  /*
   * Form 1040: income over the filing threshold. Schedule C: the business. Schedule SE: a profit of
   * $400 or more. Form 8829: a home office by actual expenses. Form 4562: property placed in service
   * in 2025 and a section 179 deduction; so the car's miles go in its Part V, and Part IV of Schedule C
   * stays blank. Schedule 1: the profit, half of the self-employment tax, the health insurance and the
   * SEP. Schedule 2: the self-employment tax. Form 8995: taxable income before the deduction is
   * $102,814, under $197,300, so a consultant's income counts in full and Form 8995-A is not needed.
   * No Schedule B: interest of $1,500 or less. No Form 8959: earnings under $200,000. No Form 7206: one
   * business, no long-term care policy, so the worksheet of line 17 does. No Form 2210: each payment of
   * $8,140 is more than a quarter of the 2024 tax of $32,534. No state return in Nevada.
   */
  files: [
    "form-1040",
    "schedule-1",
    "schedule-2",
    "schedule-c",
    "schedule-se",
    "form-4562",
    "form-8829",
    "form-8995",
  ],
  lines: {
    "schedule-c.0.line.1": [
      210_930,
      {
        cite: `${SCHEDULE_C_INSTRUCTIONS}line-1::b01`,
        work: "the books: 96,400.00 + 61,250.00 + 52,830.00 + 450.00; the third Form 1099-NEC, 48,330.00, is money of the Form 1099-K",
      },
    ],
    "schedule-c.0.line.3": [
      210_930,
      { cite: `${SCHEDULE_C}i::b01`, work: "line 1; nothing given back" },
    ],
    "schedule-c.0.line.5": [
      210_930,
      { cite: `${SCHEDULE_C}i::b01`, work: "line 3; he sells no goods" },
    ],
    "schedule-c.0.line.7": [
      210_930,
      { cite: `${SCHEDULE_C}i::b01`, work: "line 5; no other income" },
    ],
    "schedule-c.0.line.9": [
      6849,
      {
        cite: `${SCHEDULE_C_INSTRUCTIONS}line-9::b01`,
        work: "9,480 miles x 0.70 = 6,636.00, + 212.50 of parking and tolls = 6,848.50",
      },
    ],
    "schedule-c.0.line.13": [
      14_569,
      { cite: `${SCHEDULE_C_INSTRUCTIONS}line-13::b01`, work: "Form 4562, line 22" },
    ],
    "schedule-c.0.line.15": [
      3180,
      { cite: `${SCHEDULE_C_INSTRUCTIONS}line-15::b01`, work: "3,180.00, the books" },
    ],
    "schedule-c.0.line.17": [
      1450,
      { cite: `${SCHEDULE_C_INSTRUCTIONS}line-17::b01`, work: "1,450.00, the books" },
    ],
    "schedule-c.0.line.18": [
      1126,
      { cite: `${SCHEDULE_C_INSTRUCTIONS}line-18::b01`, work: "1,126.40, the books" },
    ],
    "schedule-c.0.line.22": [
      842,
      { cite: `${SCHEDULE_C_INSTRUCTIONS}line-22::b01`, work: "842.15, the books" },
    ],
    "schedule-c.0.line.23": [
      700,
      { cite: `${SCHEDULE_C_INSTRUCTIONS}line-23::b01`, work: "700.00, the books" },
    ],
    "schedule-c.0.line.24a": [
      4319,
      { cite: `${SCHEDULE_C_INSTRUCTIONS}line-24a::b01`, work: "4,318.60, the books" },
    ],
    "schedule-c.0.line.24b": [
      611,
      { cite: `${SCHEDULE_C_INSTRUCTIONS}line-24b::b01`, work: "50% of 1,222.70 = 611.35" },
    ],
    "schedule-c.1.line.48": [
      8592,
      {
        cite: `${SCHEDULE_C}v::b01`,
        work: "4,500.00 of laboratory bills + 2,988.00 of software + 1,104.00 of telephone",
      },
    ],
    "schedule-c.0.line.27b": [8592, { cite: `${SCHEDULE_C}ii::b01`, work: "line 48" }],
    "schedule-c.0.line.28": [
      42_238,
      {
        cite: `${SCHEDULE_C}ii::b01`,
        work: "6,849 + 14,569 + 3,180 + 1,450 + 1,126 + 842 + 700 + 4,319 + 611 + 8,592",
      },
    ],
    "schedule-c.0.line.29": [168_692, { cite: `${SCHEDULE_C}ii::b01`, work: "210,930 - 42,238" }],
    "schedule-c.0.line.30": [4995, { cite: `${SCHEDULE_C}ii::b02`, work: "Form 8829, line 36" }],
    "schedule-c.0.line.31": [
      163_697,
      { cite: `${SCHEDULE_C}ii::b02`, work: "168,692 - 4,995; with all cents 163,697.77" },
    ],

    "form-4562.0.line.1_maximum_amount": [
      14_200,
      {
        cite: `${FORM_4562_INSTRUCTIONS}line-3::b01`,
        work: "Worksheet 1, line 3: the smaller of the year's cost, 14,200, or 2,500,000",
      },
    ],
    "form-4562.0.line.2_total_cost_section_179_property": [
      14_200,
      {
        cite: `${FORM_4562_INSTRUCTIONS}line-2::b01`,
        work: "all of the year's section 179 property, elected or not: the receiver 11,840 + the desk and shelves 2,360",
      },
    ],
    "form-4562.0.line.3_threshold_cost": [
      4_000_000,
      { cite: `${FORM_4562_INSTRUCTIONS}line-3::b01`, work: "4,000,000 for 2025" },
    ],
    "form-4562.0.line.5_dollar_limitation": [
      14_200,
      { cite: `${FORM_4562}i::b01`, work: "line 1; line 2 is under line 3" },
    ],
    "form-4562.0.line.6_row1_cost": [
      2360,
      { cite: `${FORM_4562_INSTRUCTIONS}line-6::b01`, work: "the desk and shelves, 2,360.00" },
    ],
    "form-4562.0.line.6_row1_elected_cost": [
      2360,
      { cite: `${FORM_4562_INSTRUCTIONS}line-6::b01`, work: "all of the cost" },
    ],
    "form-4562.0.line.8_total_elected_cost": [
      2360,
      { cite: `${FORM_4562}i::b01`, work: "line 6, column (c); no listed property" },
    ],
    "form-4562.0.line.9_tentative_deduction": [
      2360,
      { cite: `${FORM_4562}i::b01`, work: "2,360 is less than 14,200" },
    ],
    "form-4562.0.line.11_business_income_limitation": [
      14_200,
      {
        cite: `${FORM_4562_INSTRUCTIONS}line-11::b01`,
        work: "line 5; less than the profit without the desk, 163,697.77 + 2,360.00 = 166,057.77",
      },
    ],
    "form-4562.0.line.12_section_179_expense_deduction": [
      2360,
      { cite: `${FORM_4562}i::b01`, work: "line 9, less than line 11" },
    ],
    "form-4562.0.line.14_special_depreciation_allowance": [
      11_840,
      {
        cite: `${FORM_4562_INSTRUCTIONS}line-14::b02`,
        work: "the receiver, acquired after January 19, 2025: 100% of 11,840.00",
      },
    ],
    "form-4562.0.line.17_macrs_prior_years": [
      369,
      {
        cite: `${FORM_4562_INSTRUCTIONS}table-a-general-depreciation-system::b01`,
        work: "samplers of 2023, 5-year property, third year: 9,600.00 less 80% = 1,920.00, x 19.20% = 368.64",
      },
    ],
    "form-4562.1.line.22_total": [
      14_569,
      { cite: `${FORM_4562}iv::b01`, work: "2,360 + 11,840 + 369" },
    ],
    "form-4562.1.line.30_vehicle1_business_miles": [
      9480,
      { cite: `${FORM_4562_INSTRUCTIONS}section-b-2::b01`, work: "his log: 9,480 miles" },
    ],
    "form-4562.1.line.32_vehicle1_personal_miles": [
      5215,
      { cite: `${FORM_4562_INSTRUCTIONS}section-b-2::b01`, work: "5,215 miles; no commuting" },
    ],
    "form-4562.1.line.33_vehicle1_total_miles": [
      14_695,
      { cite: `${FORM_4562}v::b02`, work: "9,480 + 0 + 5,215" },
    ],

    "form-8829.0.line.1_business_area": [
      240,
      { cite: `${FORM_8829}i::b01`, work: "one room, 240 square feet" },
    ],
    "form-8829.0.line.2_total_home_area": [
      1920,
      { cite: `${FORM_8829}i::b01`, work: "1,920 square feet" },
    ],
    "form-8829.0.line.8_tentative_profit": [
      168_692,
      {
        cite: "irs-8829-inst-2025::sec::part-ii::b01",
        work: "Schedule C, line 29: all of the income comes from the work at home",
      },
    ],
    "form-8829.0.line.15_limit_after_line_14": [
      168_692,
      { cite: `${FORM_8829}ii::b01`, work: "line 8; he rents, so lines 9 to 14 are 0" },
    ],
    "form-8829.0.line.18_insurance_col_b": [
      312,
      { cite: "irs-8829-inst-2025::sec::part-ii::b03", work: "312.00, the whole home" },
    ],
    "form-8829.0.line.19_rent_col_b": [
      31_800,
      { cite: "irs-8829-inst-2025::sec::part-ii::b03", work: "12 x 2,650.00" },
    ],
    "form-8829.0.line.20_repairs_maintenance_col_a": [
      485,
      { cite: "irs-8829-inst-2025::sec::part-ii::b03", work: "485.00 on the office alone" },
    ],
    "form-8829.0.line.21_utilities_col_b": [
      3965,
      { cite: "irs-8829-inst-2025::sec::part-ii::b03", work: "3,964.72, the whole home" },
    ],
    "form-8829.0.line.23_total_lines_16_22_col_a": [
      485,
      { cite: `${FORM_8829}ii::b01`, work: "line 20" },
    ],
    "form-8829.0.line.23_total_lines_16_22_col_b": [
      36_077,
      { cite: `${FORM_8829}ii::b01`, work: "312 + 31,800 + 3,965" },
    ],
    "form-8829.0.line.24_indirect_operating_share": [
      4510,
      { cite: `${FORM_8829}ii::b01`, work: "240 / 1,920 = 12.5% of 36,077 = 4,509.63" },
    ],
    "form-8829.0.line.26_total_operating_expenses": [
      4995,
      { cite: `${FORM_8829}ii::b01`, work: "485 + 4,510" },
    ],
    "form-8829.0.line.27_allowable_operating_expenses": [
      4995,
      { cite: `${FORM_8829}ii::b01`, work: "less than line 15" },
    ],
    "form-8829.0.line.34_total_lines_14_27_33": [
      4995,
      { cite: `${FORM_8829}ii::b02`, work: "line 27 alone" },
    ],
    "form-8829.0.line.36_allowable_expenses": [
      4995,
      { cite: `${FORM_8829}ii::b02`, work: "line 34; no casualty" },
    ],

    "schedule-se.0.line.2": [163_697, { cite: `${SCHEDULE_SE}b01`, work: "Schedule C, line 31" }],
    "schedule-se.0.line.3": [
      163_697,
      "tenforty",
      { cite: `${SCHEDULE_SE}b01`, work: "line 2 alone" },
    ],
    "schedule-se.0.line.4a": [
      151_174,
      "tenforty",
      { cite: `${SCHEDULE_SE}b02`, work: "163,697 x 0.9235 = 151,174.18" },
    ],
    "schedule-se.0.line.4c": [
      151_174,
      "tenforty",
      { cite: `${SCHEDULE_SE}b02`, work: "line 4a alone" },
    ],
    "schedule-se.0.line.6": [
      151_174,
      "tenforty",
      { cite: `${SCHEDULE_SE}b02`, work: "line 4c alone" },
    ],
    "schedule-se.0.line.9": [
      176_100,
      "tenforty",
      { cite: `${SCHEDULE_SE}b03`, work: "176,100; he has no wages" },
    ],
    "schedule-se.0.line.10": [
      18_746,
      "tenforty",
      { cite: `${SCHEDULE_SE}b03`, work: "151,174 x 0.124 = 18,745.58" },
    ],
    "schedule-se.0.line.11": [
      4384,
      "tenforty",
      { cite: `${SCHEDULE_SE}b03`, work: "151,174 x 0.029 = 4,384.05" },
    ],
    "schedule-se.0.line.12": [23_130, "taxcalc", "tenforty"], // 18,746 + 4,384
    "schedule-se.0.line.13": [11_565, "taxcalc", "tenforty"], // 23,130 x 0.50
    "schedule-2.0.line.4_self_employment_tax": [23_130, "taxcalc", "tenforty", "policyengine"], // Schedule SE, line 12
    "schedule-2.1.line.21_total_other_taxes": [23_130, "taxcalc", "tenforty"], // line 4 alone

    "schedule-1.0.line.3": [163_697, { cite: `${SCHEDULE_1}i::b01`, work: "Schedule C, line 31" }],
    "schedule-1.0.line.10": [
      163_697,
      "tenforty",
      { cite: `${SCHEDULE_1}i::b01`, work: "line 3 alone" },
    ],
    "schedule-1.1.line.15": [11_565, "taxcalc", "tenforty", "policyengine"], // Schedule SE, line 13
    "schedule-1.1.line.16": [
      27_500,
      {
        cite: "irs-pub-560-2025::sec::deduction-limit-for-self-employed::b01",
        work: "27,500 is allowed: at most 25% / 1.25 = 20% of 163,697 - 11,565 = 30,426",
      },
    ],
    "schedule-1.1.line.17": [
      7349,
      {
        cite: `${INSTRUCTIONS}line-17::b04`,
        work: "12 x 612.40 = 7,348.80; less than 163,697 - 11,565 - 27,500 = 124,632",
      },
    ],
    "schedule-1.1.line.26": [46_414, "taxcalc", "tenforty"], // 11,565 + 27,500 + 7,349

    "form-1040.line.2b": [
      1281,
      { cite: `${INSTRUCTIONS}line-2b::b01`, work: "1,281.34, one Form 1099-INT" },
    ],
    "form-1040.line.8": [
      163_697,
      "tenforty",
      { cite: `${FORM_1040}1::b04`, work: "Schedule 1, line 10" },
    ],
    "form-1040.line.9": [164_978, "taxcalc", "tenforty"], // 1,281 + 163,697
    "form-1040.line.10": [46_414, "taxcalc", "tenforty"], // Schedule 1, line 26
    "form-1040.line.11a": [118_564, "taxcalc", "tenforty", "policyengine"], // 164,978 - 46,414
    "form-1040.line.11b": [118_564, "taxcalc", "tenforty", "policyengine"], // line 11a
    "form-1040.line.12e": [15_750, "taxcalc", "tenforty", "policyengine"], // single: 15,750

    "form-8995.0.line.1i_c": [
      117_283,
      {
        cite: "irs-8995-inst-2025::sec::determining-your-qualified-business::b01",
        work: "163,697 less half of the self-employment tax 11,565, the health premiums 7,349 and the SEP 27,500",
      },
    ],
    "form-8995.0.line.2": [117_283, { cite: `${FORM_8995}b01`, work: "line 1i alone" }],
    "form-8995.0.line.4": [
      117_283,
      { cite: `${FORM_8995}b02`, work: "line 2; no loss carried in" },
    ],
    "form-8995.0.line.5": [23_457, { cite: `${FORM_8995}b02`, work: "117,283 x 20% = 23,456.60" }],
    "form-8995.0.line.10": [23_457, { cite: `${FORM_8995}b02`, work: "line 5; no REIT dividends" }],
    "form-8995.0.line.11": [
      102_814,
      { cite: "irs-8995-inst-2025::sec::line-11::b01", work: "118,564 - 15,750" },
    ],
    "form-8995.0.line.13": [102_814, { cite: `${FORM_8995}b02`, work: "line 11; no capital gain" }],
    "form-8995.0.line.14": [20_563, { cite: `${FORM_8995}b02`, work: "102,814 x 20% = 20,562.80" }],
    "form-8995.0.line.15": [
      20_563,
      { cite: `${FORM_8995}b02`, work: "20,563 is less than 23,457" },
    ],

    "form-1040.line.13a": [20_563, "taxcalc", "policyengine"], // Form 8995, line 15
    "form-1040.line.14": [
      36_313,
      "tenforty",
      { cite: `${FORM_1040}2::b01`, work: "15,750 + 20,563" },
    ],
    "form-1040.line.15": [82_251, "taxcalc", "tenforty", "policyengine"], // 118,564 - 36,313
    "form-1040.line.16": [
      13_015,
      "taxcalc",
      "tenforty",
      "policyengine",
      {
        cite: `${INSTRUCTIONS}assemble-your::b67`,
        work: "Tax Table, 82,250 to 82,300, single: 13,015",
      },
    ],
    "form-1040.line.18": [13_015, "taxcalc", "tenforty", "policyengine"], // line 16 alone
    "form-1040.line.22": [13_015, "taxcalc", "tenforty"], // line 18; no credit
    "form-1040.line.23": [23_130, "taxcalc", "tenforty"], // Schedule 2, line 21
    "form-1040.line.24": [36_145, "taxcalc", "tenforty"], // 13,015 + 23,130
    "form-1040.line.26": [32_560, { cite: `${INSTRUCTIONS}line-26::b01`, work: "4 x 8,140.00" }],
    "form-1040.line.33": [
      32_560,
      "tenforty",
      { cite: `${FORM_1040}2::b02`, work: "line 26 alone" },
    ],
    "form-1040.line.37": [
      3585,
      "tenforty",
      { cite: `${FORM_1040}2::b03`, work: "36,145 - 32,560" },
    ],
  },
  engineErrors: {
    "form-4562.1.line.30_vehicle1_business_miles": MILES_LEFT_OUT,
    "form-4562.1.line.32_vehicle1_personal_miles": MILES_LEFT_OUT,
    "form-4562.1.line.33_vehicle1_total_miles": MILES_LEFT_OUT,
  },
};
