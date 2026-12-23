import type { FamilyExpected } from "../family.js";

/*
 * Form 1040; Schedule 1-A (both are over 65); Schedule 3 (the foreign tax, on
 * line 1: no Form 1116 at $600 or less, all of it from a fund); Schedule B, with
 * a second page for the interest; Schedule D and Form 8949 (the shares sold). No
 * Form 8960: the income is under $250,000. No Form 8606. No state return: Texas
 * has no income tax.
 */
export const expected: FamilyExpected = {
  files: ["form-1040", "schedule-1-a", "schedule-3", "schedule-b", "schedule-d", "form-8949"],
  lines: {},
};
