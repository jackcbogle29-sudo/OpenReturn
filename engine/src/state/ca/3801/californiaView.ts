/*
 * A Schedule K-1 in California's amounts (resolver side), so that the federal rules can
 * run on it (californiaLimits.ts, californiaK1s.ts). The owner states what the California
 * Schedule K-1 (565, 568 or 100S) counts otherwise, on the K-1's holding and in facts of
 * their own:
 * - column (c) of what goes on Schedule E, one amount (californiaScheduleEAdjustment);
 * - the section 1231 amount and the capital gain, column (d) (californiaSection1231Gain,
 *   californiaCapitalGain): their own schedules take them, and they move the basis;
 * - California's own prior year unallowed passive loss (caPassiveCarryover.ts);
 * - California's basis of an interest that was sold (k1SaleBasis.ts).
 * California's basis at the start of the year, and what its basis and at-risk limits
 * held back earlier, are not asked for (QUESTIONS.md item 15).
 *
 * An amount that is stated for the whole K-1 can belong to one of several activities. The
 * view then has the right total, on any one of them, and rowsGap says why FTB 3801 cannot
 * have the K-1's rows.
 */

import {
  makeCaPassiveCarryoverKey,
  type K1HoldingFactValue,
  type caPassiveCarryoverOf,
} from "../../../facts/index.js";
import { businessIsPassive } from "../../../facts/kinds/k1Holding.js";
import {
  activityTypeOf,
  isSection1231,
  withSection1231Kind,
} from "../../../federal/passThrough/activityType.js";
import { carriedAtRiskItems } from "../../../federal/passThrough/atRisk.js";
import { mayBePassive, withPassiveDeductions } from "../../../federal/passThrough/form8582Rows.js";
import type { PassThroughEntity, PassThroughItem } from "../../../federal/passThrough/items.js";
import { labelOf, roleOf, type ItemType } from "../../../federal/passThrough/itemTypes.js";
import {
  carriedPassiveLoss,
  isPassiveType,
  K1_ACTIVITIES,
  passiveItemsOf,
} from "../../../federal/passThrough/passiveGroups.js";
import { isPubliclyTraded } from "../../../federal/passThrough/publiclyTraded.js";
import { routeOf } from "../../../federal/passThrough/routes.js";
import { guaranteedPaymentsOnce } from "../../../federal/schedule-e/partII.js";
import { atLeast, roundDollars, sum } from "../../../money.js";
import { SCHEDULE_E_ROUTES } from "../k1California.js";
import { californiaBasesMissing, californiaGainDifference } from "../k1SaleBasis.js";

export type Facts = Parameters<typeof caPassiveCarryoverOf>[0];

export interface CaliforniaAmounts {
  /* The K-1 with California's amounts in place of the federal ones; an open answer counts as no difference. */
  view: PassThroughEntity;
  /* False: every amount is the federal one, and so is what the limits allow. */
  differs: boolean;
  /* The answers that are still open. */
  waitsOn: string[];
  /* A passive activity, or one that may be, on either return. */
  passive: boolean;
  /* California has, or may have, a passive loss of this year or of an earlier one. */
  passiveLoss: boolean;
  /* Why Parts IV and V cannot have the K-1's rows; its total is known all the same. */
  rowsGap?: string;
  /* The basis and at-risk limits need an amount that is not asked for: no loss can go through them. */
  limitsUnknown: boolean;
}

const SPLIT =
  "California's Schedule E adjustment, its section 1231 gain or its loss carried from 2024 is stated in one amount, and the K-1 has more than one activity on Schedule E. FTB 3801 needs the amount of each.";
const NO_ITEM =
  "the California Schedule K-1 has an amount for Schedule E, and the federal K-1 has nothing in boxes 1 to 3: whether it is from the business you work in or from a rental, whose losses are limited, is not known.";
export const SECTION_1231 =
  "a section 1231 loss, or several section 1231 amounts, of a passive activity. FTB 3801 decides how much of the loss goes on Schedule D-1 (ca-540-sched-d1-inst-2025::sec::b-special-rules::b07), which is not modeled for a K-1.";

export const isOnScheduleE =
  ({ form }: PassThroughEntity) =>
  ({ type, amount }: PassThroughItem) => {
    const route = routeOf(form, type);
    return amount !== 0 && route !== undefined && SCHEDULE_E_ROUTES.includes(route);
  };

/* The items that go on Schedule E, each guaranteed payment once. */
export const onScheduleE = (entity: PassThroughEntity, items: PassThroughItem[]) =>
  guaranteedPaymentsOnce(items.filter(isOnScheduleE(entity)));

/* Income less losses and deductions, in whole dollars. */
export const netOf = (items: PassThroughItem[]) =>
  sum(
    ...items.map(({ type, amount = 0 }) =>
      roundDollars(roleOf(type) === "deduction" ? -Math.abs(amount) : amount),
    ),
  );

export const adjustmentOf = ({ holding }: PassThroughEntity) =>
  roundDollars(holding?.californiaScheduleEAdjustment ?? 0);

export const isCapitalGain = ({ type }: PassThroughItem) =>
  type === "net_short_term_capital_gain" || type === "net_long_term_capital_gain";

/* What a stated California amount is above the federal K-1's items of its kind; 0 while it is not stated. */
const above = (stated: number | undefined, items: PassThroughItem[]) =>
  stated === undefined ? 0 : roundDollars(stated) - netOf(items);
const section1231Difference = ({ holding, items }: PassThroughEntity) =>
  above(holding?.californiaSection1231Gain, items.filter(isSection1231));
const capitalGainDifference = ({ holding, items }: PassThroughEntity) =>
  above(holding?.californiaCapitalGain, items.filter(isCapitalGain));

const newItem = (entity: PassThroughEntity, type: ItemType, box: string): PassThroughItem => ({
  entityKey: entity.key,
  type,
  box,
  amount: 0,
  label: labelOf(type),
});

/* The activities that a California amount can belong to; undefined for income that is no activity's. */
type Activities = ReadonlyArray<ItemType | undefined>;

/* Whose the amount is decides nothing with no passive activity among them, with one activity, or in the one pool of a publicly traded partnership. */
function isPlaced(entity: PassThroughEntity, activities: Activities): boolean {
  const passive = activities.filter((type) => isPassiveType(entity, type)).length;
  const isOne = new Set(activities).size === 1 || isPubliclyTraded(entity);
  return passive === 0 || (passive === activities.length && isOne);
}

/* The part of the amount that the passive ones have at the least. */
function leastPassivePart(entity: PassThroughEntity, activities: Activities, amount: number) {
  const passive = activities.filter((type) => isPassiveType(entity, type)).length;
  if (passive === 0) return 0;
  return passive === activities.length ? amount : Math.min(0, amount);
}

/* Boxes 1 to 3 that the K-1 prints with a 0: no item of it, but it says what the entity does. */
const printedActivities = (entity: PassThroughEntity) =>
  K1_ACTIVITIES.filter(({ box }) => entity.k1.boxes.some((entry) => entry.box === box)).map(
    ({ type, box }) => newItem(entity, type, box),
  );

/*
 * Column (c): the item that takes it, and the activities it can belong to. When the federal
 * K-1 has no amount for Schedule E, it is the activity's whose box prints 0. With none, it
 * is the business's of an owner who does not work in it, for whom the entity's every
 * activity is passive; for one who does, it can be a rental's too. Box 4c is the total of
 * boxes 4a and 4b, and takes it only when it is alone.
 */
function placeOf(entity: PassThroughEntity): {
  item: PassThroughItem;
  activities: Activities;
  /* Why the form cannot take the amount when its activity decides something. */
  gap: string;
} {
  const own = entity.items.filter(isOnScheduleE(entity));
  const places = own.length > 0 ? own : printedActivities(entity);
  if (places.length > 0) {
    const item = places.find(({ type }) => type !== "guaranteed_payments_total") ?? places[0];
    return { item, activities: places.map(activityTypeOf), gap: SPLIT };
  }
  const item = newItem(entity, "ordinary_business_income", "1");
  const works = businessIsPassive(entity.holding) === false;
  const activities = works ? K1_ACTIVITIES.map(({ type }) => type) : [item.type];
  return { item, activities, gap: NO_ITEM };
}

/* The activities that California's difference in the section 1231 amount can belong to: the federal amount's, or any of the K-1's. */
function section1231Activities({ items }: PassThroughEntity): Activities {
  const own = items.filter(isSection1231);
  if (own.length > 0) return own.map(activityTypeOf);
  const onK1 = K1_ACTIVITIES.map(({ type }) => type).filter((type) =>
    items.some((item) => item.type === type),
  );
  return onK1.length > 0 ? onK1 : ["ordinary_business_income"];
}

/* The items with an amount added to one of them, which can be a new one. */
function withAdded(items: PassThroughItem[], to: PassThroughItem, amount: number) {
  if (amount === 0) return items;
  return (items.includes(to) ? items : [...items, to]).map((item) =>
    item === to ? { ...item, amount: sum(item.amount, amount) } : item,
  );
}

/* The items with California's capital gain and section 1231 amount. */
function withCaliforniaGains(entity: PassThroughEntity, items: PassThroughItem[]) {
  const [capital, business] = entity.form === "1120-S" ? ["8a", "9"] : ["9a", "10"];
  const gain = items.find(isCapitalGain) ?? newItem(entity, "net_long_term_capital_gain", capital);
  const [section1231] = withSection1231Kind(
    [newItem(entity, "net_section_1231_gain", business)],
    items,
  );
  const added = withAdded(items, gain, capitalGainDifference(entity));
  return withAdded(
    added,
    items.find(isSection1231) ?? { kind: "business", ...section1231 },
    section1231Difference(entity),
  );
}

/* Why FTB 3801 cannot take what California counts otherwise of a passive section 1231 amount. */
function section1231Gap(entity: PassThroughEntity): string | undefined {
  const difference = section1231Difference(entity);
  const activities = section1231Activities(entity);
  if (leastPassivePart(entity, activities, -Math.abs(difference)) === 0) return undefined;
  const isLoss = (entity.holding?.californiaSection1231Gain ?? 0) < 0;
  if (isLoss || entity.items.filter(isSection1231).length > 1) return SECTION_1231;
  return isPlaced(entity, activities) ? undefined : SPLIT;
}

/*
 * Income less losses of the K-1's passive activities at the least that California can
 * have. At 0 or above every loss is allowed, whichever activity it is in ("If line 3 shows
 * income, all of your losses are allowed", ca-3801-inst-2025::sec::part-i::b01).
 */
const leastPassiveNet = (entity: PassThroughEntity): number =>
  netOf(passiveItemsOf(entity, entity.items)) +
  leastPassivePart(entity, placeOf(entity).activities, adjustmentOf(entity)) +
  leastPassivePart(entity, section1231Activities(entity), section1231Difference(entity));

/*
 * California's carried loss as the holding has the federal one, with the activity it
 * is from: the K-1's only one this year or in the federal split, the business of an
 * owner who does not work in it when there is none, any one of a publicly traded
 * partnership's. `split` is false when nobody can tell.
 */
function californiaCarriedLosses(
  entity: PassThroughEntity,
  items: PassThroughItem[],
  passive: number,
): { carriedLosses: K1HoldingFactValue["carriedLosses"]; split: boolean } {
  const { holding } = entity;
  const federal = holding?.carriedLosses?.passiveByItem ?? {};
  const types = new Set([
    ...passiveItemsOf(entity, [...entity.items, ...items]).map(activityTypeOf),
    ...K1_ACTIVITIES.filter(({ carriedAs }) => (federal[carriedAs] ?? 0) > 0).map(
      ({ type }) => type,
    ),
  ]);
  if (types.size === 0 && businessIsPassive(holding)) types.add("ordinary_business_income");
  const several = types.size > 1 && !isPubliclyTraded(entity) && passive > 0;
  if (several && passive === carriedPassiveLoss(entity)) {
    return { carriedLosses: holding?.carriedLosses, split: true };
  }
  const [first] = types;
  const activity = K1_ACTIVITIES.find(({ type }) => type === first);
  return {
    carriedLosses: {
      ...holding?.carriedLosses,
      passive,
      passiveByItem: activity && { [activity.carriedAs]: passive },
    },
    split: !several,
  };
}

/*
 * The holding with California's carried loss and gain on the sale. What its carried loss
 * is above the federal one, earlier losses may have taken off its basis too, so the
 * basis at the start is lower by that much.
 */
function californiaHolding(
  { holding }: PassThroughEntity,
  carriedLosses: K1HoldingFactValue["carriedLosses"],
  lowerBasis: number,
  gainDifference: number,
): K1HoldingFactValue {
  const less = (basis: number | undefined) =>
    basis === undefined ? undefined : atLeast(0, basis - lowerBasis);
  const gain = holding?.gainOnDisposition;
  return {
    ...holding,
    carriedLosses,
    partnershipBasisAtStart: less(holding?.partnershipBasisAtStart),
    stockBasisAtStart: less(holding?.stockBasisAtStart),
    gainOnDisposition: gain === undefined ? undefined : sum(gain, gainDifference),
  };
}

/* The lower basis cannot be taken off one amount: loans or the at-risk amounts are beside it. */
const basisNotInOneAmount = ({ holding }: PassThroughEntity, lowerBasis: number) =>
  lowerBasis > 0 &&
  (holding?.allInvestmentAtRisk === false ||
    (holding?.stockBasisAtStart ?? lowerBasis) < lowerBasis);

/* The answers about California's amounts that the holding or a fact of its own does not have yet. */
function openAnswers(facts: Facts, entity: PassThroughEntity, passive: boolean): string[] {
  const { key, holdingKey, holding } = entity;
  const has1231 = passive && passiveItemsOf(entity, entity.items).some(isSection1231);
  const holdingWaits =
    (holding?.californiaScheduleEAdjustment === undefined &&
      onScheduleE(entity, entity.items).length > 0) ||
    (has1231 && holding?.californiaSection1231Gain === undefined);
  return [
    ...(holdingWaits ? [holdingKey] : []),
    ...(passive && entity.californiaCarriedLoss === undefined
      ? [makeCaPassiveCarryoverKey(key)]
      : []),
    ...(passive ? californiaBasesMissing(facts, holding) : []),
  ];
}

/* The K-1 with California's amounts in place of the federal ones. With no difference it is the federal K-1. */
export function californiaAmountsOf(facts: Facts, entity: PassThroughEntity): CaliforniaAmounts {
  const beneficiary = entity.form === "1041";
  const adjustment = adjustmentOf(entity);
  const place = placeOf(entity);
  const adjusted = beneficiary ? entity.items : withAdded(entity.items, place.item, adjustment);
  const items = withCaliforniaGains(entity, adjusted);
  const least = leastPassiveNet(entity);
  const passive =
    !beneficiary &&
    ((entity.californiaCarriedLoss ?? 0) > 0 ||
      least < 0 ||
      mayBePassive(entity) ||
      mayBePassive({ ...entity, items }));

  const federalCarried = carriedPassiveLoss(entity);
  const carried = passive
    ? roundDollars(entity.californiaCarriedLoss ?? federalCarried)
    : federalCarried;
  const gainDifference = passive ? californiaGainDifference(facts, entity.holding) : 0;
  const differs =
    adjustment !== 0 ||
    carried !== federalCarried ||
    gainDifference !== 0 ||
    section1231Difference(entity) !== 0 ||
    capitalGainDifference(entity) !== 0;

  // The recorded sale has the federal basis: the two are not compared (saleBasis.ts).
  const own = { ...entity, items, dispositionSaleBases: undefined };
  const lowerBasis = atLeast(0, carried - federalCarried);
  const { carriedLosses, split } = californiaCarriedLosses(entity, items, carried);
  const { dispositionSaleGain: gain } = entity;
  const passiveView = {
    ...own,
    holding: californiaHolding(entity, carriedLosses, lowerBasis, gainDifference),
    dispositionSaleGain: gain === undefined ? undefined : sum(gain, gainDifference),
  };
  const view = !differs ? entity : passive ? passiveView : own;

  const placed = adjustment === 0 || beneficiary || isPlaced(entity, place.activities);
  const rowsGap = !placed
    ? place.gap
    : (section1231Gap(entity) ?? (split ? undefined : SPLIT));
  const heldBackEarlier = entity.priorYearItems.length + carriedAtRiskItems(entity).length > 0;
  return {
    view,
    differs,
    waitsOn: openAnswers(facts, entity, passive),
    passive,
    passiveLoss: rowsGap === undefined ? withPassiveDeductions(view) : carried > 0 || least < 0,
    rowsGap,
    limitsUnknown: differs && (heldBackEarlier || basisNotInOneAmount(entity, lowerBasis)),
  };
}

/*
 * The K-1 in California's amounts for the rules that ask about it (k1Questions/index.ts),
 * since California can have a loss, or net income, where the federal K-1 has none;
 * undefined for a beneficiary's K-1, and while an answer is missing.
 */
export function californiaViewOf(
  facts: Facts,
  entity: PassThroughEntity,
): PassThroughEntity | undefined {
  if (entity.form === "1041") return undefined;
  const { view, waitsOn } = californiaAmountsOf(facts, entity);
  return waitsOn.length === 0 ? view : undefined;
}
