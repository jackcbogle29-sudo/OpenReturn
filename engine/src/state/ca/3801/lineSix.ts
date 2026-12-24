/*
 * Line 6: "Enter your modified federal adjusted gross income from federal Form
 * 8582, line 6" (ca-3801-inst-2025::sec::part-ii::b02), figured "If you have
 * not already done so" (::part-ii::b01). Federal Form 8582 needs line 6 only
 * with a net passive loss, so its rule (federal/8582/magi.ts) leaves every
 * passive amount out. FTB 3801 opens Part II on a California loss, which can
 * come with federal net passive income: that income stays in.
 */

import {
  form4797AmountsOf,
  overallOf,
  rentalDispositionState,
} from "../../../federal/8582/activities.js";
import { modifiedAgiBeforeFloor, type MagiFields } from "../../../federal/8582/magi.js";
import { selfRentalState } from "../../../federal/rentals/passive.js";
import type { RentalProperty } from "../../../federal/schedule-e/filingInfo.js";
import { line21OfProperty } from "../../../federal/schedule-e/lines.js";
import { atLeast, numberOrBlank, sum } from "../../../money.js";
import type { Form3801FilingInfo } from "./filingInfo.js";

const files8582 = (info: Form3801FilingInfo) => info.mustFile?.["form-8582"]?.value === true;

/*
 * A federally passive property's line 21 and Form 4797 amounts; 0 for one that
 * line 6 already counts: a recharacterized self-rental, or a rental sold whole at
 * an overall loss.
 */
function passiveNet(
  form: MagiFields,
  info: Form3801FilingInfo,
  property: RentalProperty,
): number | undefined {
  if (property.passive === false) return 0;
  const net = line21OfProperty((fieldId) => form[fieldId], property);
  if (property.passive === undefined || net === undefined) return undefined;
  const disposition = rentalDispositionState(property, info, net);
  if (disposition === "waits") return undefined;
  const counted =
    disposition === "overall_loss" || selfRentalState(property.value, net) === "recharacterized";
  if (counted) return 0;
  return net + sum(...form4797AmountsOf(info, property.factKey).map((entry) => entry.net));
}

/*
 * Federal net passive income, 0 with a net passive loss; undefined while it
 * waits. With Form 8582, its line 3. Without it no passive activity has a
 * federal loss or carryover that Form 8582 limits, so it is the passive
 * properties' line 21 and Form 4797 amounts and the K-1s' rows. A farm rental is a gap over the whole
 * form before this (formScope.ts).
 */
export function federalNetPassiveIncome(
  form: MagiFields,
  info: Form3801FilingInfo,
): number | undefined {
  if (files8582(info)) {
    const line3 = numberOrBlank(form["form-8582.0.line.3_combined"]);
    return line3 === undefined ? undefined : atLeast(0, line3);
  }
  const amounts = (info.rentalProperties ?? []).map((property) => passiveNet(form, info, property));
  if (amounts.includes(undefined)) return undefined;
  const k1s = (info.passiveK1Activities?.rows ?? []).map(overallOf);
  return atLeast(0, sum(...amounts, ...k1s));
}

/*
 * DECISION (2026-12-02, by the author, 3801-1): FTB 3801 line 6 keeps federal
 * net passive income in federal modified AGI.
 * - Text A, Form 8582 line 6: "combine all the amounts used to figure adjusted
 *   gross income, except don't take into account: • Any passive activity loss
 *   as defined in section 469(d)(1)" (irs-8582-inst-2025::sec::line-6::b01).
 *   With net passive income there is no passive activity loss.
 * - Text B, Pub. 925: modified AGI is figured without "Passive activity
 *   income or loss included on Form 8582" (irs-pub-925-2025::sec::rental-activities::b10).
 * The engine follows Text A, the form's own instruction, which section
 * 469(i)(3)(E)(iv) states ("any passive activity loss"), as federal Form
 * 8582-CR line 10 does (federal/8582-cr/returnInputs.ts). Line 6 before its
 * floor at zero; undefined while a part waits.
 */
export function line6Magi(form: MagiFields, info: Form3801FilingInfo): number | undefined {
  const withoutPassive = modifiedAgiBeforeFloor(form, info);
  const passiveIncome = federalNetPassiveIncome(form, info);
  if (withoutPassive === undefined || passiveIncome === undefined) return undefined;
  return withoutPassive + passiveIncome;
}
