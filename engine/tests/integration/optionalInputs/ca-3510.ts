/* Inputs the required-inputs check does not remove, and why: requiredInputs.test.ts reads every file here. */

export const OPTIONAL: Array<[RegExp, string]> = [
  [
    /^prior_year\.ca_amt(_credit_carryover)?$/,
    "an answer Cade records only when the user paid California AMT for 2024 or carries an AMT " +
      "credit from 2024; either above 0 files FTB 3510, which then asks for the other",
  ],
  [
    /^prior_year_return\.schedule_p_ca$/,
    "a page of the 2024 return, on file only when that return had a Schedule P (540); it gives the " +
      "two amounts above",
  ],
];
