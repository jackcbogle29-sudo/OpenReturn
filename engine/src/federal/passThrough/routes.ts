/*
 * The route table of layer 5 (README.md): which line each item type of each
 * K-1 form goes to. ROUTES is the whole list of items that have a line today;
 * routing.ts applies it after the loss limits and reports every other item.
 */

import type { K1Form } from "../../facts/index.js";
import type { ItemType } from "./itemTypes.js";

/*
 * The lines an item can reach. A route names its destination; a destination
 * the engine does not fill yet returns unsupported there, naming the entity,
 * so the rest of the return still computes.
 * - interest_list: one more payer row on Schedule B line 1, and Form 1040 line 2b;
 * - dividend_list: one more payer row on Schedule B line 5, and Form 1040 line 3b;
 * - qualified_dividends: Form 1040 line 3a, and the tax worksheet that reads it;
 * - schedule_d_line_5, schedule_d_line_12: net short-term and long-term gain;
 * - schedule_d_line_5_carryover, schedule_d_line_12_carryover: an ended trust's
 *   unused capital loss, on the same two lines. Apart from the gains, because
 *   the two worksheets take the long-term one on a line of its own and
 *   California's goes on Schedule D (540) line 6, not line 2;
 * - schedule_d_line_18, schedule_d_line_19: the 28% rate gain and unrecaptured
 *   section 1250 gain worksheets;
 * - schedule_e_part_i: royalties and their deductions, a Schedule E Part I column
 *   of the K-1's own, lines 4 and 19 (royalties.ts);
 * - schedule_e_part_ii: Schedule E line 28 columns (g) to (i) and (k);
 * - schedule_e_part_iii: Schedule E line 33 column (d) or (f);
 * - qbi: the section 199A statement on Form 8995 or 8995-A;
 * - schedule_a_line_11: a cash charitable contribution, with the return's own
 *   cash gifts (another kind of contribution is unsupported there);
 * - schedule_a_line_16: a beneficiary's estate tax deduction, and an expense of
 *   a partnership or an S corporation that line 16 lists;
 * - schedule_a_excess_deductions: an ended trust's itemized deductions, each on
 *   the Schedule A line its statement names (schedule-a/trustDeductions.ts);
 * - form_1040_line_2a: tax-exempt interest;
 * - form_1040_line_25c: backup withholding, with a copy of the K-1 attached;
 * - form_1040_line_26: estimated tax a trust paid for the beneficiary, which
 *   Form 2210 counts on January 15, 2026 (2210/payments.ts);
 * - form_4797_line_2: a net section 1231 gain or loss, a line 2 row of its own
 *   (4797/k1Section1231.ts);
 * - form_4952_line_1: investment interest expense (4952/k1Items.ts); the part of
 *   a fund that trades goes on from line 8 to Schedule E;
 * - form_4952_line_4a: a K-1's investment income or a trust's net investment
 *   income, for the part that line 4a does not have yet (4952/otherIncome.ts);
 * - form_4952_line_5: investment expenses, less the ones nobody can deduct and
 *   the ones line 5 has as a royalty's;
 * - form_6781_line_1: a net gain or loss from section 1256 contracts, one row
 *   for each K-1 (6781/resolveInfo.ts);
 * - form_4684_line_34: a net gain from involuntary conversions, column (c) of
 *   Section B Part II (4684/k1Conversions.ts); a net loss is a gap (routing.ts);
 * - form_4797_line_10: an ordinary gain or loss (4797/k1Gains.ts);
 * - schedule_1_line_8c, schedule_1_line_8z: canceled debt, and portfolio income
 *   that has no line of its own (schedule-1/k1Income.ts);
 * - schedule_1_line_17: a partner's health insurance, through Form 7206
 *   (7206/plans.ts); the owner's plan fact gives the amount;
 * - form_7203: an item that only moves the shareholder's basis (Form 7203);
 * - partner_basis: an item that only moves the partner's basis (the Partner's
 *   Basis Worksheet, partnerBasis.ts);
 * - schedule_3_line_1: the foreign tax credit: a trust K-1 is one more Form 1116
 *   source (1116/sources.ts); a partner's or a shareholder's sources are the rows
 *   of Schedule K-3, not this item (1116/k3Sources.ts);
 * - schedule_3_line_13a: the tax a RIC or REIT paid on undistributed capital
 *   gains (schedule-3/resolvePartTwo.ts);
 * - form_8960_line_7: the beneficiary's net investment income adjustment, on
 *   Form 8960 lines 7 and 13; a partnership's or an S corporation's net
 *   investment income statement is a gap there (8960/modifications.ts);
 * - form_8611_line_8: a recapture of the low-income housing credit, one Form
 *   8611 for each K-1 code (federal/8611/resolveInfo.ts);
 * - form_3800: a general business credit, on its Form 3800 Part III line by the
 *   item's detail (federal/3800/k1Credits.ts); a credit that needs its source
 *   form or the entity's statement is unsupported on that line;
 * - form_8990: a section 163(j) amount for Form 8990 Schedule A or B
 *   (section163j.ts); none is deducted this year, and an amount treated as
 *   paid makes the K-1 unsupported on Schedule E (treatedAsPaidReason);
 * - form_6251: a trust's box 12 alternative minimum tax item; Form 6251 reads it
 *   by its code (federal/6251/resolveInfo.ts): code A on line 2j, codes B to F
 *   in Part III, codes G to I on the line the trust's statement names, code J
 *   for the 2026 Form 8801;
 * - schedule_1_line_24k: a trust's excess deductions on termination that are
 *   section 67(e) expenses (box 11 code A), an adjustment to income;
 * - schedule_se: a partner's net earnings from self-employment on Schedule SE
 *   line 1a or 2, and the gross nonfarm income its nonfarm optional method
 *   reads (schedule-se/partnerships.ts);
 * - schedule_e_line_42: gross farming or fishing income, an item of information
 *   on Schedule E line 42 (schedule-e/farmRental.ts); Schedule SE's farm
 *   optional method reads it too;
 * - no_line: an item the instructions say needs no entry on the return, with
 *   an amount or a statement.
 */
export type Route =
  | "interest_list"
  | "dividend_list"
  | "qualified_dividends"
  | "schedule_d_line_5"
  | "schedule_d_line_12"
  | "schedule_d_line_5_carryover"
  | "schedule_d_line_12_carryover"
  | "schedule_d_line_18"
  | "schedule_d_line_19"
  | "schedule_e_part_i"
  | "schedule_e_part_ii"
  | "schedule_e_part_iii"
  | "qbi"
  | "schedule_a_line_11"
  | "schedule_a_line_16"
  | "schedule_a_excess_deductions"
  | "form_1040_line_2a"
  | "form_1040_line_25c"
  | "form_1040_line_26"
  | "form_4797_line_2"
  | "form_4952_line_1"
  | "form_4952_line_4a"
  | "form_4952_line_5"
  | "form_6781_line_1"
  | "form_4684_line_34"
  | "form_4797_line_10"
  | "schedule_1_line_8c"
  | "schedule_1_line_8z"
  | "schedule_1_line_17"
  | "form_7203"
  | "partner_basis"
  | "schedule_3_line_1"
  | "schedule_3_line_13a"
  | "form_8960_line_7"
  | "form_8611_line_8"
  | "form_3800"
  | "form_8990"
  | "form_6251"
  | "schedule_1_line_24k"
  | "schedule_se"
  | "schedule_e_line_42"
  | "no_line";

type RouteTable = Partial<Record<ItemType, Route>>;

/* The comment over each entry is the corpus block that sends the item there. */
const ROUTES_BY_FORM: Readonly<Record<Exclude<K1Form, "8865">, RouteTable>> = {
  "1120-S": {
    // irs-1120sk1-inst-2025::sec::box-17-other-information::b16: "as an item of information, on Schedule E ... line 42"
    gross_farming_fishing_income: "schedule_e_line_42",
    // irs-1120sk1-inst-2025::sec::income-loss::b01
    ordinary_business_income: "schedule_e_part_ii",
    // irs-1120sk1-inst-2025::sec::box-2-net-rental-real-estate-income-loss::b02
    net_rental_real_estate_income: "schedule_e_part_ii",
    // irs-1120sk1-inst-2025::sec::box-3-other-net-rental-income-loss::b01
    other_net_rental_income: "schedule_e_part_ii",
    // irs-1120sk1-inst-2025::sec::box-4-interest-income::b01
    interest: "interest_list",
    // irs-1120sk1-inst-2025::sec::box-5a-ordinary-dividends::b01
    ordinary_dividends: "dividend_list",
    // irs-1120sk1-inst-2025::sec::box-5b-qualified-dividends::b01
    qualified_dividends: "qualified_dividends",
    // irs-1120sk1-inst-2025::sec::box-6-royalties::b01: "on Schedule E (Form 1040), line 4"
    royalties: "schedule_e_part_i",
    // irs-1120sk1-inst-2025::sec::box-12-other-deductions::b09: code I, "on Schedule E (Form 1040), line 19"
    royalty_deduction: "schedule_e_part_i",
    // irs-1120sk1-inst-2025::sec::box-7-net-short-term-capital-gain-loss::b01
    net_short_term_capital_gain: "schedule_d_line_5",
    // irs-1120sk1-inst-2025::sec::box-8a-net-long-term-capital-gain-loss::b01
    net_long_term_capital_gain: "schedule_d_line_12",
    // irs-1120sk1-inst-2025::sec::box-8b-collectibles-28-gain-loss::b01: line 4 of the 28% Rate Gain Worksheet
    collectibles_gain: "schedule_d_line_18",
    // irs-1120sk1-inst-2025::sec::box-8c-unrecaptured-section-1250-gain::b01: the worksheet's line 5
    unrecaptured_section_1250_gain: "schedule_d_line_19",
    // irs-1120sk1-inst-2025::sec::box-9-net-section-1231-gain-loss::b02: "in column (g) of Form 4797 ... line 2"
    net_section_1231_gain: "form_4797_line_2",
    // irs-1120sk1-inst-2025::sec::box-12-other-deductions::b06: code A on Schedule A line 11
    charitable_contribution: "schedule_a_line_11",
    // irs-1120sk1-inst-2025::sec::box-16-items-affecting-shareholder-basis::b01: code A on Form 1040 line 2a
    tax_exempt_interest: "form_1040_line_2a",
    // the same block: codes B, C and D change basis only, never income
    other_tax_exempt_income: "form_7203",
    nondeductible_expenses: "form_7203",
    distribution: "form_7203",
    // irs-1120sk1-inst-2025::sec::box-16-items-affecting-shareholder-basis::b02: code E, Form 7203 Part II; a gain stops the K-1 (basis.ts)
    loan_repayment: "form_7203",
    // irs-1120sk1-inst-2025::sec::box-16-items-affecting-shareholder-basis::b02: code F; Form 1116 reads Schedule K-3 instead
    foreign_tax_paid: "schedule_3_line_1",
    // irs-1120sk1-inst-2025::sec::box-17-other-information::b11
    section_199a_information: "qbi",
    // irs-1120sk1-inst-2025::sec::box-17-other-information::b16: used to figure Form 8990, no line of its own.
    gross_receipts_448c: "no_line",
    // irs-1120sk1-inst-2025::sec::box-17-other-information::b16: code AJ, for Form 461; no line of its own.
    information_only: "no_line",
    // irs-1120sk1-inst-2025::sec::box-17-other-information::b09, ::b10: code U, "to determine your net investment income tax"
    net_investment_income: "form_8960_line_7",
    // irs-1120sk1-inst-2025::sec::box-17-other-information::b15: codes AA and AB, Form 8990 Schedule B
    excess_taxable_income: "form_8990",
    excess_business_interest_income: "form_8990",
    // irs-1120sk1-inst-2025::sec::box-17-other-information::b02: codes E and F, "For details, see Form 8611"
    low_income_housing_recapture_42j5: "form_8611_line_8",
    low_income_housing_recapture: "form_8611_line_8",
    // irs-1120sk1-inst-2025::sec::report-on-form-7207-advanced-manufacturing::b03 to ::b05: "Form 3800, Part III, line …"
    business_credit: "form_3800",
    // irs-1120sk1-inst-2025::sec::box-13-credits::b05: code H, "Report these taxes on Schedule 3 (Form 1040) ... line 13a"
    undistributed_capital_gains_credit: "schedule_3_line_13a",
    // irs-1120sk1-inst-2025::sec::box-13-credits::b06: code O, "the total you enter on Form 1040 or 1040-SR, line 25c"
    backup_withholding: "form_1040_line_25c",
    // irs-1120sk1-inst-2025::sec::box-10-other-income-loss::b01: code B, "columns (b)(i), (b)(ii), and (c) of Form 4684 ... line 34"
    involuntary_conversion_gain: "form_4684_line_34",
    // irs-1120sk1-inst-2025::sec::box-10-other-income-loss::b02: code C, "Report this amount on Form 6781"
    section_1256_gain: "form_6781_line_1",
    // irs-1120sk1-inst-2025::sec::box-12-other-deductions::b08: code H, "Report this amount on Form 4952, line 1"
    investment_interest_expense: "form_4952_line_1",
    // irs-1120sk1-inst-2025::sec::box-17-other-information::b01: codes A and B, "Form 4952, line 4a" and "line 5"
    investment_income: "form_4952_line_4a",
    investment_expenses: "form_4952_line_5",
    // irs-1120sk1-inst-2025::sec::box-15-alternative-minimum-tax-amt-items::b02: "to prepare your Form 6251"
    amt_item: "form_6251",
    /*
     * The kinds of a statement (statementItems.ts): decision passThrough-5;
     * irs-1040-inst-2025::sec::line-8z::b01; irs-1120sk1-inst-2025::sec::box-12-other-deductions::b11;
     * a deduction that no individual takes has no line.
     */
    trading_income: "schedule_e_part_ii",
    other_portfolio_income: "schedule_1_line_8z",
    listed_itemized_deduction: "schedule_a_line_16",
    nondeductible_portfolio_deduction: "no_line",
  },
  "1065": {
    // irs-1065k1-inst-2025::sec::income-loss::b01, ::b02: column (h), (k), (g) or (i) by participation
    ordinary_business_income: "schedule_e_part_ii",
    // irs-1065k1-inst-2025::sec::box-2-net-rental-real-estate-income-loss::b01, ::b02
    net_rental_real_estate_income: "schedule_e_part_ii",
    // irs-1065k1-inst-2025::sec::box-3-other-net-rental-income-loss::b01, ::b02
    other_net_rental_income: "schedule_e_part_ii",
    // irs-1065k1-inst-2025::sec::box-4a-guaranteed-payments-for-services::b01: column (k)
    guaranteed_payment_services: "schedule_e_part_ii",
    // irs-1065k1-inst-2025::sec::box-4b-guaranteed-payments-for-capital::b01: column (k)
    guaranteed_payment_capital: "schedule_e_part_ii",
    // irs-1065k1-inst-2025::sec::box-4c-total-guaranteed-payments::b01: the total of 4a and 4b
    guaranteed_payments_total: "schedule_e_part_ii",
    // irs-1065k1-inst-2025::sec::box-5-interest-income::b01
    interest: "interest_list",
    // irs-1065k1-inst-2025::sec::box-6a-ordinary-dividends::b01
    ordinary_dividends: "dividend_list",
    // irs-1065k1-inst-2025::sec::box-6b-qualified-dividends::b01
    qualified_dividends: "qualified_dividends",
    // irs-1065k1-inst-2025::sec::box-7-royalties::b01: "on Schedule E (Form 1040), line 4"
    royalties: "schedule_e_part_i",
    // irs-1065k1-inst-2025::sec::box-13-other-deductions::b09: code I, "on Schedule E (Form 1040), line 19"
    royalty_deduction: "schedule_e_part_i",
    // irs-1065k1-inst-2025::sec::box-8-net-short-term-capital-gain-loss::b01
    net_short_term_capital_gain: "schedule_d_line_5",
    // irs-1065k1-inst-2025::sec::box-9a-net-long-term-capital-gain-loss::b01
    net_long_term_capital_gain: "schedule_d_line_12",
    // irs-1065k1-inst-2025::sec::box-9b-collectibles-28-gain-loss::b01
    collectibles_gain: "schedule_d_line_18",
    // irs-1065k1-inst-2025::sec::box-9c-unrecaptured-section-1250-gain::b01
    unrecaptured_section_1250_gain: "schedule_d_line_19",
    // irs-1065k1-inst-2025::sec::box-10-net-section-1231-gain-loss::b01: "in column (g) of Form 4797, line 2"
    net_section_1231_gain: "form_4797_line_2",
    // irs-1065k1-inst-2025::sec::box-13-other-deductions::b01: code A on Schedule A line 11
    charitable_contribution: "schedule_a_line_11",
    // irs-1065k1-inst-2025::sec::box-18-tax-exempt-income-and::b01: code A on Form 1040 line 2a
    tax_exempt_interest: "form_1040_line_2a",
    // the same block: codes B and C change basis only (the worksheet's lines 4l and 12)
    other_tax_exempt_income: "partner_basis",
    nondeductible_expenses: "partner_basis",
    // irs-1065k1-inst-2025::sec::box-19-distributions::b01: the worksheet's line 8
    distribution: "partner_basis",
    // irs-1065k1-inst-2025::sec::box-20-other-information::b15
    section_199a_information: "qbi",
    // irs-1065k1-inst-2025::sec::box-21-foreign-taxes-paid-or::b01; the credit reads Schedule K-3 (QUESTIONS.md item 22)
    foreign_tax_paid: "schedule_3_line_1",
    // irs-1065k1-inst-2025::sec::part-xiii::b02, ::b03: the partner's share for the section 448(c) test.
    gross_receipts_448c: "no_line",
    // irs-1065k1-inst-2025::sec::box-6c-dividend-equivalents::b01, and each box 20 row's block in partnershipBoxes.ts
    information_only: "no_line",
    // irs-1065k1-inst-2025::sec::box-20-other-information::b14, ::b15: code Y, "to determine your NIIT"
    net_investment_income: "form_8960_line_7",
    // irs-1065k1-inst-2025::sec::box-13-other-deductions::b11 (code K), ::part-xiii::b02 (codes AE, AF): Form 8990 Schedule A
    excess_business_interest_expense: "form_8990",
    excess_taxable_income: "form_8990",
    excess_business_interest_income: "form_8990",
    // irs-1065k1-inst-2025::sec::box-20-other-information::b02: codes F and G, "For details, see Form 8611"
    low_income_housing_recapture_42j5: "form_8611_line_8",
    low_income_housing_recapture: "form_8611_line_8",
    // irs-1040sse-face-2025::sec::face-part-i::b01: box 14 code A on line 1a (farm partnerships) or line 2
    self_employment_earnings: "schedule_se",
    // irs-1065k1-inst-2025::sec::box-14-self-employment-earnings::b02: code B "on Schedule E (Form 1040), line 42"
    gross_farming_fishing_income: "schedule_e_line_42",
    // the same block and ::b03: code C, the nonfarm optional method on Schedule SE Part II
    gross_nonfarm_income: "schedule_se",
    // irs-1065k1-inst-2025::sec::box-15-credits::b01: "report this credit directly in Form 3800, Part III"
    business_credit: "form_3800",
    // irs-1065k1-inst-2025::sec::box-15-credits::b04: code H, "Report these taxes on Schedule 3 (Form 1040), Part II, line 13a"
    undistributed_capital_gains_credit: "schedule_3_line_13a",
    // irs-1065k1-inst-2025::sec::box-15-credits::b07: code O, "the total you enter on Form 1040 or 1040-SR, line 25c"
    backup_withholding: "form_1040_line_25c",
    // irs-1065k1-inst-2025::sec::box-11-other-income-loss::b01: code B, "columns (b)(i), (b)(ii), and (c) of Form 4684, line 34"
    involuntary_conversion_gain: "form_4684_line_34",
    // irs-1065k1-inst-2025::sec::box-11-other-income-loss::b02: code C, "Report this amount on Form 6781"
    section_1256_gain: "form_6781_line_1",
    // the same block: code E, "included in your gross income (Schedule 1 (Form 1040), line 8c)"
    cancellation_of_debt: "schedule_1_line_8c",
    // irs-1065k1-inst-2025::sec::box-11-other-income-loss::b05 (code L), ::b13 (code R): "Form 4797, Part II, line 10"
    form_4797_ordinary_gain: "form_4797_line_10",
    // irs-1065k1-inst-2025::sec::box-13-other-deductions::b12: code M, "On Schedule 1 (Form 1040), line 17"
    medical_insurance: "schedule_1_line_17",
    // irs-1065k1-inst-2025::sec::box-13-other-deductions::b08: code H, "Include this amount on Form 4952, line 1"
    investment_interest_expense: "form_4952_line_1",
    // irs-1065k1-inst-2025::sec::box-20-other-information::b01: codes A and B, "Form 4952, Part II, line 4a" and "line 5"
    investment_income: "form_4952_line_4a",
    investment_expenses: "form_4952_line_5",
    // irs-1065k1-inst-2025::sec::box-17-alternative-minimum-tax::b01: "to prepare your Form 6251"
    amt_item: "form_6251",
    /*
     * The kinds of a statement (statementItems.ts): decision passThrough-5;
     * irs-1040-inst-2025::sec::line-8z::b01; irs-1065k1-inst-2025::sec::box-13-other-deductions::b11.
     */
    trading_income: "schedule_e_part_ii",
    other_portfolio_income: "schedule_1_line_8z",
    listed_itemized_deduction: "schedule_a_line_16",
    // irs-1065k1-inst-2025::sec::box-13-other-deductions::b18: code AE, "formerly deductible"; no line
    nondeductible_portfolio_deduction: "no_line",
  },
  "1041": {
    // irs-1041k1-inst-2025::sec::box-14-other-information::b02: "on Schedule E ... line 42"
    gross_farming_fishing_income: "schedule_e_line_42",
    // irs-1041k1-inst-2025::sec::box-1-interest-income::b01
    interest: "interest_list",
    // irs-1041k1-inst-2025::sec::box-2a-ordinary-dividends::b01
    ordinary_dividends: "dividend_list",
    // irs-1041k1-inst-2025::sec::box-2b-qualified-dividends::b01
    qualified_dividends: "qualified_dividends",
    // irs-1041k1-inst-2025::sec::boxes-3-and-4a-net-short-term-and-net::b01
    net_short_term_capital_gain: "schedule_d_line_5",
    // irs-1041k1-inst-2025::sec::boxes-3-and-4a-net-short-term-and-net::b01
    net_long_term_capital_gain: "schedule_d_line_12",
    // irs-1041k1-inst-2025::sec::boxes-4b-and-4c-28-rate-gain-and::b01
    collectibles_gain: "schedule_d_line_18",
    // irs-1041k1-inst-2025::sec::boxes-4b-and-4c-28-rate-gain-and::b01
    unrecaptured_section_1250_gain: "schedule_d_line_19",
    // irs-1041k1-inst-2025::sec::box-5-other-portfolio-and-nonbusiness-income::b01; irs-1040se-inst-2025::sec::part-iii::b01
    other_portfolio_income: "schedule_e_part_iii",
    // the same blocks: boxes 6 through 8
    ordinary_business_income: "schedule_e_part_iii",
    net_rental_real_estate_income: "schedule_e_part_iii",
    other_net_rental_income: "schedule_e_part_iii",
    // irs-1041k1-inst-2025::sec::box-14-other-information::b03, ::b05
    section_199a_information: "qbi",
    // irs-1116-inst-2025::sec::publications-see-pub-514-foreign-tax-credit-for::b02
    foreign_tax_paid: "schedule_3_line_1",
    // irs-1041k1-inst-2025::sec::box-14-other-information::b03
    net_investment_income: "form_8960_line_7",
    // irs-1041k1-inst-2025::sec::box-12-alternative-minimum-tax-items::b01: "used to prepare your Form 6251"
    amt_item: "form_6251",
    // irs-1041k1-inst-2025::sec::box-11-code-a-excess-deductions-on::b01: "Report this amount on Schedule 1 (Form 1040), Part II, line 24k"
    section_67e_termination_deduction: "schedule_1_line_24k",
    // irs-1041k1-inst-2025::sec::box-11-code-b-excess-deductions-on::b01: "on the applicable line of Schedule A (Form 1040)"
    termination_deduction: "schedule_a_excess_deductions",
    // irs-1041k1-inst-2025::sec::box-11-codes-c-and-d-unused-capital-loss::b01: code C on line 5, code D on line 12
    short_term_loss_carryover: "schedule_d_line_5_carryover",
    long_term_loss_carryover: "schedule_d_line_12_carryover",
    // irs-1041k1-inst-2025::sec::box-10-estate-tax-deduction-including-certain::b01: "line 16 of Schedule A (Form 1040)"
    estate_tax_deduction: "schedule_a_line_16",
    // irs-1041k1-inst-2025::sec::box-13-credits-and-credit-recapture::b01; irs-1040se-inst-2025::sec::part-iii::b02: "line 26"
    estimated_tax_payment: "form_1040_line_26",
    // irs-1041k1-inst-2025::sec::note-form-1041-t-allocation-of-estimated-tax-payments-to::b01: "line 25c"
    backup_withholding: "form_1040_line_25c",
    // Schedule K-1 (Form 1041) 2025, page 2: box 14 code A, "Form 1040 or 1040-SR, line 2a" (QUESTIONS.md item 1)
    tax_exempt_interest: "form_1040_line_2a",
    // irs-1041k1-inst-2025::sec::box-14-other-information::b08: code ZZ, when its statement has no amount for the return
    information_only: "no_line",
    // Schedule K-1 (Form 1041) 2025, page 2: box 14 code E, "Form 4952, line 4a" (QUESTIONS.md, "Box 14 code E")
    investment_income: "form_4952_line_4a",
  },
};

/*
 * Schedule K-1 (Form 8865) takes the Form 1065 K-1's routes: "Information
 * concerning each of the boxes and codes is available in the Partner's
 * Instructions for Schedule K-1 (Form 1065)" (irs-8865-inst-2025::sec::item-a2::b02).
 */
export const ROUTES: Readonly<Record<K1Form, RouteTable>> = {
  ...ROUTES_BY_FORM,
  "8865": ROUTES_BY_FORM["1065"],
};

export function routeOf(form: K1Form, type: ItemType): Route | undefined {
  return ROUTES[form][type];
}
