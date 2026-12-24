/* The answer key of 1040Bench tb-12 (tasks/tb-12.json, `answerKey`), one entry per line. Never engine output. */

import type { BenchKey } from "../../helpers/bench1040.js";

export const tb12Key: BenchKey = {
  filingStatus: "single",
  forms: {
    "form-4797": {
      "form-4797.0.line.2_row1_col_g": 700,
      "form-4797.0.line.7_net_section_1231_gain_loss": 700,
    },
    "schedule-d": {
      "schedule-d.0.line.11_long_term_gain_other_forms": 700,
      "schedule-d.0.line.12_net_long_term_passthrough": 880,
      "schedule-d.0.line.15_net_long_term_gain_loss": 1580,
      "schedule-d.1.line.16_combined_gain_loss": 1580,
    },
    "schedule-e": {
      "schedule-e.1.line.28_row_a_col_h_passive_income": 680,
      "schedule-e.1.line.29a_totals_col_h": 680,
      "schedule-e.1.line.30_add_income_columns": 680,
      "schedule-e.1.line.32_total_partnership_s_corp_income": 680,
      "schedule-e.1.line.41_total_income_or_loss": 680,
    },
    "schedule-1": {
      "schedule-1.0.line.5": 680, // Schedule E
      "schedule-1.0.line.10": 680, // additional income
    },
    "form-1040": {
      "form-1040.line.1a": 60000, // W-2 box 1
      "form-1040.line.1z": 60000, // total wages
      "form-1040.line.2b": 450, // taxable interest
      "form-1040.line.3a": 450, // qualified dividends
      "form-1040.line.3b": 600, // ordinary dividends
      "form-1040.line.7a": 1580, // capital gain or loss
      "form-1040.line.8": 680, // Schedule 1 line 10
      "form-1040.line.9": 63310, // total income
      "form-1040.line.11a": 63310, // adjusted gross income
      "form-1040.line.11b": 63310, // adjusted gross income
      "form-1040.line.12e": 15750, // standard or itemized deduction
      "form-1040.line.14": 15750, // total deductions
      "form-1040.line.15": 47560, // taxable income
      "form-1040.line.16": 5225, // tax
      "form-1040.line.18": 5225, // lines 16 and 17
      "form-1040.line.22": 5225, // line 18 less line 21
      "form-1040.line.24": 5225, // total tax
      "form-1040.line.25a": 6000, // withheld, W-2
      "form-1040.line.25d": 6000, // total withheld
      "form-1040.line.33": 6000, // total payments
      "form-1040.line.34": 775, // overpaid
      "form-1040.line.35a": 775, // refund
    },
  },
};
