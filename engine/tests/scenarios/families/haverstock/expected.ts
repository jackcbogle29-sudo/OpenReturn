import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Schedule A: "you are married filing a separate return and your spouse itemizes" leaves no
   * standard deduction, so it files with less than $15,750. Form 8606: a contribution that is not
   * deducted, and a conversion with basis. Form 8959: Medicare wages over the $125,000 of a
   * separate return. Form 8960: interest, and an income over the same $125,000. Schedule 2 carries
   * both. No Schedule B (interest of $1,500 or less) and no Form 5329 (code 2: a conversion).
   */
  files: ["form-1040", "schedule-2", "schedule-a", "form-8606", "form-8959", "form-8960"],
  lines: {},
};
