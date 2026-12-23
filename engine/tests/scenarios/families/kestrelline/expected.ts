import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Schedule 1: the health savings account and the student loan interest. Form 8889:
   * he paid into the account. Form 8863 with
   * Schedule 3: a lifetime learning credit for the course, below the incomes at which it falls.
   * No Schedule B: the interest is $1,500 or less. No Schedule 8812: no children.
   */
  files: ["form-1040", "schedule-1", "schedule-3", "form-8863", "form-8889"],
  lines: {},
};
