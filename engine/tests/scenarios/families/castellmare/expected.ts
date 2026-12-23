import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Schedule B: dividends over $1,500. Form 8949: two lots need code B, and one
   * has no basis on Form 1099-B. Schedule 2 with Forms 8959 and 8960: wages and
   * income over $250,000. Schedule 3: the foreign tax credit of $91, with no Form
   * 1116 up to $600. Schedule CA: California itemizes without its own income tax.
   */
  files: [
    "form-1040",
    "schedule-2",
    "schedule-3",
    "schedule-a",
    "schedule-b",
    "schedule-d",
    "form-8949",
    "form-8959",
    "form-8960",
    "form-540",
    "schedule-ca",
  ],
  lines: {},
};
