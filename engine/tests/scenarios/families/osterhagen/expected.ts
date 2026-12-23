import type { FamilyExpected } from "../family.js";

/*
 * Form 1040; Schedule 1 (the gambling win, and what Schedule E carries);
 * Schedule E (three royalty properties and the grass rent on Part I, the net of
 * Form 4835 on line 40); Form 4835 (the crop share). No Schedule B: interest of
 * $1,500 or less. No Form 8582: no activity has a loss. No Form 4562: depletion
 * is not on it, and nothing was placed in service in 2025. No Form 8960: the
 * income is under $250,000. No state return: Texas has no income tax.
 */
export const expected: FamilyExpected = {
  files: ["form-1040", "schedule-1", "schedule-e", "form-4835"],
  lines: {},
};
