/*
 * More rows than a part prints: "If you need additional lines for any of the
 * Parts IV through IX, you can either attach copies of the applicable pages of
 * Form 8582, or your own schedule that's in the same format"
 * (irs-8582-inst-2025::sec::line-3::b01). Copy n holds rows 5n + 1 to 5n + 5 of
 * Parts IV to VIII, and the nth activity of Part IX: "Use a separate copy of
 * Part IX for each activity for which you have losses reported on two or more
 * different forms or schedules"
 * (irs-8582-inst-2025::sec::part-ix-activities-with-losses-reported-on-two::b02).
 * The text gives no rule for the totals of a copied page: Parts I to III and
 * the total rows print on the first copy only and take every activity.
 */

import { stepsOf } from "../../money.js";
import { line21Amount } from "../schedule-e/lines.js";
import { passiveActivities, ROWS_PER_PART, type ActivitiesInfo } from "./activities.js";
import type { Form8582FilingInfo } from "./filingInfo.js";

/* The place in a part's rows of the row a copy prints as its rowNumber (1 to 5). */
export const rowOnCopy = (info: Form8582FilingInfo, rowNumber: number): number =>
  (info.form8582CopyIndex ?? 0) * ROWS_PER_PART + rowNumber - 1;

/* What a later copy prints besides the header: the rows, and Part IX, which is one activity's. */
export const printsOnLaterCopy = (fieldId: string): boolean =>
  fieldId.includes(".row_") || fieldId.startsWith("form-8582.2.part9.");

/*
 * The most copies the activities can need, from the facts (Schedule E line 21
 * is line21Amount): Parts VI to VIII list no activity that is not in Part IV or
 * V, once each, and Part IX takes one with an amount on another form. Which of
 * them those parts list depends on line 9, a line of the form; a copy no row
 * reaches appends no page (spec.ts).
 */
export function form8582CopyCount(info: ActivitiesInfo | undefined): number {
  if (info === undefined || info.passiveK1Activities?.gap) return 1;
  const activities = passiveActivities(info, (_, property) => line21Amount(property.value));
  if (!activities) return 1;
  const rows = [...activities.part4, ...activities.part5];
  const keys = new Set(rows.map((row) => row.factKey));
  const onOtherForms = rows.filter((row) => row.otherForms !== undefined);
  return Math.max(1, stepsOf(keys.size, ROWS_PER_PART), onOtherForms.length);
}
