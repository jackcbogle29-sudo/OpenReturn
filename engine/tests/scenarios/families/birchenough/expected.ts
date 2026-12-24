import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Form 1040 with Schedule EIC for Wren. Form 8962: "You must file Form 8962 if ... APTC was
   * paid for you". The marketplace paid for an income under 150% of the poverty line and hers
   * was over it, so a small part goes back on Schedule 2. Form 2441 with Schedule 3: the
   * preschool. Schedule 8812: the child tax credit, nearly all of it the refundable part.
   * Form 540 with form FTB 3514 for California's earned income and young child credits and form
   * FTB 3532, which every head of household must attach. Form FTB 3506 for the preschool, and
   * Schedule P (540), because "credits that are reported in Part III, Section A1" attach it
   * (ca-540-sched-p-inst-2025::sec::b-who-must-file::b01). Both change nothing: her exemption
   * credits leave no California tax for this credit or for the renter's. No Schedule CA: her wages
   * and her interest are the same for California. No Schedule B: $10 of interest. No form FTB
   * 3853: both were covered all year.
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
