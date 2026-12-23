/* The answer key of 1040Bench tb-16 (tasks/tb-16.json, `answerKey`), one entry per line. Never engine output. */

import type { BenchKey } from "../../helpers/bench1040.js";

export const tb16Key: BenchKey = {
  filingStatus: "single",
  forms: {
    "schedule-3": {
      "schedule-3.0.line.11": 862, // excess Social Security withheld
      "schedule-3.0.line.15": 862, // other payments and refundable credits
    },
    "form-1040": {
      "form-1040.line.1a": 190000, // W-2 box 1
      "form-1040.line.1z": 190000, // total wages
      "form-1040.line.9": 190000, // total income
      "form-1040.line.11a": 190000, // adjusted gross income
      "form-1040.line.11b": 190000, // adjusted gross income
      "form-1040.line.12e": 15750, // standard or itemized deduction
      "form-1040.line.14": 15750, // total deductions
      "form-1040.line.15": 174250, // taxable income
      "form-1040.line.16": 34667, // tax
      "form-1040.line.18": 34667, // lines 16 and 17
      "form-1040.line.22": 34667, // line 18 less line 21
      "form-1040.line.24": 34667, // total tax
      "form-1040.line.25a": 19000, // withheld, W-2
      "form-1040.line.25d": 19000, // total withheld
      "form-1040.line.31": 862, // Schedule 3 line 15
      "form-1040.line.32": 862, // other payments and refundable credits
      "form-1040.line.33": 19862, // total payments
      "form-1040.line.37": 14805, // amount owed
    },
  },
};
