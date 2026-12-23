import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Form 1040 with Schedule A: the taxes, the interest and the gifts are over the standard
   * deduction. Schedule B: interest and dividends over $1,500. Schedule E with Schedule 1: the
   * condo and the partnership. Schedule 2 with Forms 8959 and 8960: wages and income over
   * $250,000. Schedule 3: a foreign tax of $59, with no Form 1116 up to $600. Schedule 8812: it
   * works out that nothing is left of the credits for the two children. No text says that it must
   * be attached then.
   * Form 8582: the condo and the car washes both earn, and "Form 8582 must generally be filed by
   * taxpayers who have an overall gain" from passive activities (irs-8582-inst-2025::sec::what-s-new::b02);
   * the exception is for rentals alone, with an income of $100,000 at most.
   * Form 8995-A, not 8995: the taxable income is over $394,600. No Schedule C of it: no loss.
   * No Schedule D: the only gains are the distributions of the funds (Form 1040 line 7a).
   * Form 540 with Schedule CA: the interest on U.S. obligations is not California income, and
   * the itemized deductions differ. No form FTB 3801: no passive activity has a loss, of this
   * year or an earlier one (ca-3801-inst-2025::sec::b-who-must-file::b01). No Schedule D (540):
   * the distributions are the same for California.
   */
  files: [
    "form-1040",
    "schedule-a",
    "schedule-b",
    "form-8582",
    "schedule-e",
    "schedule-1",
    "schedule-2",
    "schedule-3",
    "schedule-8812",
    "form-8959",
    "form-8960",
    "form-8995-a",
    "schedule-ca",
    "form-540",
  ],
  lines: {},
};
