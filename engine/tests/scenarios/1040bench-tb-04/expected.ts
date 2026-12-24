/* The answer key of 1040Bench tb-04 (tasks/tb-04.json, `answerKey`), one entry per line. Never engine output. */

import type { BenchKey } from "../../helpers/bench1040.js";

export const tb04Key: BenchKey = {
  filingStatus: "single",
  forms: {
    "schedule-b": {
      "schedule-b.0.line.5_amount_1": 1200,
      "schedule-b.0.line.5_amount_2": 1200,
      "schedule-b.0.line.6_total_ordinary_dividends": 2400,
    },
    "schedule-d": {
      "schedule-d.0.line.1a_proceeds": 5000,
      "schedule-d.0.line.1a_cost": 4200,
      "schedule-d.0.line.1a_gain_loss": 800,
      "schedule-d.0.line.7_net_short_term_gain_loss": 800,
      "schedule-d.0.line.13_capital_gain_distributions": 7500,
      "schedule-d.0.line.15_net_long_term_gain_loss": 7500,
      "schedule-d.1.line.16_combined_gain_loss": 8300,
    },
    "form-8889": {
      "form-8889.0.line.2_hsa_contributions": 3000,
      "form-8889.0.line.3_annual_hsa_contribution_limit": 8550,
      "form-8889.0.line.5_subtract_line4_from_line3": 8550,
      "form-8889.0.line.6_adjusted_limit_separate_hsa": 8550,
      "form-8889.0.line.8_add_lines_6_and_7": 8550,
      "form-8889.0.line.9_employer_contributions": 3000,
      "form-8889.0.line.11_add_lines_9_and_10": 3000,
      "form-8889.0.line.12_subtract_line11_from_line8": 5550,
      "form-8889.0.line.13_hsa_deduction": 3000,
      "form-8889.0.line.14a_total_distributions": 1100,
      "form-8889.0.line.14c_subtract_14b_from_14a": 1100,
      "form-8889.0.line.15_qualified_medical_expenses": 1100,
    },
    "form-8995": {
      "form-8995.0.line.6": 300, // section 199A dividends
      "form-8995.0.line.8": 300, // REIT and PTP income
      "form-8995.0.line.9": 60, // 20% of line 8
      "form-8995.0.line.10": 60, // deduction before the limit
      "form-8995.0.line.11": 51950, // taxable income before the deduction
      "form-8995.0.line.12": 9500, // net capital gain and qualified dividends
      "form-8995.0.line.13": 42450, // line 11 less line 12
      "form-8995.0.line.14": 8490, // 20% of line 13
      "form-8995.0.line.15": 60, // QBI deduction
    },
    "schedule-1": {
      "schedule-1.1.line.13": 3000, // HSA deduction
      "schedule-1.1.line.26": 3000, // adjustments
    },
    "form-1040": {
      "form-1040.line.1a": 60000, // W-2 box 1
      "form-1040.line.1z": 60000, // total wages
      "form-1040.line.3a": 2000, // qualified dividends
      "form-1040.line.3b": 2400, // ordinary dividends
      "form-1040.line.7a": 8300, // capital gain or loss
      "form-1040.line.9": 70700, // total income
      "form-1040.line.10": 3000, // Schedule 1 line 26
      "form-1040.line.11a": 67700, // adjusted gross income
      "form-1040.line.11b": 67700, // adjusted gross income
      "form-1040.line.12e": 15750, // standard or itemized deduction
      "form-1040.line.13a": 60, // QBI deduction
      "form-1040.line.14": 15810, // total deductions
      "form-1040.line.15": 51890, // taxable income
      "form-1040.line.16": 5378, // tax
      "form-1040.line.18": 5378, // lines 16 and 17
      "form-1040.line.22": 5378, // line 18 less line 21
      "form-1040.line.24": 5378, // total tax
      "form-1040.line.25a": 6000, // withheld, W-2
      "form-1040.line.25d": 6000, // total withheld
      "form-1040.line.33": 6000, // total payments
      "form-1040.line.34": 622, // overpaid
      "form-1040.line.35a": 622, // refund
    },
  },
};
