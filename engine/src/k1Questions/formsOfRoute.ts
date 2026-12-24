/*
 * The forms that an item of each route can reach: the route's own form, and the forms
 * that figure its limit, its tax or California's amount of it. A gap on one of them can
 * be the item's (partGaps.ts), whatever words its reason has. A new route does not
 * compile until its forms are here. Form 1040 and the California returns are not: every
 * item reaches them.
 */

import type { Route } from "../federal/passThrough/routes.js";

/* Schedule CA line 7 has the gap of a Schedule D (540) or (540NR) that does not file. */
const SCHEDULE_D = [
  "schedule-d",
  "schedule-d-ca",
  "schedule-d-540nr",
  "schedule-ca",
  "schedule-ca-540nr",
];
const SCHEDULE_E = [
  "schedule-e",
  "form-461",
  "form-6198",
  "form-8582",
  "form-8960",
  "form-172",
  "form-3461",
  "form-3801",
  "form-3805v",
];
const FORM_4797 = ["form-4797", "schedule-d-1", ...SCHEDULE_D, "form-8582", "form-8960"];
const FORM_4952 = ["form-4952", "schedule-a", "schedule-e", "form-6251", "form-3526"];

export const FORMS_OF_ROUTE: Readonly<Record<Route, ReadonlyArray<string>>> = {
  interest_list: ["schedule-b"],
  dividend_list: ["schedule-b"],
  qualified_dividends: ["schedule-b"],
  schedule_d_line_5: SCHEDULE_D,
  schedule_d_line_12: SCHEDULE_D,
  schedule_d_line_5_carryover: SCHEDULE_D,
  schedule_d_line_12_carryover: SCHEDULE_D,
  schedule_d_line_18: SCHEDULE_D,
  schedule_d_line_19: SCHEDULE_D,
  schedule_e_part_i: SCHEDULE_E,
  schedule_e_part_ii: SCHEDULE_E,
  schedule_e_part_iii: SCHEDULE_E,
  qbi: ["form-8995", "form-8995-a"],
  schedule_a_line_11: ["schedule-a"],
  schedule_a_line_16: ["schedule-a", "form-8960"],
  schedule_a_excess_deductions: ["schedule-a"],
  form_1040_line_2a: [],
  form_1040_line_25c: [],
  form_1040_line_26: [],
  form_4797_line_2: FORM_4797,
  form_4797_line_10: FORM_4797,
  form_4684_line_34: ["form-4684", ...FORM_4797],
  form_4952_line_1: FORM_4952,
  form_4952_line_4a: FORM_4952,
  form_4952_line_5: FORM_4952,
  form_6781_line_1: ["form-6781", ...SCHEDULE_D],
  schedule_1_line_8c: ["schedule-1"],
  schedule_1_line_8z: ["schedule-1", "form-8960"],
  schedule_1_line_17: ["schedule-1", "form-7206"],
  schedule_1_line_24k: ["schedule-1"],
  form_7203: ["form-7203"],
  partner_basis: ["form-7217"],
  schedule_3_line_1: ["schedule-3", "form-1116"],
  schedule_3_line_13a: ["schedule-3"],
  form_8960_line_7: ["form-8960"],
  form_8611_line_8: ["form-8611"],
  form_3800: ["form-3800", "form-3468", "form-8582-cr", "form-8864"],
  form_8990: ["form-8990"],
  form_6251: ["form-6251", "schedule-p", "schedule-p-540nr"],
  schedule_se: ["schedule-se"],
  schedule_e_line_42: ["schedule-e", "schedule-se"],
  no_line: [],
};
