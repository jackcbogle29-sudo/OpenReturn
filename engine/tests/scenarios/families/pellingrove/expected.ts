import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Form 1040: income over the filing threshold, and a refund. Schedule B: interest over $1,500.
   * Schedule 1-A: she is 65 or older, and her income is under $75,000. No Schedule A: the standard
   * deduction is more. No state return in Texas.
   */
  files: ["form-1040", "schedule-b", "schedule-1-a"],
  lines: {},
};
