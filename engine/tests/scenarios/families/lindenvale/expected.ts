import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Schedule 1: the state refund and the staking rewards. No Schedule A: 11,116 of state tax and
   * disability insurance, 171 for the car and 2,150 of gifts are less than 15,750. Form 8949 and Schedule D: every sale has its basis from the filer (boxes H, K and
   * L). No Schedule B (interest and dividends under $1,500), no Form 8960 (income under $200,000).
   * Schedule CA: California does not tax its own refund and does not deduct its own tax. No Schedule
   * D (540): the gains are the same for both.
   */
  files: ["form-1040", "schedule-1", "schedule-d", "form-8949", "form-540", "schedule-ca"],
  lines: {},
};
