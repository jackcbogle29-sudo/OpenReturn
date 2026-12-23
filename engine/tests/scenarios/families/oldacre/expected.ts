import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Schedule 1-A for the deduction of $6,000 each from age 65. No Form 8606 (the
   * IRA holds no after-tax money), no Form 5329 (the required withdrawal was
   * taken) and no Schedule 1 to 3.
   */
  files: ["form-1040", "schedule-1-a", "schedule-b", "schedule-d", "form-8949"],
  lines: {},
};
