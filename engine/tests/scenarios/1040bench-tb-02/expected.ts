/* The answer key of 1040Bench tb-02 (tasks/tb-02.json, `answerKey`), one entry per line. Never engine output. */

import type { BenchKey } from "../../helpers/bench1040.js";

export const tb02Key: BenchKey = {
  filingStatus: "single",
  forms: {
    "form-6781": {
      "form-6781.0.line.1_row1_col_c": 100,
      "form-6781.0.line.2_total_col_c": 100,
      "form-6781.0.line.3_net_gain_or_loss": 100,
      "form-6781.0.line.5_combine_lines_3_and_4": 100,
      "form-6781.0.line.7_combine_lines_5_and_6": 100,
      "form-6781.0.line.8_short_term_capital_gain_loss": 40,
      "form-6781.0.line.9_long_term_capital_gain_loss": 60,
    },
    "form-4684": {
      "form-4684.1.line.34_row1_col_c_gain": 625,
      "form-4684.1.line.36_total_gains": 625,
      "form-4684.1.line.39_net_long_term_gain": 625,
    },
    "form-4797": {
      "form-4797.0.line.3_gain_form_4684": 625,
      "form-4797.0.line.7_net_section_1231_gain_loss": 625,
    },
    "schedule-d": {
      "schedule-d.0.line.4_short_term_gain_other_forms": 40,
      "schedule-d.0.line.7_net_short_term_gain_loss": 40,
      "schedule-d.0.line.11_long_term_gain_other_forms": 685,
      "schedule-d.0.line.15_net_long_term_gain_loss": 685,
      "schedule-d.1.line.16_combined_gain_loss": 725,
    },
    "schedule-e": {
      "schedule-e.0.line.4_royalties_received_a": 3400,
      "schedule-e.0.line.18_depreciation_or_depletion_a": 510,
      "schedule-e.0.line.20_total_expenses_a": 510,
      "schedule-e.0.line.21_income_or_loss_a": 2890,
      "schedule-e.0.line.23b_total_royalties": 3400,
      "schedule-e.0.line.23d_total_depreciation": 510,
      "schedule-e.0.line.23e_total_expenses": 510,
      "schedule-e.0.line.24_income": 2890,
      "schedule-e.0.line.26_total_income_or_loss": 2890,
    },
    "form-8995": {
      "form-8995.0.line.3": 2500, // loss carryforward
      "form-8995.0.line.11": 37865, // taxable income before the deduction
      "form-8995.0.line.12": 685, // net capital gain and qualified dividends
      "form-8995.0.line.13": 37180, // line 11 less line 12
      "form-8995.0.line.14": 7436, // 20% of line 13
      "form-8995.0.line.16": 2500, // loss carryforward to 2026
    },
    "schedule-1": {
      "schedule-1.0.line.5": 2890, // Schedule E
      "schedule-1.0.line.10": 2890, // additional income
    },
    "schedule-1-a": {
      "schedule-1-a.0.line.1_agi_form_1040": 63615,
      "schedule-1-a.0.line.3_modified_agi": 63615,
      "schedule-1-a.1.line.31_magi_from_line_3": 63615,
      "schedule-1-a.1.line.32_senior_threshold": 75000,
      "schedule-1-a.1.line.35_senior_amount_per_person": 6000,
      "schedule-1-a.1.line.36a_senior_deduction_you": 6000,
      "schedule-1-a.1.line.37_enhanced_senior_deduction": 6000,
      "schedule-1-a.1.line.38_total_additional_deductions": 6000,
    },
    "form-1040": {
      "form-1040.line.1a": 60000, // W-2 box 1
      "form-1040.line.1z": 60000, // total wages
      "form-1040.line.7a": 725, // capital gain or loss
      "form-1040.line.8": 2890, // Schedule 1 line 10
      "form-1040.line.9": 63615, // total income
      "form-1040.line.11a": 63615, // adjusted gross income
      "form-1040.line.11b": 63615, // adjusted gross income
      "form-1040.line.12e": 19750, // standard or itemized deduction
      "form-1040.line.13b": 6000, // Schedule 1-A line 38
      "form-1040.line.14": 25750, // total deductions
      "form-1040.line.15": 37865, // taxable income
      "form-1040.line.16": 4223, // tax
      "form-1040.line.18": 4223, // lines 16 and 17
      "form-1040.line.22": 4223, // line 18 less line 21
      "form-1040.line.24": 4223, // total tax
      "form-1040.line.25a": 6000, // withheld, W-2
      "form-1040.line.25d": 6000, // total withheld
      "form-1040.line.33": 6000, // total payments
      "form-1040.line.34": 1777, // overpaid
      "form-1040.line.35a": 1777, // refund
    },
  },
};
