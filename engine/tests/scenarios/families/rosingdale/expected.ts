import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  /*
   * Schedule E: two rentals. Form 4797: the house and its land, held for rent, are
   * sold at a gain. Schedule D takes the gain from Form 4797, with the part that is
   * taxed at up to 25%. Form 8582: both rentals bring in losses held back before
   * 2025, and the gain of the sale is passive income that lets them out. Form 4562:
   * a heat pump and appliances were placed in service in 2025. Schedule 1 takes the
   * total of Schedule E.
   * Schedule A: taxes, interest and gifts are over the standard deduction of $31,500.
   * Schedule B: over $1,500 of interest. Schedule 8812: one child under 17.
   * No Schedule 2, Form 8960 or 8959: the AGI and the Medicare wages are each under
   * $250,000. No Form 8995: the rentals are no trade or business. No Form 8949: no
   * sale of a capital asset. No Form 8283: the clothes are worth $500 or less.
   */
  files: [
    ...["form-1040", "schedule-1", "schedule-a", "schedule-b", "schedule-d", "schedule-e"],
    ...["schedule-8812", "form-4562", "form-4797", "form-8582"],
  ],
  lines: {},
};
