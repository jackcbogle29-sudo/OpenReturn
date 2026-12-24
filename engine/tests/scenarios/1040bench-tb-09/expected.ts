/* The answer key of 1040Bench tb-09 (tasks/tb-09.json, `answerKey`), one entry per line. Never engine output. */

import type { BenchKey } from "../../helpers/bench1040.js";

export const tb09Key: BenchKey = {
  filingStatus: "married_filing_separately",
  forms: {
    "form-6781": {
      "form-6781.0.line.1_row1_col_c": 750,
      "form-6781.0.line.2_total_col_c": 750,
      "form-6781.0.line.3_net_gain_or_loss": 750,
      "form-6781.0.line.5_combine_lines_3_and_4": 750,
      "form-6781.0.line.7_combine_lines_5_and_6": 750,
      "form-6781.0.line.8_short_term_capital_gain_loss": 300,
      "form-6781.0.line.9_long_term_capital_gain_loss": 450,
    },
    "schedule-d": {
      "schedule-d.0.line.4_short_term_gain_other_forms": 300,
      "schedule-d.0.line.5_net_short_term_passthrough": 750,
      "schedule-d.0.line.7_net_short_term_gain_loss": 1050,
      "schedule-d.0.line.11_long_term_gain_other_forms": 450,
      "schedule-d.0.line.12_net_long_term_passthrough": 750,
      "schedule-d.0.line.15_net_long_term_gain_loss": 1200,
      "schedule-d.1.line.16_combined_gain_loss": 2250,
    },
    "schedule-e": {
      "schedule-e.1.line.28_row_a_col_h_passive_income": 1,
      "schedule-e.1.line.28_row_b_col_h_passive_income": 1,
      "schedule-e.1.line.28_row_c_col_h_passive_income": 1,
      "schedule-e.1.line.28_row_d_col_h_passive_income": 1,
      "schedule-e.1.line.29a_totals_col_h": 4,
      "schedule-e.1.line.30_add_income_columns": 4,
      "schedule-e.1.line.32_total_partnership_s_corp_income": 4,
      "schedule-e.1.line.41_total_income_or_loss": 4,
    },
    "schedule-1": {
      "schedule-1.0.line.5": 4, // Schedule E
      "schedule-1.0.line.8c": 750, // canceled debt
      "schedule-1.0.line.9": 750, // total other income
      "schedule-1.0.line.10": 754, // additional income
    },
    "form-1040": {
      "form-1040.line.1a": 60000, // W-2 box 1
      "form-1040.line.1z": 60000, // total wages
      "form-1040.line.7a": 2250, // capital gain or loss
      "form-1040.line.8": 754, // Schedule 1 line 10
      "form-1040.line.9": 63004, // total income
      "form-1040.line.11a": 63004, // adjusted gross income
      "form-1040.line.11b": 63004, // adjusted gross income
      "form-1040.line.12e": 15750, // standard or itemized deduction
      "form-1040.line.14": 15750, // total deductions
      "form-1040.line.15": 47254, // taxable income
      "form-1040.line.16": 5291, // tax
      "form-1040.line.18": 5291, // lines 16 and 17
      "form-1040.line.22": 5291, // line 18 less line 21
      "form-1040.line.24": 5291, // total tax
      "form-1040.line.25a": 6000, // withheld, W-2
      "form-1040.line.25d": 6000, // total withheld
      "form-1040.line.33": 6000, // total payments
      "form-1040.line.34": 709, // overpaid
      "form-1040.line.35a": 709, // refund
    },
  },
};
