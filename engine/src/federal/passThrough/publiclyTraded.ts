/*
 * A publicly traded partnership (PTP): "The passive activity limitations are
 * applied separately for items ... from each PTP" and "Don't report passive
 * income, gains, or losses from a PTP on Form 8582"
 * (irs-1065k1-inst-2025::sec::passive-activity-limitations::b10;
 * usc-26-2025::sec::s469::k-1). So each one is a pool of its own: this year's
 * passive income, gain and losses with its carried losses give an overall gain
 * or loss (::b11). The special allowance does not apply to it (s469::k-1), nor
 * do the rules that recharacterize net income: its net gain is nonpassive
 * already. passiveActivity.ts sorts it, passive.ts allows its losses.
 */

import { prorateDollars, roundDollars, sum } from "../../money.js";
import { isSection1231 } from "./activityType.js";
import type { PassThroughEntity, PassThroughItem } from "./items.js";

export const isPubliclyTraded = ({ k1 }: Pick<PassThroughEntity, "k1">): boolean =>
  k1.form === "1065" && k1.publiclyTraded === true;

/*
 * "If you have an overall gain, the net gain portion (total gain minus total
 * losses) is nonpassive income. ... report the net gain portion as nonpassive
 * income and the remaining income and the total losses as passive income and
 * loss" (::b11): column (k) and columns (h) and (g) of Schedule E line 28. A
 * gain on the sale of the interest is on Schedule D and a section 1231 gain on
 * Form 4797, so the net gain portion here is no more than the income on Schedule
 * E (own reading: the text does not say which form's income is the net gain
 * portion). Several income items share it in proportion. An item with both parts
 * becomes two.
 */
export function withNetGainPortion(
  items: ReadonlyArray<PassThroughItem>,
  overallGain: number,
): PassThroughItem[] {
  const income = items.filter((item) => (item.amount ?? 0) > 0 && !isSection1231(item));
  const amounts = income.map((item) => roundDollars(item.amount ?? 0));
  const shares = prorateDollars(Math.min(overallGain, sum(...amounts)), amounts);
  return items.flatMap((item) => {
    const index = income.indexOf(item);
    const share = index < 0 ? 0 : shares[index];
    if (share === 0) return [item];
    const rest = share === amounts[index] ? 0 : (item.amount ?? 0) - share;
    const netGain = { ...item, amount: (item.amount ?? 0) - rest, ptpNetGain: true };
    return rest === 0 ? [netGain] : [netGain, { ...item, amount: rest }];
  });
}
