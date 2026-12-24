/*
 * The gaps that cover Form 8582's amounts: a K-1 that is or may be passive and
 * is not on the form, a passive rental's Form 4797 amounts that are not known
 * (activities.ts), the losses of a late owner (rentals/lateOwner.ts), and line 6
 * (magiGap.ts). The form's own fields and Form
 * 4797's allowed losses (4797/passiveLimit.ts) read the same gaps.
 */

import { unsupported, type Unsupported } from "../../types.js";
import { form4797GapOf, type ActivitiesInfo } from "./activities.js";
import type { FieldReader } from "./allocation.js";
import { line6Gap, type MagiGapInfo } from "./magiGap.js";

/* readsLine6: line 6 and what reads it (lines 7 to 9 and 11, Parts VI to IX) carry its gap too. */
export function form8582GapOf(
  read: FieldReader,
  info: ActivitiesInfo & MagiGapInfo,
  readsLine6: boolean,
): Unsupported | undefined {
  const gap = info.passiveK1Activities?.gap ?? form4797GapOf(info) ?? info.lateOwnerRentals?.gap;
  if (gap) return unsupported(gap);
  return readsLine6 ? line6Gap(read, info) : undefined;
}
