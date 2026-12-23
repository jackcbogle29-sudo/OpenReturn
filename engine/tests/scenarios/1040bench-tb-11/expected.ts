/* The answer key of 1040Bench tb-11 (tasks/tb-11.json, `answerKey`), one entry per line. Never engine output. */

import type { BenchKey } from "../../helpers/bench1040.js";

export const tb11Key: BenchKey = {
  filingStatus: "single",
  forms: {
    "form-4797": {
      "form-4797.0.line.10_row1_col_g": 750,
      "form-4797.0.line.17_ordinary_gain_loss_total": 750,
      "form-4797.0.line.18b_redetermined_ordinary_gain_loss": 750,
    },
    "schedule-d": {
      "schedule-d.0.line.1a_proceeds": 5000,
      "schedule-d.0.line.1a_cost": 4200,
      "schedule-d.0.line.1a_gain_loss": 800,
      "schedule-d.0.line.7_net_short_term_gain_loss": 800,
      "schedule-d.1.line.16_combined_gain_loss": 800,
    },
    "schedule-e": {
      "schedule-e.1.line.28_row_a_col_h_passive_income": 1,
      "schedule-e.1.line.28_row_b_col_h_passive_income": 1,
      "schedule-e.1.line.28_row_c_col_k_nonpassive_income": 4200,
      "schedule-e.1.line.28_row_d_col_h_passive_income": 600,
      "schedule-e.1.line.29a_totals_col_h": 602,
      "schedule-e.1.line.29a_totals_col_k": 4200,
      "schedule-e.1.line.30_add_income_columns": 4802,
      "schedule-e.1.line.32_total_partnership_s_corp_income": 4802,
      "schedule-e.1.line.41_total_income_or_loss": 4802,
    },
    "schedule-1": {
      "schedule-1.0.line.4": 750, // Form 4797
      "schedule-1.0.line.5": 4802, // Schedule E
      "schedule-1.0.line.10": 5552, // additional income
    },
    "form-1040": {
      "form-1040.line.1a": 60000, // W-2 box 1
      "form-1040.line.1z": 60000, // total wages
      "form-1040.line.2a": 300, // tax-exempt interest
      "form-1040.line.3a": 450, // qualified dividends
      "form-1040.line.3b": 600, // ordinary dividends
      "form-1040.line.7a": 800, // capital gain or loss
      "form-1040.line.8": 5552, // Schedule 1 line 10
      "form-1040.line.9": 66952, // total income
      "form-1040.line.11a": 66952, // adjusted gross income
      "form-1040.line.11b": 66952, // adjusted gross income
      "form-1040.line.12e": 15750, // standard or itemized deduction
      "form-1040.line.14": 15750, // total deductions
      "form-1040.line.15": 51202, // taxable income
      "form-1040.line.16": 6153, // tax
      "form-1040.line.18": 6153, // lines 16 and 17
      "form-1040.line.22": 6153, // line 18 less line 21
      "form-1040.line.24": 6153, // total tax
      "form-1040.line.25a": 6000, // withheld, W-2
      "form-1040.line.25d": 6000, // total withheld
      "form-1040.line.33": 6000, // total payments
      "form-1040.line.37": 153, // amount owed
    },
  },
};
