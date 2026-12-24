/* The answer key of 1040Bench tb-15 (tasks/tb-15.json, `answerKey`), one entry per line. Never engine output. */

import type { BenchKey } from "../../helpers/bench1040.js";

export const tb15Key: BenchKey = {
  filingStatus: "single",
  forms: {
    "schedule-2": {
      "schedule-2.0.line.8_additional_tax_iras_tax_favored_accounts": 2000,
      "schedule-2.1.line.21_total_other_taxes": 2000,
    },
    "form-1040": {
      "form-1040.line.1a": 60000, // W-2 box 1
      "form-1040.line.1z": 60000, // total wages
      "form-1040.line.4b": 20000, // taxable IRA distributions
      "form-1040.line.9": 80000, // total income
      "form-1040.line.11a": 80000, // adjusted gross income
      "form-1040.line.11b": 80000, // adjusted gross income
      "form-1040.line.12e": 15750, // standard or itemized deduction
      "form-1040.line.14": 15750, // total deductions
      "form-1040.line.15": 64250, // taxable income
      "form-1040.line.16": 9055, // tax
      "form-1040.line.18": 9055, // lines 16 and 17
      "form-1040.line.22": 9055, // line 18 less line 21
      "form-1040.line.23": 2000, // Schedule 2 line 21
      "form-1040.line.24": 11055, // total tax
      "form-1040.line.25a": 6000, // withheld, W-2
      "form-1040.line.25b": 2000, // withheld, 1099
      "form-1040.line.25d": 8000, // total withheld
      "form-1040.line.33": 8000, // total payments
      "form-1040.line.37": 3055, // amount owed
    },
  },
};
