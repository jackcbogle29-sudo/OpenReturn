/* The answer key of 1040Bench tb-14 (tasks/tb-14.json, `answerKey`), one entry per line. Never engine output. */

import type { BenchKey } from "../../helpers/bench1040.js";

export const tb14Key: BenchKey = {
  filingStatus: "single",
  forms: {
    "schedule-1": {
      "schedule-1.0.line.8t": 4000, // nonqualified deferred compensation plan
      "schedule-1.0.line.9": 4000, // total other income
      "schedule-1.0.line.10": 4000, // additional income
    },
    "form-1040": {
      "form-1040.line.1a": 56000, // W-2 box 1
      "form-1040.line.1z": 56000, // total wages
      "form-1040.line.8": 4000, // Schedule 1 line 10
      "form-1040.line.9": 60000, // total income
      "form-1040.line.11a": 60000, // adjusted gross income
      "form-1040.line.11b": 60000, // adjusted gross income
      "form-1040.line.12e": 15750, // standard or itemized deduction
      "form-1040.line.14": 15750, // total deductions
      "form-1040.line.15": 44250, // taxable income
      "form-1040.line.16": 5075, // tax
      "form-1040.line.18": 5075, // lines 16 and 17
      "form-1040.line.22": 5075, // line 18 less line 21
      "form-1040.line.24": 5075, // total tax
      "form-1040.line.25a": 6000, // withheld, W-2
      "form-1040.line.25d": 6000, // total withheld
      "form-1040.line.33": 6000, // total payments
      "form-1040.line.34": 925, // overpaid
      "form-1040.line.35a": 925, // refund
    },
  },
};
