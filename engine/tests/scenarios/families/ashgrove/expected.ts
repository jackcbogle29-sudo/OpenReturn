import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Schedule B: over $1,500 of interest, over $1,500 of dividends, and an
   * account in Norway (Part III). Schedule D and Form 8949: two sales and the
   * funds' capital gain distributions. The basis of both sales was reported and
   * nothing adjusts it, so Form 8949 is there only because the engine always
   * lists sales on it (lines 1a and 8a of Schedule D would do).
   * Form 1116: $418 of foreign tax is under $600, but not "all the income ... [was]
   * reported to you on a qualified payee statement": the bank in Norway sends
   * none (irs-1116-inst-2025::sec::publications-see-pub-514-foreign-tax-credit-for::b01).
   * Form 8938: "more than $100,000 on the last day of the tax year"
   * (irs-8938-inst-2025::sec::types-of-reporting-thresholds::b01).
   * Form 2441: child care, and $5,000 of benefits in box 10. Schedule 3 for
   * these two credits. Schedule 8812: two children under 17. Schedule 2 for Form
   * 8959 (box 5 of both is over $250,000) and Form 8960 (AGI over $250,000).
   * No Schedule H: the nanny left in 2024. No Schedule 1: each kind of income
   * has a line of its own. No Schedule A: a house with no mortgage. No Form
   * 8995: no dividend is a section 199A dividend.
   */
  files: [
    "form-1040",
    "schedule-2",
    "schedule-3",
    "schedule-b",
    "schedule-d",
    "schedule-8812",
    "form-1116",
    "form-2441",
    "form-8938",
    "form-8949",
    "form-8959",
    "form-8960",
  ],
  lines: {},
};
