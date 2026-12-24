/* The answer key of 1040Bench tb-06 (tasks/tb-06.json, `answerKey`), one entry per line. Never engine output. */

import type { BenchKey } from "../../helpers/bench1040.js";

export const tb06Key: BenchKey = {
  filingStatus: "married_filing_jointly",
  forms: {
    "schedule-e": {
      "schedule-e.0.line.3_rents_received_a": 24000,
      "schedule-e.0.line.12_mortgage_interest_a": 8000,
      "schedule-e.0.line.16_taxes_a": 4000,
      "schedule-e.0.line.18_depreciation_or_depletion_a": 6000,
      "schedule-e.0.line.20_total_expenses_a": 18000,
      "schedule-e.0.line.21_income_or_loss_a": 6000,
      "schedule-e.0.line.23a_total_rents": 24000,
      "schedule-e.0.line.23c_total_mortgage_interest": 8000,
      "schedule-e.0.line.23d_total_depreciation": 6000,
      "schedule-e.0.line.23e_total_expenses": 18000,
      "schedule-e.0.line.24_income": 6000,
      "schedule-e.0.line.26_total_income_or_loss": 6000,
      "schedule-e.1.line.28_row_a_col_h_passive_income": 4200,
      "schedule-e.1.line.28_row_b_col_k_nonpassive_income": 4200,
      "schedule-e.1.line.29a_totals_col_h": 4200,
      "schedule-e.1.line.29a_totals_col_k": 4200,
      "schedule-e.1.line.30_add_income_columns": 8400,
      "schedule-e.1.line.32_total_partnership_s_corp_income": 8400,
      "schedule-e.1.line.41_total_income_or_loss": 14400,
    },
    "schedule-1": {
      "schedule-1.0.line.5": 14400, // Schedule E
      "schedule-1.0.line.10": 14400, // additional income
    },
    "schedule-8812": {
      "schedule-8812.0.line.1_form_1040_line_11a": 74400,
      "schedule-8812.0.line.3_modified_agi": 74400,
      "schedule-8812.0.line.7_other_dependents_times_500": 500,
      "schedule-8812.0.line.8_total_credit_before_limit": 500,
      "schedule-8812.0.line.9_filing_status_threshold": 400000,
      "schedule-8812.0.line.12_credit_after_phaseout": 500,
      "schedule-8812.0.line.13_credit_limit_worksheet_a": 4674,
      "schedule-8812.0.line.14_child_tax_credit_and_other_dependents": 500,
    },
    "form-1040": {
      "form-1040.line.1a": 60000, // W-2 box 1
      "form-1040.line.1z": 60000, // total wages
      "form-1040.line.8": 14400, // Schedule 1 line 10
      "form-1040.line.9": 74400, // total income
      "form-1040.line.11a": 74400, // adjusted gross income
      "form-1040.line.11b": 74400, // adjusted gross income
      "form-1040.line.12e": 31500, // standard or itemized deduction
      "form-1040.line.14": 31500, // total deductions
      "form-1040.line.15": 42900, // taxable income
      "form-1040.line.16": 4674, // tax
      "form-1040.line.18": 4674, // lines 16 and 17
      "form-1040.line.19": 500, // Schedule 8812 line 14
      "form-1040.line.21": 500, // lines 19 and 20
      "form-1040.line.22": 4174, // line 18 less line 21
      "form-1040.line.24": 4174, // total tax
      "form-1040.line.25a": 6000, // withheld, W-2
      "form-1040.line.25d": 6000, // total withheld
      "form-1040.line.33": 6000, // total payments
      "form-1040.line.34": 1826, // overpaid
      "form-1040.line.35a": 1826, // refund
    },
  },
};
