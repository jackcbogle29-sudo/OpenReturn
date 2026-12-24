/* The answer key of 1040Bench tb-01 (tasks/tb-01.json, `answerKey`), one entry per line. Never engine output. */

import type { BenchKey } from "../../helpers/bench1040.js";

export const tb01Key: BenchKey = {
  filingStatus: "single",
  forms: {
    /* The first copy: boxes A and D. The key's D.1[1] is row 2 here, because the engine also lists the covered sale. */
    "form-8949": {
      "form-8949.0.part1.row1_proceeds": 12000,
      "form-8949.0.part1.row1_cost_basis": 13500,
      "form-8949.0.part1.row1_adjustment_amount": 600,
      "form-8949.0.part1.row1_gain_loss": -900,
      "form-8949.0.part1.totals_proceeds": 12000,
      "form-8949.0.part1.totals_cost_basis": 13500,
      "form-8949.0.part1.totals_adjustment_amount": 600,
      "form-8949.0.part1.totals_gain_loss": -900,
      "form-8949.1.part2.row2_proceeds": 3000,
      "form-8949.1.part2.row2_cost_basis": 4000,
      "form-8949.1.part2.row2_adjustment_amount": 400,
      "form-8949.1.part2.row2_gain_loss": -600,
      "form-8949.1.part2.totals_proceeds": 3000,
      "form-8949.1.part2.totals_cost_basis": 4000,
      "form-8949.1.part2.totals_adjustment_amount": 400,
      "form-8949.1.part2.totals_gain_loss": -600,
    },
    "schedule-b": {
      "schedule-b.0.line.5_amount_1": 1000,
      "schedule-b.0.line.5_amount_2": 1200,
      "schedule-b.0.line.5_amount_3": 1200,
      "schedule-b.0.line.6_total_ordinary_dividends": 3400,
    },
    "schedule-d": {
      "schedule-d.0.line.1a_proceeds": 6000,
      "schedule-d.0.line.1a_cost": 4500,
      "schedule-d.0.line.1a_gain_loss": 1500,
      "schedule-d.0.line.1b_proceeds": 12000,
      "schedule-d.0.line.1b_cost": 13500,
      "schedule-d.0.line.1b_adjustments": 600,
      "schedule-d.0.line.1b_gain_loss": -900,
      "schedule-d.0.line.6_short_term_loss_carryover": 1200,
      "schedule-d.0.line.7_net_short_term_gain_loss": -600,
      "schedule-d.0.line.8a_proceeds": 20000,
      "schedule-d.0.line.8a_cost": 11000,
      "schedule-d.0.line.8a_gain_loss": 9000,
      "schedule-d.0.line.8b_proceeds": 3000,
      "schedule-d.0.line.8b_cost": 4000,
      "schedule-d.0.line.8b_adjustments": 400,
      "schedule-d.0.line.8b_gain_loss": -600,
      "schedule-d.0.line.9_proceeds": 13000,
      "schedule-d.0.line.9_cost": 8400,
      "schedule-d.0.line.9_gain_loss": 4600,
      "schedule-d.0.line.13_capital_gain_distributions": 7800,
      "schedule-d.0.line.14_long_term_loss_carryover": 3000,
      "schedule-d.0.line.15_net_long_term_gain_loss": 17800,
      "schedule-d.1.line.16_combined_gain_loss": 17200,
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
    "form-6251": {
      "form-6251.0.line.1a_deductions_less_schedule_1a": 15810,
      "form-6251.0.line.1b_taxable_income_start": 61790,
      "form-6251.0.line.2a_taxes_or_standard_deduction": 15750,
      "form-6251.0.line.2i_incentive_stock_options": 150000,
      "form-6251.0.line.4_alternative_minimum_taxable_income": 227540,
      "form-6251.0.line.5_exemption": 88100,
      "form-6251.0.line.6_amti_less_exemption": 139440,
      "form-6251.0.line.7_tax_on_line_6": 33070,
      "form-6251.0.line.9_tentative_minimum_tax": 33070,
      "form-6251.0.line.10_regular_tax_less_credits": 6791,
      "form-6251.0.line.11_amt": 26279,
      "form-6251.1.line.12_amount_from_line_6": 139440,
      "form-6251.1.line.13_qualified_dividends_gain_amount": 20000,
      "form-6251.1.line.15_adjusted_net_capital_gain": 20000,
      "form-6251.1.line.16_smaller_line_12_or_15": 20000,
      "form-6251.1.line.17_line_12_minus_16": 119440,
      "form-6251.1.line.18_tax_on_line_17": 31054,
      "form-6251.1.line.19_zero_rate_threshold": 48350,
      "form-6251.1.line.20_regular_tax_taxable_income": 41790,
      "form-6251.1.line.21_line_19_minus_20": 6560,
      "form-6251.1.line.22_smaller_line_12_or_13": 20000,
      "form-6251.1.line.23_amount_taxed_at_zero": 6560,
      "form-6251.1.line.24_line_22_minus_23": 13440,
      "form-6251.1.line.25_fifteen_rate_threshold": 533400,
      "form-6251.1.line.26_amount_from_line_21": 6560,
      "form-6251.1.line.27_regular_tax_taxable_income": 41790,
      "form-6251.1.line.28_add_lines_26_27": 48350,
      "form-6251.1.line.29_line_25_minus_28": 485050,
      "form-6251.1.line.30_smaller_line_24_or_29": 13440,
      "form-6251.1.line.31_tax_at_fifteen_percent": 2016,
      "form-6251.1.line.32_add_lines_23_30": 20000,
      "form-6251.1.line.38_add_lines_18_31_34_37": 33070,
      "form-6251.1.line.39_tax_on_line_12": 36254,
      "form-6251.1.line.40_smaller_line_38_or_39": 33070,
    },
    "form-8995": {
      "form-8995.0.line.6": 300, // section 199A dividends
      "form-8995.0.line.8": 300, // REIT and PTP income
      "form-8995.0.line.9": 60, // 20% of line 8
      "form-8995.0.line.10": 60, // deduction before the limit
      "form-8995.0.line.11": 61850, // taxable income before the deduction
      "form-8995.0.line.12": 20000, // net capital gain and qualified dividends
      "form-8995.0.line.13": 41850, // line 11 less line 12
      "form-8995.0.line.14": 8370, // 20% of line 13
      "form-8995.0.line.15": 60, // QBI deduction
    },
    "schedule-1": {
      "schedule-1.1.line.13": 3000, // HSA deduction
      "schedule-1.1.line.26": 3000, // adjustments
    },
    "schedule-2": {
      "schedule-2.0.line.2_alternative_minimum_tax": 26279,
      "schedule-2.0.line.3_total_lines_1z_and_2": 26279,
    },
    "form-1040": {
      "form-1040.line.1a": 60000, // W-2 box 1
      "form-1040.line.1z": 60000, // total wages
      "form-1040.line.3a": 2800, // qualified dividends
      "form-1040.line.3b": 3400, // ordinary dividends
      "form-1040.line.7a": 17200, // capital gain or loss
      "form-1040.line.9": 80600, // total income
      "form-1040.line.10": 3000, // Schedule 1 line 26
      "form-1040.line.11a": 77600, // adjusted gross income
      "form-1040.line.11b": 77600, // adjusted gross income
      "form-1040.line.12e": 15750, // standard or itemized deduction
      "form-1040.line.13a": 60, // QBI deduction
      "form-1040.line.14": 15810, // total deductions
      "form-1040.line.15": 61790, // taxable income
      "form-1040.line.16": 6791, // tax
      "form-1040.line.17": 26279, // Schedule 2 line 3
      "form-1040.line.18": 33070, // lines 16 and 17
      "form-1040.line.22": 33070, // line 18 less line 21
      "form-1040.line.24": 33070, // total tax
      "form-1040.line.25a": 6000, // withheld, W-2
      "form-1040.line.25d": 6000, // total withheld
      "form-1040.line.33": 6000, // total payments
      "form-1040.line.37": 27070, // amount owed
    },
  },
};

/* Form 8949, copies 2 (box E) and 3 (box K): checked in tests/unit/federal/8949/bench1040Copies.test.ts. */
export const tb01Form8949Copies: Array<Record<string, number>> = [
  {
    "form-8949.1.part2.row1_proceeds": 8000,
    "form-8949.1.part2.row1_cost_basis": 5200,
    "form-8949.1.part2.row1_gain_loss": 2800,
    "form-8949.1.part2.totals_proceeds": 8000,
    "form-8949.1.part2.totals_cost_basis": 5200,
    "form-8949.1.part2.totals_gain_loss": 2800,
  },
  {
    "form-8949.1.part2.row1_proceeds": 5000,
    "form-8949.1.part2.row1_cost_basis": 3200,
    "form-8949.1.part2.row1_gain_loss": 1800,
    "form-8949.1.part2.totals_proceeds": 5000,
    "form-8949.1.part2.totals_cost_basis": 3200,
    "form-8949.1.part2.totals_gain_loss": 1800,
  },
];
