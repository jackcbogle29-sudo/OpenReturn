import type { FamilyExpected } from "../family.js";

export const expected: FamilyExpected = {
  files: [
    "form-1040",
    /* Schedule E line 41 goes to its line 5, also when the funds' income and losses come to 0. */
    "schedule-1",
    /* The two extra taxes of a high income, from Forms 8959 and 8960. */
    "schedule-2",
    "form-8959",
    "form-8960",
    /* Foreign tax on the fund dividends. It is under $600, so without Form 1116. */
    "schedule-3",
    "schedule-a",
    "schedule-b",
    /* A wash sale and shares with no basis on the Form 1099-B, so Form 8949. */
    "schedule-d",
    "form-8949",
    /* Both funds in Part II, and the losses that are held back. */
    "schedule-e",
    "form-8582",
    /* Taxable income over $494,600, and a business loss held back in 2024 that counts now. */
    "form-8995-a",
    "form-8995-a-schedule-c",
    /* Three children under 17. The income is too high, so the credit it works out is 0. */
    "schedule-8812",
  ],
  /*
   * Not Form 2210: no box of its Part II applies, so the IRS figures the penalty. Not Form 6251: the
   * minimum tax is below the regular tax. Not Form 6198: all of both investments is at risk.
   */
  lines: {},
};
