import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Schedule A: state tax, property tax, interest and gifts are over the standard
   * deduction of $15,750. Schedule D and Form 8949: the broker did not report the basis
   * of the vested shares. The condo is on neither: all of the gain is excluded and no
   * Form 1099-S came (irs-1040sd-inst-2025::sec::sale-of-your-home::b01).
   * Form 540NR with Schedule CA (540NR): a resident of California from June 14, 2025.
   * Schedule D (540NR): part-year residents complete it for every gain
   * (ca-540nr-sched-d-inst-2025::sec::purpose::b01).
   * No Schedule B: the interest and the dividends are each $1,500 or less. No Form 8959
   * or 8960: Medicare wages and AGI are each under $200,000. No form FTB 3853: covered
   * all year.
   */
  files: [
    ...["form-1040", "schedule-a", "schedule-d", "form-8949"],
    ...["form-540nr", "schedule-ca-540nr", "schedule-d-540nr"],
  ],
  lines: {},
};
