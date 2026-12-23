import type { FamilyExpected } from "../family.js";

/*
 * Form 1040; Schedule 1 (the slot wins, and the net operating loss on line 8a);
 * Schedule B (interest over $1,500, from three payers); Schedule D and Form 6781
 * (the futures); Form 6252 (the year's payments for the land). No Form 8949:
 * neither sale is reported on it. No Schedule C: a trader's futures are gains and
 * losses. No state return: Nevada has no income tax.
 *
 * Form 172 for the loss of 2022 is to be attached: "Attach a Form 172 for each
 * NOL to your Form 1040" (irs-172-inst-2025::sec::deducting-a-carryforward::b01).
 * That is the form of the year of the loss, which the engine does not make, so
 * it is not in `files`.
 */
export const expected: FamilyExpected = {
  files: ["form-1040", "schedule-1", "schedule-b", "schedule-d", "form-6781", "form-6252"],
  lines: {},
};
