/* The answer key of 1040Bench tb-13 (tasks/tb-13.json, `answerKey`), one entry per line. Never engine output. */

import type { BenchKey } from "../../helpers/bench1040.js";

export const tb13Key: BenchKey = {
  filingStatus: "single",
  forms: {
    "form-6251": {
      "form-6251.0.line.1a_deductions_less_schedule_1a": 15750,
      "form-6251.0.line.1b_taxable_income_start": 44250,
      "form-6251.0.line.2a_taxes_or_standard_deduction": 15750,
      "form-6251.0.line.2i_incentive_stock_options": 150000,
      "form-6251.0.line.4_alternative_minimum_taxable_income": 210000,
      "form-6251.0.line.5_exemption": 88100,
      "form-6251.0.line.6_amti_less_exemption": 121900,
      "form-6251.0.line.7_tax_on_line_6": 31694,
      "form-6251.0.line.9_tentative_minimum_tax": 31694,
      "form-6251.0.line.10_regular_tax_less_credits": 5075,
      "form-6251.0.line.11_amt": 26619,
    },
    "schedule-2": {
      "schedule-2.0.line.2_alternative_minimum_tax": 26619,
      "schedule-2.0.line.3_total_lines_1z_and_2": 26619,
    },
    "form-1040": {
      "form-1040.line.1a": 60000, // W-2 box 1
      "form-1040.line.1z": 60000, // total wages
      "form-1040.line.9": 60000, // total income
      "form-1040.line.11a": 60000, // adjusted gross income
      "form-1040.line.11b": 60000, // adjusted gross income
      "form-1040.line.12e": 15750, // standard or itemized deduction
      "form-1040.line.14": 15750, // total deductions
      "form-1040.line.15": 44250, // taxable income
      "form-1040.line.16": 5075, // tax
      "form-1040.line.17": 26619, // Schedule 2 line 3
      "form-1040.line.18": 31694, // lines 16 and 17
      "form-1040.line.22": 31694, // line 18 less line 21
      "form-1040.line.24": 31694, // total tax
      "form-1040.line.25a": 6000, // withheld, W-2
      "form-1040.line.25d": 6000, // total withheld
      "form-1040.line.33": 6000, // total payments
      "form-1040.line.37": 25694, // amount owed
    },
  },
};
