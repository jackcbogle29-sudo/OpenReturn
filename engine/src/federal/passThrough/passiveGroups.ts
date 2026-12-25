/*
 * The passive activities of one partnership or S corporation K-1. Passive: a
 * trade or business the owner did not materially participate in, unless it
 * trades securities or commodities for its owners' account (businessIsPassive),
 * and every rental unless a real estate professional materially participated in
 * it (irs-1065k1-inst-2025::sec::passive-activity-limitations::b01, ::b08;
 * irs-1120sk1-inst-2025::sec::passive-activity-limitations::b01, ::b08).
 *
 * The instructions name "trade or business activity, rental real estate
 * activity, rental activity other than rental real estate" as different
 * activities (irs-1065k1-inst-2025::sec::passive-activity-limitations::b04), so
 * boxes 1, 2 and 3 of one K-1 are up to three of them, each with its own carried
 * loss and answers. passiveActivity.ts makes their Form 8582 rows.
 */

import { businessIsPassive, type K1CarriedPassiveLosses } from "../../facts/kinds/k1Holding.js";
import { roundDollars, sum } from "../../money.js";
import { activityTypeOf } from "./activityType.js";
import type { PassThroughEntity, PassThroughItem } from "./items.js";
import { RENTAL_TYPES, type ItemType } from "./itemTypes.js";
import type { StoppedOutcome } from "./limits.js";
import { isPubliclyTraded } from "./publiclyTraded.js";
import { recharacterizationsOf, type Recharacterization } from "./recharacterization.js";
import { unsupportedFor } from "./stageHelpers.js";

/* The activities one K-1 can report: the item type and number of each box, and the name of its carried loss. */
export const K1_ACTIVITIES: ReadonlyArray<{
  type: ItemType;
  box: string;
  carriedAs: keyof K1CarriedPassiveLosses;
}> = [
  { type: "ordinary_business_income", box: "1", carriedAs: "ordinaryBusinessLoss" },
  { type: "net_rental_real_estate_income", box: "2", carriedAs: "netRentalRealEstateLoss" },
  { type: "other_net_rental_income", box: "3", carriedAs: "otherNetRentalLoss" },
];

/* The activity of an item that has an amount (activityType.ts); undefined for any other item. */
export const activityWithAmount = (item: PassThroughItem): ItemType | undefined =>
  (item.amount ?? 0) === 0 ? undefined : activityTypeOf(item);

/* Whether an activity of this K-1 is passive for its owner, before any recharacterization. */
export const isPassiveType = (entity: PassThroughEntity, type: ItemType | undefined): boolean =>
  type !== undefined && (RENTAL_TYPES.includes(type) || businessIsPassive(entity.holding) === true);

/* The items of the K-1's passive activities, before any recharacterization. */
export const passiveItemsOf = (entity: PassThroughEntity, items: ReadonlyArray<PassThroughItem>) =>
  items.filter((item) => isPassiveType(entity, activityWithAmount(item)));

export const carriedPassiveLoss = (entity: PassThroughEntity) =>
  roundDollars(entity.holding?.carriedLosses?.passive ?? 0);

/*
 * A loss with only rental activity does not depend on work in a business.
 * Keep asking when the K-1 shows no activity and no split identifies one.
 */
export function needsBusinessForCarry(entity: PassThroughEntity): boolean {
  if (carriedPassiveLoss(entity) === 0) return false;
  const split = entity.holding?.carriedLosses?.passiveByItem;
  if (split !== undefined) return (split.ordinaryBusinessLoss ?? 0) > 0;
  return !entity.items.some((item) => {
    const type = activityWithAmount(item);
    return type !== undefined && RENTAL_TYPES.includes(type);
  });
}

/* One passive activity: the items that reach the passive stage, the K-1's own, and its carried passive loss. */
export interface PassiveGroup {
  type: ItemType;
  items: PassThroughItem[];
  own: PassThroughItem[];
  carried: number;
}

const FORMER_PASSIVE_GAP =
  "a passive loss carried from an earlier year with no passive item this year (a former passive activity, or one whose kind the K-1 does not show) is not modeled.";

/*
 * The carried passive loss of each activity. With one passive activity the
 * holding's amount is its own; with more, or with none that has an amount this
 * year, last year's Form 8582 says whose it is, and the holding splits the
 * amount (passiveByItem). Waiting while the split is missing or does not add up; a
 * publicly traded partnership is not on that form and needs none.
 */
function carriedByActivity(
  entity: PassThroughEntity,
  passiveTypes: ReadonlyArray<ItemType>,
): Map<ItemType, number> | StoppedOutcome {
  const total = carriedPassiveLoss(entity);
  const split = entity.holding?.carriedLosses?.passiveByItem;
  if (split === undefined && total === 0) return new Map();
  if (split === undefined && passiveTypes.length === 1) return new Map([[passiveTypes[0], total]]);
  const formerPassive = passiveTypes.length === 0 && businessIsPassive(entity.holding) === false;
  if (split === undefined && formerPassive) return unsupportedFor(entity, [], FORMER_PASSIVE_GAP);
  // A publicly traded partnership's activities are one pool: whose loss it is changes no line.
  if (split === undefined && isPubliclyTraded(entity)) {
    return new Map([[passiveTypes[0] ?? K1_ACTIVITIES[0].type, total]]);
  }
  if (split === undefined || roundDollars(sum(...Object.values(split))) !== total) {
    return { kind: "waiting", factKeys: [entity.holdingKey] };
  }
  const carried = K1_ACTIVITIES.map(({ type, carriedAs }): [ItemType, number] => [
    type,
    roundDollars(split[carriedAs] ?? 0),
  ]).filter(([, amount]) => amount > 0);
  // A loss the business carried from a year when it was passive, and it is not this year.
  return carried.every(([type]) => isPassiveType(entity, type))
    ? new Map(carried)
    : unsupportedFor(entity, [], FORMER_PASSIVE_GAP);
}

/* The K-1's passive activities in the order of its boxes, or why its carried loss has no place. */
export function passiveGroupsOf(
  entity: PassThroughEntity,
  items: ReadonlyArray<PassThroughItem>,
): PassiveGroup[] | StoppedOutcome {
  const present = new Set(
    passiveItemsOf(entity, [...entity.items, ...items]).map((item) => activityWithAmount(item)),
  );
  const types = K1_ACTIVITIES.map(({ type }) => type);
  const carried = carriedByActivity(
    entity,
    types.filter((type) => present.has(type)),
  );
  if (!(carried instanceof Map)) return carried;
  return types
    .filter((type) => present.has(type) || carried.has(type))
    .map((type) => ({
      type,
      items: items.filter((item) => activityWithAmount(item) === type),
      own: entity.items.filter((item) => activityWithAmount(item) === type),
      carried: carried.get(type) ?? 0,
    }));
}

/* What recharacterization.ts decides for each activity, in order; not asked of a publicly traded partnership. */
export function recharacterizationsIn(
  entity: PassThroughEntity,
  groups: ReadonlyArray<PassiveGroup>,
): Recharacterization[] {
  if (isPubliclyTraded(entity)) return groups.map(() => ({ kind: "passive" }));
  return recharacterizationsOf(
    entity.holding,
    groups.map(({ type, own, carried }) => ({
      rental: RENTAL_TYPES.includes(type),
      items: own,
      carried,
    })),
  );
}

/* The activities whose net income is nonpassive after all, from the K-1's own items. */
function recharacterizedTypes(entity: PassThroughEntity): ItemType[] {
  const groups = passiveGroupsOf(entity, entity.items);
  if (!Array.isArray(groups)) return [];
  const decisions = recharacterizationsIn(entity, groups);
  return groups.flatMap(({ type }, index) =>
    decisions[index].kind === "nonpassive" ? [type] : [],
  );
}

/*
 * An allowed item of a K-1 that Schedule E Part II reports as passive (columns
 * (g) and (h)); a released disposition's losses stay passive, and the net gain
 * portion of a publicly traded partnership is not. A beneficiary's K-1 has no
 * row there.
 */
export function isPassiveItem(entity: PassThroughEntity, item: PassThroughItem): boolean {
  if (entity.form === "1041" || item.ptpNetGain === true) return false;
  if (item.passiveCarryover === true) return true;
  const type = activityWithAmount(item);
  return (
    type !== undefined &&
    isPassiveType(entity, type) &&
    !recharacterizedTypes(entity).includes(type)
  );
}
