import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Schedule A: state tax up to a limit that her income lowers, and gifts. Schedule B: interest and
   * dividends over $1,500, the trust's too. Schedule D and Form 8949: the ferry shares, fund gains
   * and the trust's gain. (The sale has a reported basis and no adjustment, so Schedule D line 8a
   * alone would do as well.)
   * Schedule 2: Form 8959, box 5 of the W-2 is over $200,000, and Form 8960, investment income over
   * $200,000 in all. Schedule 3: the credit of Form 8801.
   * Form 6251: who takes the credit of Form 8801 attaches it, also when no minimum tax is due.
   * Form 8801: the 2024 tax on the options comes back in part.
   * Form 8283: a gift of shares over $500. Section A, because an exchange lists them.
   * No Schedule 1 and no Schedule E: the trust passes on interest, dividends and a gain, and nothing
   * of a business or a rental. No Form 8995: no fund paid a section 199A dividend. No Form 2210: what
   * was withheld is over 90% of the tax.
   *
   * Form 540. Schedule CA: California takes no state tax as a deduction, and its limit on itemized
   * deductions leaves less than the standard one. Schedule P (540) and form FTB 3510: the same
   * options and the same credit in California. No form FTB 5805, for the reason of Form 2210.
   */
  files: [
    "form-1040",
    "schedule-2",
    "schedule-3",
    "schedule-a",
    "schedule-b",
    "schedule-d",
    "form-6251",
    "form-8283",
    "form-8801",
    "form-8949",
    "form-8959",
    "form-8960",
    "form-540",
    "schedule-ca",
    "schedule-p",
    "form-3510",
  ],
  lines: {},
};
