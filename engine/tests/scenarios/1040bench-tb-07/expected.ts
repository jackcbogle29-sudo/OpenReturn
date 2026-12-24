/* The answer key of 1040Bench tb-07 (tasks/tb-07.json, `answerKey`), one entry per line. Never engine output. */

import type { BenchKey } from "../../helpers/bench1040.js";

export const tb07Key: BenchKey = {
  filingStatus: "head_of_household",
  forms: {
    "form-2441": {
      "form-2441.0.line.1_row_1_amount_paid": 2000,
      "form-2441.0.line.2_row_1_expenses": 2000,
      "form-2441.0.line.3_qualified_expenses_total": 2000,
      "form-2441.0.line.4_earned_income": 60000,
      "form-2441.0.line.5_spouse_earned_income": 60000,
      "form-2441.0.line.6_smallest_of_3_4_5": 2000,
      "form-2441.0.line.7_agi": 59750,
      "form-2441.0.line.9a_line_6_times_line_8": 400,
      "form-2441.0.line.9c_add_9a_9b": 400,
      "form-2441.0.line.10_tax_liability_limit": 3995,
      "form-2441.0.line.11_dependent_care_credit": 400,
    },
    "schedule-1": {
      "schedule-1.1.line.21": 1400, // student loan interest
      "schedule-1.1.line.26": 1400, // adjustments
    },
    "schedule-3": {
      "schedule-3.0.line.2": 400, // dependent care credit
      "schedule-3.0.line.8": 400, // nonrefundable credits
    },
    "schedule-8812": {
      "schedule-8812.0.line.1_form_1040_line_11a": 59750,
      "schedule-8812.0.line.3_modified_agi": 59750,
      "schedule-8812.0.line.5_qualifying_children_times_2200": 2200,
      "schedule-8812.0.line.8_total_credit_before_limit": 2200,
      "schedule-8812.0.line.9_filing_status_threshold": 200000,
      "schedule-8812.0.line.12_credit_after_phaseout": 2200,
      "schedule-8812.0.line.13_credit_limit_worksheet_a": 3595,
      "schedule-8812.0.line.14_child_tax_credit_and_other_dependents": 2200,
    },
    "form-1040": {
      "form-1040.line.1a": 60000, // W-2 box 1
      "form-1040.line.1z": 60000, // total wages
      "form-1040.line.2a": 700, // tax-exempt interest
      "form-1040.line.2b": 1150, // taxable interest
      "form-1040.line.9": 61150, // total income
      "form-1040.line.10": 1400, // Schedule 1 line 26
      "form-1040.line.11a": 59750, // adjusted gross income
      "form-1040.line.11b": 59750, // adjusted gross income
      "form-1040.line.12e": 23625, // standard or itemized deduction
      "form-1040.line.14": 23625, // total deductions
      "form-1040.line.15": 36125, // taxable income
      "form-1040.line.16": 3995, // tax
      "form-1040.line.18": 3995, // lines 16 and 17
      "form-1040.line.19": 2200, // Schedule 8812 line 14
      "form-1040.line.20": 400, // Schedule 3 line 8
      "form-1040.line.21": 2600, // lines 19 and 20
      "form-1040.line.22": 1395, // line 18 less line 21
      "form-1040.line.24": 1395, // total tax
      "form-1040.line.25a": 6000, // withheld, W-2
      "form-1040.line.25d": 6000, // total withheld
      "form-1040.line.33": 6000, // total payments
      "form-1040.line.34": 4605, // overpaid
      "form-1040.line.35a": 4605, // refund
    },
  },
};
