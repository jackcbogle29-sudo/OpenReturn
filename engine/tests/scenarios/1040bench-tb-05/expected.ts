/* The answer key of 1040Bench tb-05 (tasks/tb-05.json, `answerKey`), one entry per line. Never engine output. */

import type { BenchKey } from "../../helpers/bench1040.js";

export const tb05Key: BenchKey = {
  filingStatus: "single",
  forms: {
    "schedule-d": {
      "schedule-d.0.line.1a_proceeds": 5000,
      "schedule-d.0.line.1a_cost": 4200,
      "schedule-d.0.line.1a_gain_loss": 800,
      "schedule-d.0.line.6_short_term_loss_carryover": 1200,
      "schedule-d.0.line.7_net_short_term_gain_loss": -400,
      "schedule-d.0.line.14_long_term_loss_carryover": 3000,
      "schedule-d.0.line.15_net_long_term_gain_loss": -3000,
      "schedule-d.1.line.16_combined_gain_loss": -3400,
      "schedule-d.1.line.21_allowable_loss": 3000,
    },
    "schedule-e": {
      "schedule-e.0.line.4_royalties_received_a": 600,
      "schedule-e.0.line.21_income_or_loss_a": 600,
      "schedule-e.0.line.23b_total_royalties": 600,
      "schedule-e.0.line.24_income": 600,
      "schedule-e.0.line.26_total_income_or_loss": 600,
      "schedule-e.1.line.28_row_a_col_k_nonpassive_income": 4200,
      "schedule-e.1.line.29a_totals_col_k": 4200,
      "schedule-e.1.line.30_add_income_columns": 4200,
      "schedule-e.1.line.32_total_partnership_s_corp_income": 4200,
      "schedule-e.1.line.41_total_income_or_loss": 4800,
    },
    "schedule-a": {
      "schedule-a.0.line.1_medical_dental_expenses": 20000,
      "schedule-a.0.line.2_agi_from_1040": 61800,
      "schedule-a.0.line.3_agi_multiplied": 4635,
      "schedule-a.0.line.4_net_medical_dental": 15365,
      "schedule-a.0.line.5a_state_local_income_or_sales_tax": 9000,
      "schedule-a.0.line.5b_real_estate_taxes": 6000,
      "schedule-a.0.line.5d_total_state_local_taxes": 15000,
      "schedule-a.0.line.5e_salt_cap": 15000,
      "schedule-a.0.line.7_total_taxes": 15000,
      "schedule-a.0.line.8a_mortgage_interest_form1098": 14000,
      "schedule-a.0.line.8e_total_mortgage_interest_points": 14000,
      "schedule-a.0.line.10_total_interest": 14000,
      "schedule-a.0.line.17_total_itemized_deductions": 44365,
    },
    "schedule-1": {
      "schedule-1.0.line.5": 4800, // Schedule E
      "schedule-1.0.line.10": 4800, // additional income
    },
    "form-1040": {
      "form-1040.line.1a": 60000, // W-2 box 1
      "form-1040.line.1z": 60000, // total wages
      "form-1040.line.7a": -3000, // capital gain or loss
      "form-1040.line.8": 4800, // Schedule 1 line 10
      "form-1040.line.9": 61800, // total income
      "form-1040.line.11a": 61800, // adjusted gross income
      "form-1040.line.11b": 61800, // adjusted gross income
      "form-1040.line.12e": 44365, // standard or itemized deduction
      "form-1040.line.14": 44365, // total deductions
      "form-1040.line.15": 17435, // taxable income
      "form-1040.line.16": 1853, // tax
      "form-1040.line.18": 1853, // lines 16 and 17
      "form-1040.line.22": 1853, // line 18 less line 21
      "form-1040.line.24": 1853, // total tax
      "form-1040.line.25a": 6000, // withheld, W-2
      "form-1040.line.25d": 6000, // total withheld
      "form-1040.line.33": 6000, // total payments
      "form-1040.line.34": 4147, // overpaid
      "form-1040.line.35a": 4147, // refund
    },
  },
};
