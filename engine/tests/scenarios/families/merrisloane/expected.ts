import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Schedule 1 and E: the firm's profit. Schedule 2 and Form 8960: investment income, and more
   * than $250,000 in all. Schedule 3: foreign tax under $600, taken without Form 1116.
   * Schedule A: the mortgage. Schedule B: interest and dividends over $1,500.
   * Form 8995-A: taxable income over the limit of Form 8995. No Schedule C (Form 8995-A): no loss.
   * Form 7203: the firm paid out money that was no dividend.
   * No Schedule D: nothing sold, no gain distributions. No Form 8959: nobody has over $200,000 of
   * Medicare wages, and both together stay under $250,000. No Form 7206: the college offers a plan.
   *
   * Form 540, and Schedule CA for the firm's higher California income and the state's own Schedule A
   * amounts. Form FTB 3804-CR: the credit for the tax the firm paid. No form FTB 5805: the
   * withholding and Form 540-ES cover the tax.
   */
  files: [
    "form-1040",
    "schedule-1",
    "schedule-2",
    "schedule-3",
    "schedule-a",
    "schedule-b",
    "schedule-e",
    "form-7203",
    "form-8960",
    "form-8995-a",
    "form-540",
    "schedule-ca",
    "form-3804-cr",
  ],
  lines: {},
};
