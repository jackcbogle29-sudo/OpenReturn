/* Inputs the required-inputs check does not remove, and why: requiredInputs.test.ts reads every file here. */

export const OPTIONAL: Array<[RegExp, string]> = [
  [
    /^capital_gains\.(short|long)_term_loss_carryover$/,
    "the capital loss last year's return carried over: Cade asks every filer, or last year's " +
      "return on file answers, and no answer reads as none; Schedule D files with it",
  ],
  [
    /^capital_gains\.collectibles_gain_other_forms$/,
    "a stated part of the Form 4684, 6252, 6781 or 8824 amounts that was a collectible; absent " +
      "means none, as a Form 8949 row without code C is not a collectible (28% Rate Gain Worksheet line 3)",
  ],
];
