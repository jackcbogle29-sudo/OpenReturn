/*
 * More activities than Sides 2 and 3 print: "If you need more space, attach
 * additional sheets" for both worksheets
 * (ca-3801-inst-2025::sec::step-1-figuring-your-california-passive-activity-income-loss::b01,
 * ::step-4-figuring-the-california-adjustment::b02), and copies of the pages for
 * Parts IV to VIII, as federal Form 8582 (irs-8582-inst-2025::sec::line-3::b01).
 * Each later copy holds the next rows; Side 1 and every total print on the
 * first copy only and take every activity.
 */

import { stepsOf } from "../../../money.js";
import type { Form3801FilingInfo } from "./filingInfo.js";

/* The fewest rows a part prints (Parts IV, V, VI and VIII). */
const FEWEST_ROWS = 5;

/* The place in the whole list of the row a copy prints as its rowNumber (1 to perCopy). */
export const rowOnCopy = (info: Form3801FilingInfo, rowNumber: number, perCopy: number): number =>
  (info.form3801CopyIndex ?? 0) * perCopy + rowNumber - 1;

/* Every part lists some of the activities, once each; a copy no row reaches appends no page. */
export function form3801CopyCount(info: Form3801FilingInfo | undefined): number {
  const { activities = [], k1Activities = [] } = info?.form3801Figures ?? {};
  return Math.max(1, stepsOf(activities.length + k1Activities.length, FEWEST_ROWS));
}

/* A row field's id: "2.part4.row1_activity_name", "1.adjustment_worksheet.schedule_e_row1_...". */
export const printsOnLaterCopy = (fieldId: string): boolean => /[._]row\d+_/.test(fieldId);
