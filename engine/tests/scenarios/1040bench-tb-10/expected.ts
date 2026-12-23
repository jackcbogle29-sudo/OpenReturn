/* The answer key of 1040Bench tb-10 (tasks/tb-10.json, `answerKey`), one entry per line. Never engine output. */

import type { BenchKey } from "../../helpers/bench1040.js";

export const tb10Key: BenchKey = {
  filingStatus: "single",
  forms: {
    "schedule-e": {
      "schedule-e.1.line.28_row_a_col_k_nonpassive_income": 5000,
      "schedule-e.1.line.29a_totals_col_k": 5000,
      "schedule-e.1.line.30_add_income_columns": 5000,
      "schedule-e.1.line.32_total_partnership_s_corp_income": 5000,
      "schedule-e.1.line.41_total_income_or_loss": 5000,
    },
    "schedule-se": {
      "schedule-se.0.line.2": 5000, // K-1 box 14 code A
      "schedule-se.0.line.3": 5000, // net earnings
      "schedule-se.0.line.4a": 4618, // 92.35% of line 3
      "schedule-se.0.line.4c": 4618, // line 4a
      "schedule-se.0.line.6": 4618, // line 4c
      "schedule-se.0.line.8a": 60000, // Social Security wages
      "schedule-se.0.line.8d": 60000, // line 8a
      "schedule-se.0.line.9": 116100, // line 7 less line 8d
      "schedule-se.0.line.10": 573, // 12.4%
      "schedule-se.0.line.11": 134, // 2.9%
      "schedule-se.0.line.12": 707, // self-employment tax
      "schedule-se.0.line.13": 354, // half of line 12
    },
    "schedule-1": {
      "schedule-1.0.line.5": 5000, // Schedule E
      "schedule-1.0.line.10": 5000, // additional income
      "schedule-1.1.line.15": 354, // half of self-employment tax
      "schedule-1.1.line.26": 354, // adjustments
    },
    "schedule-2": {
      "schedule-2.0.line.4_self_employment_tax": 707,
      "schedule-2.1.line.21_total_other_taxes": 707,
    },
    "form-1040": {
      "form-1040.line.1a": 60000, // W-2 box 1
      "form-1040.line.1z": 60000, // total wages
      "form-1040.line.8": 5000, // Schedule 1 line 10
      "form-1040.line.9": 65000, // total income
      "form-1040.line.10": 354, // Schedule 1 line 26
      "form-1040.line.11a": 64646, // adjusted gross income
      "form-1040.line.11b": 64646, // adjusted gross income
      "form-1040.line.12e": 15750, // standard or itemized deduction
      "form-1040.line.14": 15750, // total deductions
      "form-1040.line.15": 48896, // taxable income
      "form-1040.line.16": 5667, // tax
      "form-1040.line.18": 5667, // lines 16 and 17
      "form-1040.line.22": 5667, // line 18 less line 21
      "form-1040.line.23": 707, // Schedule 2 line 21
      "form-1040.line.24": 6374, // total tax
      "form-1040.line.25a": 6000, // withheld, W-2
      "form-1040.line.25d": 6000, // total withheld
      "form-1040.line.33": 6000, // total payments
      "form-1040.line.37": 374, // amount owed
    },
  },
};
