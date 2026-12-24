/*
 * Lines 2(h) and 2(i) of the Lines 5a–5d Worksheet: the part of a capital loss carried
 * in, and out, that is not net investment income. Line 5a holds Form 1040 line 7a, where
 * a net capital loss is at most $3,000 and the rest is carried to next year. Line 2 and
 * line 3(d) take out the whole of an excluded loss, so line 2(i) puts back the part of
 * it that line 5a does not have: "the lesser of" the sum of the exclusions "on lines
 * 2(a)–2(h) and line 3(d), column (A)" and "The amount of capital loss carried over to
 * next year" (irs-8960-inst-2025::sec::line-5b-net-gain-or-loss-from-disposition-of::b07).
 * Next year line 2(h) takes that part out again (::b06).
 */

import type { FormAccessor } from "../../defineForm.js";
import { atLeast, numberOrBlank, roundDollars, sum } from "../../money.js";
import { unsupported, type Unsupported } from "../../types.js";
import type { Form8960FilingInfo } from "./filingInfo.js";
import type { Form8960 } from "./types.js";

/* One amount that lines 5b and 5c take out: a gain below 0, a loss above 0. */
export interface Excluded {
  amount: number;
  /* Its part in column (A), capital gains and losses: the least and the most it can be. */
  columnA: readonly [least: number, most: number];
}

/* A capital gain or loss; an ordinary one, column (B); and one that no line of the return places. */
export const inColumnA = (amount: number): Excluded => ({ amount, columnA: [amount, amount] });
export const inColumnB = (amount: number): Excluded => ({ amount, columnA: [0, 0] });
export const inEitherColumn = (amount: number): Excluded => ({
  amount,
  columnA: [Math.min(0, amount), Math.max(0, amount)],
});

const CARRIED_IN_GAP =
  "A capital loss was carried into 2025, and Lines 5a–5d Worksheet line 2(h) needs last year's line 2(i) (irs-8960-inst-2025::sec::line-5b-net-gain-or-loss-from-disposition-of::b06), which no fact gives.";
const COLUMN_GAP =
  "A capital loss is carried to 2026, and Lines 5a–5d Worksheet line 2(i) needs the part of the excluded losses that is a capital loss (irs-8960-inst-2025::sec::line-5b-net-gain-or-loss-from-disposition-of::b07), which Form 4797 does not show by business.";

/*
 * Line 2(h), a positive amount: last year's line 2(i), as stated; 0 with no capital loss
 * carried in. The K-1 questions ask for it when a K-1's amount is taken out
 * (k1Questions/returnRules.ts); with none it is a gap.
 */
export function excludedLossCarriedIn(info: Form8960FilingInfo): number | Unsupported | "waiting" {
  if (info.capitalLossCarriedIn !== true) return 0;
  if (info.excludedLossCarriedIn !== undefined) return roundDollars(info.excludedLossCarriedIn);
  return info.excludedLossCarriedInWaits === true ? "waiting" : unsupported(CARRIED_IN_GAP);
}

/* "Schedule D (Form 1040), line 16, less the amount allowed as a current deduction on Schedule D (Form 1040), line 21" (::b07). */
function lossCarriedToNextYear(form: FormAccessor<Form8960>): number {
  const line16 = numberOrBlank(form["schedule-d.1.line.16_combined_gain_loss"]) ?? 0;
  const line21 = numberOrBlank(form["schedule-d.1.line.21_allowable_loss"]) ?? 0;
  return atLeast(0, -line16 - line21);
}

/* Line 2(i), 0 or below, from every amount of lines 2(a) to 2(h) and line 3(d). */
export function excludedLossCarriedOut(
  form: FormAccessor<Form8960>,
  excluded: ReadonlyArray<Excluded>,
): number | Unsupported {
  const carried = lossCarriedToNextYear(form);
  const [least, most] = [0, 1].map((end) =>
    Math.min(carried, atLeast(0, sum(...excluded.map(({ columnA }) => columnA[end])))),
  );
  return least === most ? 0 - least : unsupported(COLUMN_GAP);
}
