/*
 * A publicly traded partnership (PTP): "The passive activity limitations are
 * applied separately for items ... from each PTP" and "Don't report passive
 * income, gains, or losses from a PTP on Form 8582"
 * (irs-1065k1-inst-2025::sec::passive-activity-limitations::b10;
 * usc-26-2025::sec::s469::k-1). So each one is a pool of its own. The special
 * allowance does not apply to it (s469::k-1), nor do the rules that recharacterize
 * net income: its net gain is nonpassive already. passiveActivity.ts sorts it,
 * passive.ts applies the pool's rule:
 *
 * - One partnership is one pool, however many K-1s it sends: units in two
 *   accounts, or two spouses', come on two K-1s with one EIN (poolOf).
 * - In the pool: this year's passive items, the carried passive losses, and the
 *   gain or loss on the sale of all the units of an account, which is a gain or
 *   loss from the partnership's activities (cfr-26-2025::sec::s1.469-2t::e-3-ii-A).
 *   A partnership with no passive activity has no pool: a loss on its units is a
 *   capital loss like any other.
 * - Overall gain: every loss is allowed (::b11).
 * - Overall loss, units left in some account: the losses, a sale's among them, are
 *   allowed up to the income, in proportion (::b12, ::b13). The held-back part of a
 *   loss on a sale would come off Form 8949, which the engine cannot do, so the pool
 *   is then a gap. A loss is never allowed above its own amount, nor turned into income.
 * - Overall loss and every unit sold, in every account: every loss is allowed
 *   (::b14; usc-26-2025::sec::s469::k-3).
 *
 * Two accounts, the first sold: box 1 of 100 and a loss of 5,000 on the sale, box 1
 * of -200 in the second. 100 - 5,000 - 200 = -5,100, and 100 of the 5,200 of losses is
 * allowed: a gap. With box 1 of 6,000 in the first, 800 is net gain and all of the
 * losses count. With the second sold too, all of them count.
 */

import { prorateDollars, roundDollars, sum } from "../../money.js";
import { isSection1231 } from "./activityType.js";
import type { PassThroughEntity, PassThroughItem } from "./items.js";

export const isPubliclyTraded = ({ k1 }: Pick<PassThroughEntity, "k1">): boolean =>
  k1.form === "1065" && k1.publiclyTraded === true;

/* The pool of a partnership's K-1: its EIN, or the K-1 itself while the EIN is not on it. */
export const poolOf = ({ key, ein }: Pick<PassThroughEntity, "key" | "ein">): string =>
  ein.replace(/\D/g, "") || key;

/*
 * The K-1s with item D ("Check if this is a publicly traded partnership (PTP)")
 * checked on each one whose partnership has it on another K-1: the box says what the
 * partnership is, not what the account holds.
 */
export function withTradedMarks(entities: PassThroughEntity[]): PassThroughEntity[] {
  const traded = new Set(entities.filter(isPubliclyTraded).map(poolOf));
  if (traded.size === 0) return entities;
  return entities.map((entity) => {
    const { k1 } = entity;
    return k1.form === "1065" && traded.has(poolOf(entity))
      ? { ...entity, k1: { ...k1, publiclyTraded: true } }
      : entity;
  });
}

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
