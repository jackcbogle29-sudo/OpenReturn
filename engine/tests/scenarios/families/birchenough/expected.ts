import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Form 1040 with Schedule EIC for Wren. Form 8962: "You must file Form 8962 if ... APTC was
   * paid for you". The marketplace paid for an income under 150% of the poverty line and hers
   * was over it, so a small part goes back on Schedule 2. Form 2441 with Schedule 3: the
   * preschool. Schedule 8812: the child tax credit, nearly all of it the refundable part.
   * Form 540 with form FTB 3514 for California's earned income and young child credits, form
   * FTB 3532 for every head of household, and form FTB 3506 for the preschool. That credit is in
   * Section A1 of Schedule P (540), so the schedule is attached
   * (ca-540-sched-p-inst-2025::sec::b-who-must-file::b01), though her exemption credits leave no
   * California tax for it or for the renter's credit. No Schedule CA: her wages and her interest
   * are the same for California. No Schedule B: $10 of interest. No form FTB 3853: both were
   * covered all year.
   */
  files: [
    "form-1040",
    "schedule-2",
    "schedule-3",
    "form-2441",
    "schedule-8812",
    "form-8962",
    "schedule-eic",
    "form-3514",
    "form-540",
    "schedule-p",
    "form-3532",
    "form-3506",
  ],
  lines: {},
};
