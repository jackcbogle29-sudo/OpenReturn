/*
 * The rows of Form 8582 Parts IV and V for the partnership and S corporation
 * K-1s, for a resolver: the same rows the passive stage builds (passive.ts),
 * from the items the basis and at-risk stages allow. Schedule E's and Form
 * 8582's info carry them, so line 22 and the form's parts see every passive
 * activity.
 *
 * Part I combines every passive activity (irs-8582-inst-2025::sec::specific-instructions::b01).
 * A K-1 that is or may be passive and that the engine cannot put on the form (a
 * beneficiary's loss in boxes 6 to 8, a K-1 that a limit stops) leaves the form's
 * amounts unknown: it is a gap that names the K-1, or the form's parts wait
 * while its answer is missing. A publicly traded partnership is never on the
 * form (publiclyTraded.ts), so nothing here looks at one.
 *
 * DECISION (2026-12-23, by the author, passThrough-8): a beneficiary's income in
 * boxes 6 to 8 next to another activity's passive loss. The amounts have "the
 * same character in the hands of the beneficiary as in the hands of the trust"
 * (usc-26-2025::sec::s652::b, ::sec::s662::b), and Form 8582 Part I combines "all
 * passive activities" (irs-8582-inst-2025::sec::specific-instructions::b01). But
 * whether the income is passive at the trust turns on the trustee's
 * participation, the K-1 does not say it, and "The rules for applying these
 * limitations to beneficiaries haven’t yet been issued"
 * (irs-1041k1-inst-2025::sec::box-5-other-portfolio-and-nonbusiness-income::b01).
 * The engine leaves the income off the form, so it frees no loss: the deduction
 * can be too low this year, never too high, and what is held back carries to 2026.
 * Form 8582 line 6 then counts the income (8582/magi.ts).
 */

import { businessIsPassive } from "../../facts/kinds/k1Holding.js";
import { roundDollars } from "../../money.js";
import type { PassiveActivity, PassiveK1Activities } from "../8582/activities.js";
import type { PassiveRentals } from "../8582/rentalRows.js";
import { activityTypeOf } from "./activityType.js";
import { saleGainOf } from "./disposal.js";
import { entityTitle, type PassThroughEntity, type PassThroughItem } from "./items.js";
import { RENTAL_TYPES } from "./itemTypes.js";
import {
  applyLossLimits,
  LIMIT_STAGES,
  type LimitContext,
  type LimitedEntity,
  type StoppedOutcome,
} from "./limits.js";
import {
  isUnplacedOnForm8582,
  soldActivityType,
  sortPassiveK1,
  type SortedPassiveK1,
} from "./passiveActivity.js";
import { isPubliclyTraded } from "./publiclyTraded.js";

/* The K-1s that are or may be passive and are not on Form 8582. */
export interface OtherPassiveActivities {
  /* One reason for each such K-1 the engine does not handle; each names its entity. */
  gaps: string[];
  /* The answers such a K-1 waits on. */
  waitingKeys: string[];
  /* Such K-1s with a passive loss, deduction or carried passive loss: Form 8582 files. */
  withDeductionsKeys: string[];
}

const carriedPassive = (entity: PassThroughEntity) =>
  (entity.holding?.carriedLosses?.passive ?? 0) > 0;

/* A business or rental item that is or may be passive for this owner; one with no amount yet (STMT) counts. */
function mayBePassiveItem(entity: PassThroughEntity, item: PassThroughItem): boolean {
  if (item.amount === 0) return false;
  const type = activityTypeOf(item);
  if (type === undefined) return false;
  if (RENTAL_TYPES.includes(type)) return true;
  return entity.form === "1041" || businessIsPassive(entity.holding) !== false;
}

/* A K-1 that may add a passive activity: such an item, a carried passive loss, or a sale that the owner gives an activity. */
export const mayBePassive = (entity: PassThroughEntity) =>
  carriedPassive(entity) ||
  entity.items.some((item) => mayBePassiveItem(entity, item)) ||
  saleMayBePassive(entity);

function saleMayBePassive(entity: PassThroughEntity): boolean {
  if (!isUnplacedOnForm8582(entity, entity.items)) return false;
  const type = soldActivityType(entity);
  return (
    type !== undefined &&
    (RENTAL_TYPES.includes(type) || businessIsPassive(entity.holding) !== false)
  );
}

/* A part of the stock sold at a loss, which is or may be a passive activity's. */
const partMayBePassiveLoss = (entity: PassThroughEntity) =>
  entity.holding?.disposedOfEntirely !== true &&
  saleGainOf(entity.holding) < 0 &&
  (mayBePassive(entity) ||
    (isUnplacedOnForm8582(entity, entity.items) && entity.holding?.soldActivity === undefined));

/*
 * A K-1 with a passive loss or deduction, or one that may be: for one that is
 * not a publicly traded partnership, Form 8582 must file for it (who-must-file::b01).
 */
export const withPassiveDeductions = (entity: PassThroughEntity) =>
  carriedPassive(entity) ||
  entity.items.some((item) => mayBePassiveItem(entity, item) && (item.amount ?? 0) < 0) ||
  partMayBePassiveLoss(entity);

const TRUST_GAP = (entity: PassThroughEntity) =>
  `${entityTitle(entity)}: a loss in boxes 6 to 8, or a passive loss carried from an earlier year, may be passive, and Form 8582 does not take a beneficiary's in the engine.`;

/* A trust or an estate whose boxes 6 to 8 are income: not on the form (passThrough-8). */
const isTrustIncome = ({ entity, kind }: LimitedEntity) =>
  entity.form === "1041" && kind === "allowed" && !withPassiveDeductions(entity);

/* Every K-1 after the basis and at-risk limits, which come before the passive one. */
const beforePassiveLimit = (
  entities: ReadonlyArray<PassThroughEntity>,
  context: LimitContext,
): LimitedEntity[] =>
  applyLossLimits(
    entities,
    context,
    LIMIT_STAGES.filter(([name]) => name === "basis" || name === "atRisk"),
  );

/* A K-1 that reached the passive stage, sorted for Form 8582; a trust's is not on it. */
function sortedForForm8582(
  limited: LimitedEntity & { kind: "allowed" },
  context: LimitContext,
): SortedPassiveK1 {
  const { entity, allowed } = limited;
  return entity.form === "1041"
    ? { kind: "stopped", outcome: { kind: "unsupported", reason: TRUST_GAP(entity) } }
    : sortPassiveK1({ entity, items: allowed }, context);
}

/* Every K-1 that is or may be passive and that Form 8582 cannot take, after basis and at-risk. */
export function otherPassiveActivitiesOf(
  entities: ReadonlyArray<PassThroughEntity>,
  context: LimitContext,
): OtherPassiveActivities {
  const out: OtherPassiveActivities = { gaps: [], waitingKeys: [], withDeductionsKeys: [] };
  for (const limited of beforePassiveLimit(entities, context)) {
    if (isPubliclyTraded(limited.entity) || !mayBePassive(limited.entity)) continue;
    if (isTrustIncome(limited)) continue;
    const outcome = stoppedOutcome(limited, context);
    if (outcome === undefined) continue;
    if (outcome.kind === "waiting") out.waitingKeys.push(...outcome.factKeys);
    else out.gaps.push(outcome.reason);
    if (withPassiveDeductions(limited.entity)) out.withDeductionsKeys.push(limited.entity.key);
  }
  return out;
}

/* Why the K-1 stops at the passive stage or before it; undefined when it goes through. */
function stoppedOutcome(limited: LimitedEntity, context: LimitContext): StoppedOutcome | undefined {
  if (limited.kind !== "allowed") return limited;
  const sorted = sortedForForm8582(limited, context);
  return sorted.kind === "stopped" ? sorted.outcome : undefined;
}

/*
 * Undefined with no partnership or S corporation K-1 and no other K-1 that may
 * be passive; settled is false while such a K-1 waits; gap names the ones the
 * engine does not handle.
 */
export function form8582K1Activities(
  entities: ReadonlyArray<PassThroughEntity>,
  context: LimitContext,
): PassiveK1Activities | undefined {
  const others = otherPassiveActivitiesOf(entities, context);
  const owned = entities.filter((entity) => entity.form !== "1041" && !isPubliclyTraded(entity));
  const blocked = others.gaps.length + others.waitingKeys.length > 0;
  if (owned.length === 0 && !blocked) return undefined;
  const rows = beforePassiveLimit(owned, context).flatMap((limited): PassiveActivity[] => {
    if (limited.kind !== "allowed") return [];
    const sorted = sortedForForm8582(limited, context);
    return sorted.kind === "sorted" ? sorted.activities.flatMap((activity) => activity.rows) : [];
  });
  return {
    rows,
    settled: others.waitingKeys.length === 0,
    gap: others.gaps.length > 0 ? others.gaps.join(" ") : undefined,
    unmodeledWithDeductions: others.withDeductionsKeys,
  };
}

/* A row's losses (columns (b) and (c)) in whole dollars: the must-file test reads them. */
export const hasPassiveDeductions = (row: PassiveActivity) =>
  roundDollars(row.netLoss + row.priorUnallowedLoss) > 0;

/* The return has, or may have, a loss on Form 8582: a rental's, or a K-1's that is no publicly traded partnership's. */
export function mayHavePassiveLosses(
  entities: ReadonlyArray<PassThroughEntity>,
  rentals: PassiveRentals | undefined,
): boolean {
  if (!rentals?.part4 || !rentals.part5) return true;
  return (
    [...rentals.part4, ...rentals.part5].some(hasPassiveDeductions) ||
    entities.some((entity) => !isPubliclyTraded(entity) && withPassiveDeductions(entity))
  );
}
