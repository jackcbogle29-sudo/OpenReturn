/*
 * Which activity of a partnership or an S corporation a K-1 item belongs to: its
 * trade or business (box 1), its rental real estate (box 2) or its other rentals
 * (box 3), named by that box's item type. The passive rules and net investment
 * income ask it of every item that is not portfolio income.
 *
 * A net section 1231 gain or loss (Form 1065 box 10, Form 1120-S box 9) "is
 * generally passive if it's from a: Rental activity, or Trade or business
 * activity in which you didn't materially participate"
 * (irs-1065k1-inst-2025::sec::box-10-net-section-1231-gain-loss::b01,
 * irs-1120sk1-inst-2025::sec::box-9-net-section-1231-gain-loss::b01, ::b02), and
 * the box does not say which. It is the activity of the K-1's only one of boxes
 * 1, 2 and 3; with more than one, the entity's statement "will identify the
 * section 1231 gain (loss) from each activity" (the same blocks), and the K-1
 * fact states it (K1_BOX_KINDS).
 */

import { businessIsPassive } from "../../facts/kinds/k1Holding.js";
import type { K1BoxKind } from "../../facts/kinds/scheduleK1.js";
import type { PassThroughEntity, PassThroughItem } from "./items.js";
import { RENTAL_TYPES, type ItemType } from "./itemTypes.js";

/* A trade or business item (boxes 1, 10, 11, 12 and 13's deductions). */
const BUSINESS_TYPES: ReadonlyArray<ItemType> = [
  "ordinary_business_income",
  "other_income",
  "section_179_deduction",
  "other_deduction",
];

const ACTIVITY_OF_KIND: Partial<Record<K1BoxKind, ItemType>> = {
  business: "ordinary_business_income",
  rental_real_estate: "net_rental_real_estate_income",
  other_rental: "other_net_rental_income",
};

export const isSection1231 = (item: Pick<PassThroughItem, "type">) =>
  item.type === "net_section_1231_gain";

/*
 * The item's activity, undefined for an item of none. A section 1231 amount with
 * no kind is the business's: openFacts.ts asks for the kind when that matters.
 */
export function activityTypeOf(item: Pick<PassThroughItem, "type" | "kind">): ItemType | undefined {
  if (isSection1231(item)) return ACTIVITY_OF_KIND[item.kind ?? "business"];
  if (RENTAL_TYPES.includes(item.type)) return item.type;
  return BUSINESS_TYPES.includes(item.type) ? "ordinary_business_income" : undefined;
}

const kindsAmong = (items: ReadonlyArray<PassThroughItem>) =>
  (Object.entries(ACTIVITY_OF_KIND) as Array<[K1BoxKind, ItemType]>)
    .filter(([, type]) => items.some((item) => item.type === type))
    .map(([kind]) => kind);

/* The items with each section 1231 amount given the kind of the K-1's only activity, when it has one. */
export function withSection1231Kind(
  items: PassThroughItem[],
  onK1: ReadonlyArray<PassThroughItem>,
): PassThroughItem[] {
  const kinds = kindsAmong([...onK1, ...items]);
  if (kinds.length !== 1) return items;
  return items.map((item) =>
    isSection1231(item) && item.kind === undefined ? { ...item, kind: kinds[0] } : item,
  );
}

/*
 * A section 1231 amount whose activity the K-1 does not show, and it decides
 * something: more than one of boxes 1 to 3, or none and an owner whose business
 * (one that trades for its owners' account too) or rental can be nonpassive. For
 * any other owner both are passive.
 */
function kindDecides({ holding, items, priorYearItems }: PassThroughEntity): boolean {
  if (kindsAmong([...items, ...priorYearItems]).length > 1) return true;
  return businessIsPassive(holding) === false || holding?.realEstateProfessional === true;
}

const withoutKind = (item: PassThroughItem) =>
  isSection1231(item) && item.kind === undefined && item.amount !== 0;

/* This year's section 1231 amount needs its kind: the K-1 fact is asked again. */
export const section1231KindMissing = (entity: PassThroughEntity): boolean =>
  entity.items.some(withoutKind) && kindDecides(entity);

/*
 * The section 1231 amounts the engine cannot give an activity: the statement calls
 * one something else, or it is a loss carried from an earlier year (`carried`),
 * which the holding keeps without its activity.
 */
export const section1231WithoutActivity = (
  entity: PassThroughEntity,
  carried: ReadonlyArray<PassThroughItem>,
): PassThroughItem[] => [
  ...entity.items.filter((item) => isSection1231(item) && activityTypeOf(item) === undefined),
  ...carried.filter((item) => withoutKind(item) && kindDecides(entity)),
];

/*
 * The name of a K-1's activity on Form 4797's list of activities
 * (4797/activities.ts) and on Form 8582's rows (passiveActivity.ts), in the form of
 * a fact key. One K-1 can have three.
 */
export const activityKey = (entity: Pick<PassThroughEntity, "key">, type: ItemType): string =>
  `${entity.key}:${type}`;

export const k1ActivityKey = (
  entity: Pick<PassThroughEntity, "key">,
  item: Pick<PassThroughItem, "type" | "kind">,
): string => activityKey(entity, activityTypeOf(item) ?? item.type);

/* Whether such a name is an activity of the K-1 with this fact key. */
export const isActivityOfK1 = (activityKey: string, k1Key: string): boolean =>
  activityKey.startsWith(`${k1Key}:`);
