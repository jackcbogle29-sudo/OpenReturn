import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Form 1040: income over the filing threshold. Schedule B: over $1,500 of interest. Schedule E,
   * page 2: box 5 of the estate's K-1. Schedule 1: it carries line 41 of Schedule E. Schedule 8812:
   * one child under 17. No Schedule D: the one 2025 K-1 has no gain. No Form 8606: an inherited IRA
   * with no basis, and "you converted" or "contributed" fits nothing here. No Form 5329: code 4.
   */
  files: ["form-1040", "schedule-1", "schedule-b", "schedule-e", "schedule-8812"],
  lines: {},
};
