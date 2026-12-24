import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Schedule 1: the interest lost when the certificate was broken, line 18.
   * Schedule 3 and Form 8863: the American opportunity credit for Annika. A part of it is refundable
   * and goes to Form 1040 line 29.
   * Schedule 8812: the credit for other dependents, for Annika at 19 and Felix at 17. Nobody is under
   * 17, so there is no child tax credit.
   * No Schedule B: $1,381.79 of interest is under $1,500. No Schedule A: Florida has no income tax and
   * the standard deduction is more than what they could list. No Form 5329 and nothing on Schedule 1
   * for the savings plan: all that it paid went to college. No state return in Florida.
   */
  files: ["form-1040", "schedule-1", "schedule-3", "schedule-8812", "form-8863"],
  lines: {},
};
