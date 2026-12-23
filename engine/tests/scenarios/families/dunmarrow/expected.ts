import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Form 1040: income over the filing threshold. Schedule C: the business. Schedule SE: a profit of
   * $400 or more. Form 8829: a home office by actual expenses. Form 4562: two assets of 2025.
   * Schedule 1: the profit, half of the self-employment tax, the health insurance and the SEP.
   * Schedule 2: the self-employment tax. Form 8995: a business deduction, with taxable income under
   * $197,300, so a specified service counts in full and Form 8995-A is not needed.
   * No Schedule B: interest of $1,500 or less. No Form 8959: earnings under $200,000. No Form 2210:
   * the four payments are the whole 2024 tax. No state return in Nevada.
   */
  files: [
    "form-1040",
    "schedule-1",
    "schedule-2",
    "schedule-c",
    "schedule-se",
    "form-4562",
    "form-8829",
    "form-8995",
  ],
  lines: {},
};
