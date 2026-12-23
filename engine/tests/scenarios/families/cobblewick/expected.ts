import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Form 1040: wages far over the filing threshold. Schedule 1: unemployment
   * benefits (line 7) and the health savings account deduction (line 13).
   * Schedule 1-A: qualified tips, qualified overtime and interest on a car loan
   * of 2025. Schedule 8812: three children under 17, and a tax smaller than
   * their credit. Form 8889: the employer put money in the account, they did,
   * and a distribution came out ("You must file Form 8889 if any of the
   * following applies", irs-8889-inst-2025).
   * No Schedule B: $41 of interest. No Form 8880: the income is over $79,000.
   * No Form 4137: she reported all her tips, and box 8 is blank. No state
   * return: Tennessee does not tax wages.
   */
  files: ["form-1040", "schedule-1", "schedule-1-a", "schedule-8812", "form-8889"],
  lines: {},
};
