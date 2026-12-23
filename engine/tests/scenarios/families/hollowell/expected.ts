import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Schedule 2 for the two taxes on high income (Forms 8959 and 8960), Schedule 3
   * for the foreign tax a fund paid: $36.18 needs no Form 1116. No Schedule 1: all
   * income has a line of its own. No Form 8995: no dividend is a section 199A dividend.
   */
  files: [
    "form-1040",
    "schedule-2",
    "schedule-3",
    "schedule-a",
    "schedule-b",
    "schedule-d",
    "schedule-8812",
    "form-8949",
    "form-8959",
    "form-8960",
  ],
  lines: {},
};
