/*
 * A K-1's canceled debt (Schedule 1 line 8c) and its ordinary gain or loss for
 * Form 4797 line 10: the item types ON_ANOTHER_FORM, whose line does not show
 * whether the activity behind it is passive for this owner. Passive activity
 * income "includes all income from passive activities ... including gain ...
 * from the disposition of property used in a passive activity"
 * (irs-8582-inst-2025::sec::passive-activity-income::b01), and canceled debt
 * that is allocable to them (::b04). It frees a passive loss of the return on
 * Form 8582, and a passive loss of this kind is limited there: only then does
 * the K-1 ask, or stop. Form 8960 sorts the same items in
 * 8960/k1OtherFormIncome.ts. Also the part of a K-1's capital gains that is from
 * property of its business, which Forms 8960 and 461 read.
 */

import { businessIsPassive } from "../../facts/kinds/k1Holding.js";
import { sum } from "../../money.js";
import {
  describeItem,
  entityTitle,
  type PassThroughEntity,
  type PassThroughItem,
} from "./items.js";
import { ON_ANOTHER_FORM, RENTAL_TYPES } from "./itemTypes.js";
import type { LimitContext } from "./limits.js";
import { isPubliclyTraded } from "./publiclyTraded.js";

const hasAmount = (item: PassThroughItem) => (item.amount ?? 0) !== 0;

const itemsOnAnotherForm = (entity: PassThroughEntity) =>
  entity.items.filter((item) => ON_ANOTHER_FORM.includes(item.type) && hasAmount(item));

export const hasRental = (entity: PassThroughEntity): boolean =>
  entity.items.some((item) => RENTAL_TYPES.includes(item.type) && hasAmount(item));

const isCapitalGain = ({ type }: PassThroughItem) =>
  type === "net_short_term_capital_gain" || type === "net_long_term_capital_gain";

export const hasCapitalGain = (entity: PassThroughEntity): boolean =>
  entity.items.some((item) => isCapitalGain(item) && hasAmount(item));

/*
 * The part of the K-1's capital gains and losses that the owner says is from property of
 * the business itself (the holding's businessCapitalGain), among the items the limits
 * allow: a capital loss over the basis is allowed in proportion, so this part of it is too.
 */
export function businessPropertyGain(
  { items, holding }: PassThroughEntity,
  allowed: ReadonlyArray<PassThroughItem>,
): number {
  const stated = holding?.businessCapitalGain ?? 0;
  if (stated >= 0) return stated;
  const lossesOf = (among: ReadonlyArray<PassThroughItem>) =>
    sum(...among.filter(isCapitalGain).map(({ amount = 0 }) => Math.min(0, amount)));
  const printed = lossesOf(items);
  return printed === 0 ? stated : (stated * lossesOf(allowed)) / printed;
}

/*
 * Whether the activity behind such an item may be passive: the business the
 * owner does not work in, or a rental next to it (the K-1 does not say which of
 * the two it is from). Undefined while the participation answer is missing.
 */
const mayBePassive = (entity: PassThroughEntity): boolean | undefined =>
  hasRental(entity) || businessIsPassive(entity.holding);

/* A passive loss the K-1 has, or may have, this year or carried from an earlier one. */
function mayHavePassiveLoss(entity: PassThroughEntity): boolean {
  if ((entity.holding?.carriedLosses?.passive ?? 0) > 0) return true;
  const business = businessIsPassive(entity.holding) !== false;
  return entity.items.some(
    (item) =>
      (item.amount ?? 0) < 0 &&
      (RENTAL_TYPES.includes(item.type) || (business && item.type === "ordinary_business_income")),
  );
}

/* A loss among the return's own passive rentals; rentals not known here, or that wait for an answer, may have one. */
function rentalsMayHaveLoss({ passiveRentals }: LimitContext): boolean {
  if (passiveRentals === undefined) return true;
  const { part4, part5 } = passiveRentals;
  if (part4 === undefined || part5 === undefined) return true;
  return [...part4, ...part5].some((row) => row.netLoss > 0 || row.priorUnallowedLoss > 0);
}

/*
 * A passive loss this K-1's income could free. A publicly traded partnership is a
 * pool of its own: only its own losses, and its income frees no other's (publiclyTraded.ts).
 */
function mayFreeLoss(
  entity: PassThroughEntity,
  entities: ReadonlyArray<PassThroughEntity>,
  context: LimitContext,
): boolean {
  if (isPubliclyTraded(entity)) return mayHavePassiveLoss(entity);
  const others = entities.filter((each) => !isPubliclyTraded(each));
  return others.some(mayHavePassiveLoss) || rentalsMayHaveLoss(context);
}

/*
 * The passive limits may read such an item of this K-1: it is a loss, or there is a
 * passive loss it could free. "asks" while the participation answer is missing.
 */
export function form8582MayReadIt(
  entity: PassThroughEntity,
  entities: ReadonlyArray<PassThroughEntity>,
  context: LimitContext,
): "asks" | { reason: string } | undefined {
  const items = itemsOnAnotherForm(entity);
  if (items.length === 0) return undefined;
  const passive = mayBePassive(entity);
  if (passive === false) return undefined;
  const loss = items.some((item) => (item.amount ?? 0) < 0);
  if (!loss && !mayFreeLoss(entity, entities, context)) return undefined;
  if (passive === undefined) return "asks";
  return {
    reason: `${entityTitle(entity)}: ${items.map(describeItem).join(", ")} may be a passive activity's, which Form 8582 takes with the return's passive losses (irs-8582-inst-2025::sec::passive-activity-income::b01), and the engine does not take it there.`,
  };
}
