import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Schedule D: a sale and a loss carried over. Form 8949: the sale is put in its
   * box D (its basis is on Form 1099-B, so Schedule D line 8a was allowed too).
   * Schedule 8812: one child. Form FTB 3532: head of household. No Schedule B
   * (under $1,500), no Schedule 1 to 3, no Form 2210 (more was withheld than the
   * tax), no Schedule CA (nothing differs).
   */
  files: ["form-1040", "schedule-d", "form-8949", "schedule-8812", "form-540", "form-3532"],
  lines: {},
};
