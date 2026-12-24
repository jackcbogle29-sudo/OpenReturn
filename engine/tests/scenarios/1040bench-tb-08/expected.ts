/* The answer key of 1040Bench tb-08 (tasks/tb-08.json, `answerKey`), one entry per line. Never engine output. */

import type { BenchKey } from "../../helpers/bench1040.js";

export const tb08Key: BenchKey = {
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
    },
    "schedule-1": {
      "schedule-1.0.line.5": 6000, // Schedule E
      "schedule-1.0.line.10": 6000, // additional income
      "schedule-1.1.line.11": 300, // educator expenses
      "schedule-1.1.line.26": 300, // adjustments
    },
    "schedule-8812": {
      "schedule-8812.0.line.1_form_1040_line_11a": 66150,
      "schedule-8812.0.line.3_modified_agi": 66150,
      "schedule-8812.0.line.5_qualifying_children_times_2200": 2200,
      "schedule-8812.0.line.8_total_credit_before_limit": 2200,
      "schedule-8812.0.line.9_filing_status_threshold": 400000,
      "schedule-8812.0.line.12_credit_after_phaseout": 2200,
      "schedule-8812.0.line.13_credit_limit_worksheet_a": 3684,
      "schedule-8812.0.line.14_child_tax_credit_and_other_dependents": 2200,
    },
    "form-1040": {
      "form-1040.line.1a": 60000, // W-2 box 1
      "form-1040.line.1z": 60000, // total wages
      "form-1040.line.2b": 450, // taxable interest
      "form-1040.line.8": 6000, // Schedule 1 line 10
      "form-1040.line.9": 66450, // total income
      "form-1040.line.10": 300, // Schedule 1 line 26
      "form-1040.line.11a": 66150, // adjusted gross income
      "form-1040.line.11b": 66150, // adjusted gross income
      "form-1040.line.12e": 31500, // standard or itemized deduction
      "form-1040.line.14": 31500, // total deductions
      "form-1040.line.15": 34650, // taxable income
      "form-1040.line.16": 3684, // tax
      "form-1040.line.18": 3684, // lines 16 and 17
      "form-1040.line.19": 2200, // Schedule 8812 line 14
      "form-1040.line.21": 2200, // lines 19 and 20
      "form-1040.line.22": 1484, // line 18 less line 21
      "form-1040.line.24": 1484, // total tax
      "form-1040.line.25a": 6000, // withheld, W-2
      "form-1040.line.25d": 6000, // total withheld
      "form-1040.line.26": 4000, // estimated payments
      "form-1040.line.33": 10000, // total payments
      "form-1040.line.34": 8516, // overpaid
      "form-1040.line.35a": 8516, // refund
    },
  },
};
