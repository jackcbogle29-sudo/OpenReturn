/*
 * Which line of the Unrecaptured Section 1250 Gain Worksheet (Schedule D line 19)
 * takes a K-1's unrecaptured section 1250 gain: box 9c of a partnership's K-1, box
 * 8c of an S corporation's, box 4c of a trust's (schedule-d/partIII.ts).
 *
 * DECISION (2026-12-23, by the author, schedule-d-7): line 5 takes the gain on the
 * entity's own property, as far as Form 4797 line 7 has a gain; every other gain goes
 * on line 11 in full. A K-1 with no section 1231 amount (box 10, or box 9 of an S
 * corporation's) has only the second. On any other, the kind that the statement gives
 * the amount decides; with no kind it is the first when the section 1231 gain covers
 * it, and a question when it does not.
 * - Text A: "If the partnership reports only unrecaptured section 1250 gain from the
 *   sale or exchange of its business assets, it'll enter a dollar amount in box 9c"
 *   (irs-1065k1-inst-2025::sec::box-9c-unrecaptured-section-1250-gain::b01), and that
 *   is line 5.
 * - Text B: gain "from the sale or exchange of an interest in a partnership" is on
 *   line 10 and gain "from an estate, trust, regulated investment company (RIC), or
 *   real estate investment trust (REIT) on line 11" (the same block). Both count
 *   without a Form 4797; line 5 is skipped with no "gain on Form 4797, line 7"
 *   (irs-1040sd-inst-2025::sec::unrecaptured-section-1250-gain-worksheet-line-19::b01).
 * A gain on business assets is a section 1231 gain, so a K-1 with none has its box 9c
 * gain inside box 9a. An amount above the section 1231 gain can be both: such a gain
 * inside box 9a, or a building's gain that box 10 shows less a loss on other property.
 * Line 13 adds lines 10, 11 and 12 alike, so which one takes it changes no tax.
 */

import type { K1BoxKind } from "../../facts/kinds/scheduleK1.js";
import { sum } from "../../money.js";
import { isSection1231 } from "./activityType.js";
import type { PassThroughEntity, PassThroughItem } from "./items.js";

/* The entity's own property: its business's, or a rental's. */
const OWN_PROPERTY: ReadonlyArray<K1BoxKind> = ["business", "rental_real_estate", "other_rental"];

/* An amount and the K-1 it is on. */
interface ReceivedAmount {
  entity: PassThroughEntity;
  item: PassThroughItem;
}

const section1231Items = ({ items }: PassThroughEntity) =>
  items.filter((item) => isSection1231(item) && item.amount !== 0);

/* The gain is on the entity's own property, for worksheet line 5. */
export function isOfBusinessAssets({ entity, item }: ReceivedAmount): boolean {
  if (entity.form === "1041" || section1231Items(entity).length === 0) return false;
  return item.kind === undefined || OWN_PROPERTY.includes(item.kind);
}

/*
 * The amounts next to a section 1231 amount that only the statement can place: printed
 * STMT, or with no kind and more than the section 1231 gain.
 */
export function unrecaptured1250Unplaced(entity: PassThroughEntity): PassThroughItem[] {
  const section1231 = section1231Items(entity);
  if (entity.form === "1041" || section1231.length === 0) return [];
  const gains = entity.items.filter((item) => item.type === "unrecaptured_section_1250_gain");
  const [unread, read] = [gains.filter(isUnread), gains.filter((item) => !isUnread(item))];
  const unnamed = read.filter((item) => item.kind === undefined);
  const isCovered =
    section1231.some(isUnread) || amountOf(unnamed) <= Math.max(0, amountOf(section1231));
  return [...unread, ...(isCovered ? [] : unnamed)];
}

const isUnread = ({ amount }: PassThroughItem) => amount === undefined;
const amountOf = (items: ReadonlyArray<PassThroughItem>) =>
  sum(...items.map(({ amount }) => amount));
