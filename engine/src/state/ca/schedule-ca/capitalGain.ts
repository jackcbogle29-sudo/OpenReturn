/* Schedule CA (540) line 7a columns B and C, from Schedule D (540). FTB 3461 line 3 reads them too. */

import type { ScheduleDFilingInfo } from "../../../federal/schedule-d/filingInfo.js";
import { numberOrBlank } from "../../../money.js";
import { assumedNone, unsupported } from "../../../types.js";
import { CHILD_CAPITAL_GAIN_GAP } from "./childIncome.js";
import type { ScheduleCaFilingInfo } from "./filingInfo.js";

/* MANUAL EDIT: line 7a columns B and C with no Schedule D (540), as before it had rules. */
export const LINE_7A_SUBTRACTIONS_GAP =
  "CA vs. federal capital gain adjustments (e.g. differences in depreciation recapture, installment sale basis, or CA-only exclusions) require Schedule D CA-specific computations or FTB 3885A data we have not ingested yet.";
export const LINE_7A_ADDITIONS_GAP =
  "CA vs. federal capital gain additions (e.g. CA-only gain recognition differences) require Schedule D CA-specific computations we have not ingested yet.";

/*
 * Column B when a main home's seller served in the Peace Corps and did not meet
 * a federal test: California may exclude more of the gain (ca-rtc-2025::sec::s17152::a;
 * schedule-d/homeExclusion.ts). Schedule CA (540NR) line 7a has the same gap.
 */
export function californiaHomeSaleGap(
  info: Pick<ScheduleDFilingInfo, "scheduleDSaleDocuments">,
  line: "12a" | "12b",
) {
  const gaps = info.scheduleDSaleDocuments?.californiaHomeSaleGaps ?? [];
  return line === "12a" && gaps.length > 0 ? unsupported(gaps.join(" ")) : undefined;
}

/*
 * MANUAL EDIT: line 7a column B takes Schedule D (540) line 12a and column C
 * line 12b (ca-540-sched-d-inst-2025::sec::line-12a::b01, ::line-12b::b01;
 * ca-540-sched-ca-inst-2025::sec::line-7a-capital-gain-or-loss::b01). With no
 * Schedule D (540), the column stays unsupported: the engine finds no
 * California difference, but it models only some of them. A child's capital
 * gain distributions on FTB 3803 or Form 8814 are in federal line 7a, and the
 * instructions move "part or all" of them to Schedule D (540) without saying
 * how much (ca-3803-inst-2025::sec::line-6::b01): line 7a is a gap then, as
 * line 8z is (childIncome.ts). Blank while a K-1's California gain is not stated
 * and no other difference files Schedule D (540) (schedule-d-ca/mustFile.ts
 * k1GainsBeforeScheduleD).
 */
export function scheduleDCaAdjustment(
  form: Record<string, unknown>,
  info: ScheduleCaFilingInfo,
  line: "12a" | "12b",
  noScheduleD: string,
) {
  const homeGap = californiaHomeSaleGap(info, line);
  if (homeGap !== undefined) return homeGap;
  if (info.caK1GainWaits === true) return undefined;
  // No input says this applies: a reader counts the gap as nothing (gapsOnRead.ts).
  if (info.mustFile?.["schedule-d-ca"]?.value !== true) return assumedNone(noScheduleD);
  const gap = info.scheduleDCaFigures?.gap;
  if (gap !== undefined) return unsupported(gap);
  const child = info.childIncomeLine8z;
  if (child?.kind === "figured" && child.childCapitalGainDistributions) {
    return unsupported(CHILD_CAPITAL_GAIN_GAP);
  }
  return numberOrBlank(form[`schedule-d-ca.3.line.${line}`]);
}
