/*
 * A Schedule K-1 in California's amounts (resolver side), so that the federal rules can
 * run on it (californiaK1s.ts). The owner states what the California Schedule K-1 (565,
 * 568 or 100S) counts otherwise, on the K-1's holding and in facts of their own:
 * - column (c) of what goes on Schedule E, one amount (californiaScheduleEAdjustment);
 * - the section 1231 amount and the capital gain, column (d) (californiaSection1231Gain,
 *   californiaCapitalGain): their own schedules take them, and they move the basis;
 * - California's own prior year unallowed passive loss (caPassiveCarryover.ts);
 * - California's basis of an interest that was sold (k1SaleBasis.ts).
 * California's basis at the start of the year, and what its basis and at-risk limits
 * held back earlier, are not asked for (QUESTIONS.md item 15).
 */

import {
  caPassiveCarryoverOf,
  makeCaPassiveCarryoverKey,
  type K1HoldingFactValue,
} from "../../../facts/index.js";
import { businessIsPassive } from "../../../facts/kinds/k1Holding.js";
import {
  activityTypeOf,
  isSection1231,
  withSection1231Kind,
} from "../../../federal/passThrough/activityType.js";
import { carriedAtRiskItems } from "../../../federal/passThrough/atRisk.js";
import { mayBePassive } from "../../../federal/passThrough/form8582Rows.js";
import type { PassThroughEntity, PassThroughItem } from "../../../federal/passThrough/items.js";
import { labelOf, roleOf, type ItemType } from "../../../federal/passThrough/itemTypes.js";
import {
  applyLossLimits,
  LIMIT_STAGES,
  type LimitContext,
} from "../../../federal/passThrough/limits.js";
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

/* passive: a passive activity, or one that may be, on either return. */
export type CaliforniaAmounts = { passive: boolean } & (
  | {
      kind: "ready";
      view: PassThroughEntity;
      /* False: every amount is the federal one, and so is what the limits allow. */
      differs: boolean;
    }
  | { kind: "waiting"; factKeys: string[] }
  | { kind: "unsupported"; reason: string }
);

const SPLIT =
  "California's Schedule E adjustment, or its loss carried from 2024, is stated in one amount, and the K-1 has more than one activity on Schedule E. FTB 3801 needs the amount of each.";
const NO_ITEM =
  "the California Schedule K-1 has an amount for Schedule E, and the federal K-1 has nothing in boxes 1 to 3: whether it is from the business you work in or from a rental, whose losses are limited, is not known.";
export const LIMITS =
  "the basis or the at-risk limit holds back, or may hold back, a loss of this year or of an earlier one, and California's amounts are not the federal ones. California applies those limits to its own amounts (ca-565-sched-k1-inst-2025::sec::schedule-k-1-565::b01; ca-3801-inst-2025::sec::c-coordination-with-other-limitations::b01), and California's own basis is not asked for.";
export const SECTION_1231 =
  "a section 1231 loss, or several section 1231 amounts, of a passive activity. FTB 3801 decides how much of the loss goes on Schedule D-1 (ca-540-sched-d1-inst-2025::sec::b-special-rules::b07), which is not modeled for a K-1.";

/* The items that go on Schedule E, each guaranteed payment once. */
export const onScheduleE = ({ form }: PassThroughEntity, items: PassThroughItem[]) =>
  guaranteedPaymentsOnce(
    items.filter((item) => {
      const route = routeOf(form, item.type);
      return item.amount !== 0 && route !== undefined && SCHEDULE_E_ROUTES.includes(route);
    }),
  );

/* Income less losses and deductions, in whole dollars. */
export const netOf = (items: PassThroughItem[]) =>
  sum(
    ...items.map(({ type, amount = 0 }) =>
      roundDollars(roleOf(type) === "deduction" ? -Math.abs(amount) : amount),
    ),
  );

export const adjustmentOf = ({ holding }: PassThroughEntity) =>
  roundDollars(holding?.californiaScheduleEAdjustment ?? 0);

/* The section 1231 amount is a passive activity's; so is one that California alone has. */
const isPassive1231 = (entity: PassThroughEntity) =>
  entity.items.filter(isSection1231).every((item) => isPassiveType(entity, activityTypeOf(item)));

const isCapitalGain = ({ type }: PassThroughItem) =>
  type === "net_short_term_capital_gain" || type === "net_long_term_capital_gain";

/* What a stated California amount is above the federal K-1's items of its kind; 0 while it is not stated. */
const above = (stated: number | undefined, items: PassThroughItem[]) =>
  stated === undefined ? 0 : roundDollars(stated) - netOf(items);
const section1231Difference = ({ holding, items }: PassThroughEntity) =>
  above(holding?.californiaSection1231Gain, items.filter(isSection1231));
const capitalGainDifference = ({ holding, items }: PassThroughEntity) =>
  above(holding?.californiaCapitalGain, items.filter(isCapitalGain));

/*
 * Income less losses of the K-1's passive activities at the least that California can
 * have: all of the adjustment is theirs. Below 0, California has a passive loss,
 * whichever activity it is in; at 0 or above every loss is allowed ("If line 3 shows
 * income, all of your losses are allowed", ca-3801-inst-2025::sec::part-i::b01).
 */
export const leastPassiveNet = (entity: PassThroughEntity): number =>
  netOf(passiveItemsOf(entity, entity.items)) +
  adjustmentOf(entity) +
  (isPassive1231(entity) ? section1231Difference(entity) : 0);

const newItem = (entity: PassThroughEntity, type: ItemType, box: string): PassThroughItem => ({
  entityKey: entity.key,
  type,
  box,
  amount: 0,
  label: labelOf(type),
});

/* Boxes 1 to 3 that the K-1 prints with a 0: no item of it, but it says what the entity does. */
const printedActivities = (entity: PassThroughEntity) =>
  K1_ACTIVITIES.filter(({ box }) => entity.k1.boxes.some((entry) => entry.box === box)).map(
    ({ type, box }) => newItem(entity, type, box),
  );

/*
 * The item that takes column (c). A passive activity's amount is its own, so with
 * several activities, or one beside other income, nobody can tell whose it is. A
 * publicly traded partnership is one pool however many activities it has
 * (ca-3801-inst-2025::sec::passive-activity-loss-rules-for-partners-in-ptps::b01), and
 * with nothing passive only the total counts: the first item takes it. When the federal
 * K-1 has no amount, it is the activity's whose box prints 0, or the business's of an
 * owner who does not work in it: for that owner the entity's every activity is passive.
 */
function placeOf(entity: PassThroughEntity): PassThroughItem | undefined {
  const own = onScheduleE(entity, entity.items);
  const places = own.length > 0 ? own : printedActivities(entity);
  if (places.length === 0) {
    return businessIsPassive(entity.holding) === false
      ? undefined
      : newItem(entity, "ordinary_business_income", "1");
  }
  const activities = places.map(activityTypeOf);
  const passive = activities.filter((type) => isPassiveType(entity, type));
  const known = new Set(activities).size === 1 || isPubliclyTraded(entity);
  return passive.length === 0 || (passive.length === places.length && known)
    ? places[0]
    : undefined;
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
  return withAdded(added, items.find(isSection1231) ?? section1231, section1231Difference(entity));
}

/* FTB 3801 cannot take the passive section 1231 amount: a loss of California's own, or several with one stated amount. */
const has1231Gap = (entity: PassThroughEntity) =>
  section1231Difference(entity) !== 0 &&
  isPassive1231(entity) &&
  (entity.items.filter(isSection1231).length > 1 ||
    (entity.holding?.californiaSection1231Gain ?? 0) < 0);

/*
 * California's carried loss as the holding has the federal one, with the activity it
 * is from: the K-1's only one this year or in the federal split, the business of an
 * owner who does not work in it when there is none, any one of a publicly traded
 * partnership's. Undefined when nobody can tell.
 */
function californiaCarriedLosses(
  entity: PassThroughEntity,
  items: PassThroughItem[],
  passive: number,
): K1HoldingFactValue["carriedLosses"] | undefined {
  const { holding } = entity;
  const split = holding?.carriedLosses?.passiveByItem ?? {};
  const types = new Set([
    ...passiveItemsOf(entity, [...entity.items, ...items]).map(activityTypeOf),
    ...K1_ACTIVITIES.filter(({ carriedAs }) => (split[carriedAs] ?? 0) > 0).map(({ type }) => type),
  ]);
  if (types.size === 0 && businessIsPassive(holding)) types.add("ordinary_business_income");
  if (types.size > 1 && !isPubliclyTraded(entity) && passive > 0) {
    return passive === carriedPassiveLoss(entity) ? holding?.carriedLosses : undefined;
  }
  const [first] = types;
  const activity = K1_ACTIVITIES.find(({ type }) => type === first);
  return { passive, ...(activity && { passiveByItem: { [activity.carriedAs]: passive } }) };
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

/*
 * The K-1 with California's amounts in place of the federal ones; or the answers it
 * waits for; or why an amount has no place. With no difference it is the federal K-1.
 */
export function californiaAmountsOf(facts: Facts, entity: PassThroughEntity): CaliforniaAmounts {
  const { key, holdingKey, holding } = entity;
  const adjustment = adjustmentOf(entity);
  const place = adjustment === 0 ? undefined : placeOf(entity);
  const adjusted = place ? withAdded(entity.items, place, adjustment) : entity.items;
  const carried = caPassiveCarryoverOf(facts, key);
  const beneficiary = entity.form === "1041";
  const passive =
    !beneficiary &&
    ((carried ?? 0) > 0 || mayBePassive(entity) || mayBePassive({ ...entity, items: adjusted }));

  const has1231 = passive && passiveItemsOf(entity, entity.items).some(isSection1231);
  const holdingWaits =
    (holding?.californiaScheduleEAdjustment === undefined &&
      onScheduleE(entity, entity.items).length > 0) ||
    (has1231 && holding?.californiaSection1231Gain === undefined);
  const factKeys = [
    ...(holdingWaits ? [holdingKey] : []),
    ...(passive && carried === undefined ? [makeCaPassiveCarryoverKey(key)] : []),
    ...(passive ? californiaBasesMissing(facts, holding) : []),
  ];
  if (factKeys.length > 0) return { kind: "waiting", passive, factKeys };

  const californiaCarried = passive ? roundDollars(carried ?? 0) : 0;
  const moreCarried = californiaCarried - carriedPassiveLoss(entity);
  const gainDifference = passive ? californiaGainDifference(facts, holding) : 0;
  const differs =
    adjustment !== 0 ||
    moreCarried !== 0 ||
    gainDifference !== 0 ||
    section1231Difference(entity) !== 0 ||
    capitalGainDifference(entity) !== 0;
  if (!differs || beneficiary) return { kind: "ready", passive, view: entity, differs };

  const gap = (reason: string): CaliforniaAmounts => ({ kind: "unsupported", passive, reason });
  if (adjustment !== 0 && place === undefined) {
    return gap(onScheduleE(entity, entity.items).length > 0 ? SPLIT : NO_ITEM);
  }
  if (entity.priorYearItems.length + carriedAtRiskItems(entity).length > 0) return gap(LIMITS);
  const items = withCaliforniaGains(entity, adjusted);
  // The recorded sale has the federal basis: the two are not compared (saleBasis.ts).
  const own = { ...entity, items, dispositionSaleBases: undefined };
  if (!passive) return { kind: "ready", passive, view: own, differs };
  if (has1231Gap(entity)) return gap(SECTION_1231);
  const carriedLosses = californiaCarriedLosses(entity, items, californiaCarried);
  if (carriedLosses === undefined) return gap(SPLIT);
  const lowerBasis = atLeast(0, moreCarried);
  if (basisNotInOneAmount(entity, lowerBasis) && items.some(({ amount = 0 }) => amount < 0)) {
    return gap(LIMITS);
  }
  const view = {
    ...own,
    holding: californiaHolding(entity, carriedLosses, lowerBasis, gainDifference),
    dispositionSaleGain:
      entity.dispositionSaleGain === undefined
        ? undefined
        : sum(entity.dispositionSaleGain, gainDifference),
  };
  return { kind: "ready", passive, view, differs };
}

export const BEFORE_PASSIVE = LIMIT_STAGES.filter(
  ([name]) => name === "basis" || name === "atRisk",
);

/*
 * For the K-1's capital loss and its section 1231 loss, whose own schedules take
 * California's amount before any limit: whether California's basis or at-risk limit holds
 * back a part of the K-1's losses, or the answers that these limits wait for.
 */
export function californiaLimitsOf(
  facts: Facts,
  entity: PassThroughEntity,
  context: LimitContext,
): { cut: boolean; waitsOn: string[] } {
  const amounts = californiaAmountsOf(facts, entity);
  if (amounts.kind !== "ready" || !amounts.differs) return { cut: false, waitsOn: [] };
  const [limited] = applyLossLimits([amounts.view], context, BEFORE_PASSIVE);
  if (limited.kind === "waiting") return { cut: false, waitsOn: limited.factKeys };
  const { basis, atRisk } =
    limited.kind === "allowed" ? limited.carried : { basis: [], atRisk: [] };
  return { cut: basis.length + atRisk.length > 0, waitsOn: [] };
}

/*
 * The K-1 in California's amounts for the rules that ask about it (k1Questions/index.ts),
 * since California can have a loss, or net income, where the federal K-1 has none;
 * undefined for a beneficiary's K-1, and while an answer is missing or has no place.
 */
export function californiaViewOf(
  facts: Facts,
  entity: PassThroughEntity,
): PassThroughEntity | undefined {
  if (entity.form === "1041") return undefined;
  const amounts = californiaAmountsOf(facts, entity);
  return amounts.kind === "ready" ? amounts.view : undefined;
}
