/*
 * The passive stage (limits.ts, layer 4). Portfolio items skip it. A trust K-1
 * passes income and stops a loss (the beneficiary rules are not issued). A
 * partnership's or an S corporation's passive activities go on Form 8582 Parts
 * IV and V with the return's rentals (passiveActivity.ts sorts them), and the
 * stage allows what Part VIII allows (irs-8582-inst-2025::sec::how-to-report-allowed-losses::b02;
 * irs-1120sk1-inst-2025::sec::passive-activity-limitations::b09). Each publicly
 * traded partnership is limited alone (publiclyTraded.ts).
 */

import { prorateDollars, roundDollars, sum } from "../../money.js";
import { overallOf, type PassiveActivity } from "../8582/activities.js";
import { shareLosses } from "../8582/allocation.js";
import { withAmount } from "./basis.js";
import { saleGainOf } from "./disposal.js";
import type { PassThroughEntity, PassThroughItem } from "./items.js";
import { isLossOrDeduction, isPortfolio, TRUST_OWN_DEDUCTIONS } from "./itemTypes.js";
import type { EntityItems, LimitContext, LimitStage, StageOutcome } from "./limits.js";
import {
  noSpecialAllowance,
  released,
  sortPassiveK1,
  type PassiveK1Activity,
  type SortedPassiveK1,
} from "./passiveActivity.js";
import { activityWithAmount } from "./passiveGroups.js";
import { isPubliclyTraded, poolOf, withNetGainPortion } from "./publiclyTraded.js";
import { passAll, unsupportedFor } from "./stageHelpers.js";

/*
 * A loss in a beneficiary's K-1 that the passive rules could sort: not
 * portfolio, and not the beneficiary's own deduction on Schedule 1 or Schedule
 * A (TRUST_OWN_DEDUCTIONS, itemTypes.ts).
 */
const mayBePassiveLoss = (item: PassThroughItem) =>
  !isPortfolio(item.type) &&
  !TRUST_OWN_DEDUCTIONS.includes(item.type) &&
  isLossOrDeduction(item.type, item.amount);

/*
 * irs-1041k1-inst-2025::sec::box-5-other-portfolio-and-nonbusiness-income::b01:
 * rules for beneficiaries are not issued. A loss in boxes 6 to 8, or a passive
 * loss carried from an earlier year, is unsupported; income passes.
 */
export function passiveForTrust(entry: EntityItems): StageOutcome {
  const losses = entry.items.filter(mayBePassiveLoss);
  const carried = (entry.entity.holding?.carriedLosses?.passive ?? 0) > 0;
  return losses.length > 0 || carried
    ? unsupportedFor(
        entry.entity,
        losses,
        "a loss in boxes 6 to 8, or a passive loss carried from an earlier year, may be passive, and the passive rules for a beneficiary are not issued or modeled.",
      )
    : passAll(entry.items);
}

/*
 * An activity with part of its loss unallowed: its loss items and its carried
 * loss share what is allowed, in proportion. Its own income frees its own
 * losses before Form 8582 (column (b) is net), so the allowed part is every
 * loss less the unallowed one.
 */
function allowedParts(activity: PassiveK1Activity, unallowed: number): StageOutcome {
  const losses = activity.passive.filter((item) => (item.amount ?? 0) < 0);
  const income = activity.passive.filter((item) => (item.amount ?? 0) >= 0);
  const pieces = [...losses, ...(activity.carried ? [activity.carried] : [])];
  const amounts = pieces.map((item) => roundDollars(Math.abs(item.amount ?? 0)));
  const heldBack = prorateDollars(unallowed, amounts);
  const parts = (of: (index: number) => number) =>
    pieces.map((item, index) => withAmount(item, of(index))).filter((item) => item.amount !== 0);
  return {
    kind: "applied",
    allowed: [...income, ...parts((index) => amounts[index] - heldBack[index])],
    carried: parts((index) => heldBack[index]),
  };
}

/* The activity's own items and its carried loss. */
const itemsIn = (activity: PassiveK1Activity): PassThroughItem[] => [
  ...activity.passive,
  ...(activity.carried ? [activity.carried] : []),
];

/* Every loss of the activity allowed. */
const allowedInFull = (activity: PassiveK1Activity): StageOutcome => passAll(itemsIn(activity));

/* What the form allows one activity. */
type Decide = (activity: PassiveK1Activity) => StageOutcome;

/* An overall loss in Part IV or V, column (e): Parts VI to VIII limit it. */
const isLosing = (activity: PassiveK1Activity) => activity.rows.some((row) => overallOf(row) < 0);

/*
 * Part I and Parts VI to VIII with the rentals' rows: each K-1 activity's
 * allowed loss (Part VIII column (c)), or why it cannot be known.
 */
function onForm8582(activities: PassiveK1Activity[], context: LimitContext): Decide {
  if (!activities.some(isLosing)) return allowedInFull;
  const forLosing =
    (decide: Decide): Decide =>
    (activity) =>
      isLosing(activity) ? decide(activity) : allowedInFull(activity);
  const gap = (reason: string) =>
    forLosing((activity) => unsupportedFor(activity.entity, [], reason));
  // Part I combines every passive activity (irs-8582-inst-2025::sec::specific-instructions::b01).
  const others = context.otherPassiveActivities;
  if (others && others.gaps.length > 0) {
    return gap(
      `Form 8582 combines every passive activity, and another K-1's is not on it: ${others.gaps.join(" ")}`,
    );
  }
  if (others && others.waitingKeys.length > 0) {
    return forLosing(() => ({ kind: "waiting", factKeys: others.waitingKeys }));
  }
  const rentals = context.passiveRentals;
  if (rentals === undefined) {
    return gap(
      "the return's other passive activities are not known, so Form 8582 cannot be figured.",
    );
  }
  if (!rentals.part4 || !rentals.part5) {
    return forLosing(() => ({ kind: "waiting", factKeys: rentals.waitingKeys }));
  }
  const rows = activities.flatMap((activity) => activity.rows);
  const parts = {
    part4: [...rentals.part4, ...rows.filter((row) => row.part === "part4")],
    part5: [...rentals.part5, ...rows.filter((row) => row.part === "part5")],
  };
  const line3 = combined([...parts.part4, ...parts.part5]);
  if (line3 >= 0) return allowedInFull;
  // Line 9 is 0 unless Part IV's combined amount (line 1d) is a loss (part-ii-special-allowance-for-rental::b01).
  if (combined(parts.part4) < 0 && !noSpecialAllowance(context)) return gap(SPECIAL_ALLOWANCE);
  return forLosing(limitedBy(parts, line3));
}

const combined = (rows: ReadonlyArray<PassiveActivity>) => sum(...rows.map(overallOf));

export const PART_SOLD_AT_A_LOSS_GAP =
  "a part of the stock was sold at a loss, and that is a loss of the corporation's passive activity (irs-8582-inst-2025::sec::disposition-of-less-than-an-entire-interest::b01). Form 8582 holds back some of the activity's losses, and the part of this one would come off Form 8949, which is not modeled.";

/* The loss on the sale of all of an interest is never on a row that is limited (passiveActivity.ts isReleased). */
export const hasSaleLoss = ({ rows }: Pick<PassiveK1Activity, "rows">) =>
  rows.some((row) => (row.saleGain ?? 0) < 0);

/* Parts VII and VIII for a loss on line 3 with no special allowance. */
function limitedBy(
  parts: { part4: PassiveActivity[]; part5: PassiveActivity[] },
  line3: number,
): Decide {
  const { part8 } = shareLosses(parts, line3, 0);
  return (activity) => {
    const row = part8.find((entry) => entry.factKey === activity.rows[0].factKey);
    if (row === undefined) return allowedInFull(activity);
    return hasSaleLoss(activity) && row.unallowed > 0
      ? unsupportedFor(activity.entity, [], PART_SOLD_AT_A_LOSS_GAP)
      : allowedParts(activity, row.unallowed);
  };
}

const SPECIAL_ALLOWANCE =
  "rental real estate with active participation has a loss, so the special allowance (Form 8582 Part II) may share in the passive losses. It is 0 when modified adjusted gross income is at or above the limit; the amounts on file do not show that it is, and the allowance is not modeled next to a K-1's loss.";

/* One K-1's outcome from its parts: it stops when one of its activities does. */
function together(passed: PassThroughItem[], outcomes: StageOutcome[]): StageOutcome {
  const stopped = outcomes.find((outcome) => outcome.kind !== "applied");
  if (stopped) return stopped;
  const applied = outcomes.flatMap((outcome) => (outcome.kind === "applied" ? [outcome] : []));
  return {
    kind: "applied",
    allowed: [...passed, ...applied.flatMap((outcome) => outcome.allowed)],
    carried: applied.flatMap((outcome) => outcome.carried),
  };
}

const SALE_LOSS_GAP =
  "the units of one account were sold at a loss while you still hold units in another account, and the partnership has an overall loss this year. Its losses are then allowed only up to its income (irs-1065k1-inst-2025::sec::passive-activity-limitations::b12), the loss on the sale among them, and the part held back would come off Form 8949, which is not modeled.";

type SortedEntity = { entity: PassThroughEntity; activities: PassiveK1Activity[] };

/* What the pool allows each of its activities, or why it cannot be known. */
type Pool = { decide: Decide } | { gap: string };

/*
 * One publicly traded partnership's activities, by the rule in publiclyTraded.ts:
 * "Combine any current-year income, gains, and losses, and any prior-year
 * unallowed losses" (irs-1065k1-inst-2025::sec::passive-activity-limitations::b11).
 * An overall loss with units left is shared as Parts VII and VIII share it (::b13).
 */
function inOwnPool(members: ReadonlyArray<SortedEntity>): Pool {
  const activities = members.flatMap((member) => member.activities);
  const rows = activities.flatMap((activity) => activity.rows);
  const sales = members.map(({ entity }) => saleGainOf(entity.holding));
  const overall = combined(rows) + sum(...sales);
  const sold = members.every(({ entity }) => entity.holding?.disposedOfEntirely === true);
  if (overall < 0 && sold) {
    return { decide: (activity) => passAll(released(itemsIn(activity))) };
  }
  if (overall < 0 && rows.length > 0 && sales.some((gain) => gain < 0)) {
    return { gap: SALE_LOSS_GAP };
  }
  if (overall < 0) return { decide: limitedBy({ part4: [], part5: rows }, overall) };
  const split = withNetGainPortion(activities.flatMap(itemsIn), overall);
  return {
    decide: ({ entity, rows: [{ k1 }] }) =>
      passAll(
        split.filter(
          (item) => item.entityKey === entity.key && activityWithAmount(item) === k1?.type,
        ),
      ),
  };
}

/* Each publicly traded partnership's pool, by the keys of its K-1s. */
function ownPools(traded: ReadonlyArray<SortedEntity>): Map<string, Pool> {
  const byPartnership = new Map<string, SortedEntity[]>();
  for (const member of traded) {
    const pool = poolOf(member.entity);
    byPartnership.set(pool, [...(byPartnership.get(pool) ?? []), member]);
  }
  return new Map(
    [...byPartnership.values()].flatMap((members) => {
      const pool = inOwnPool(members);
      return members.map(({ entity }): [string, Pool] => [entity.key, pool]);
    }),
  );
}

export const passiveLimit: LimitStage = (entities, context) => {
  const owned = entities
    .filter((entry) => entry.entity.form !== "1041")
    .map((entry) => ({ entity: entry.entity, sorted: sortPassiveK1(entry, context) }));
  const sortedOf = (traded: boolean) =>
    owned.flatMap(({ entity, sorted }) =>
      sorted.kind === "sorted" && isPubliclyTraded(entity) === traded
        ? [{ entity, activities: sorted.activities }]
        : [],
    );
  const onForm = onForm8582(
    sortedOf(false).flatMap(({ activities }) => activities),
    context,
  );
  const pools = ownPools(sortedOf(true));
  const outcomeOf = (entity: PassThroughEntity, sorted: SortedPassiveK1): StageOutcome => {
    if (sorted.kind === "stopped") return sorted.outcome;
    const pool = pools.get(entity.key) ?? { decide: onForm };
    return "gap" in pool
      ? unsupportedFor(entity, [], pool.gap)
      : together(sorted.passed, sorted.activities.map(pool.decide));
  };
  return new Map([
    ...entities
      .filter((entry) => entry.entity.form === "1041")
      .map((entry): [string, StageOutcome] => [entry.entity.key, passiveForTrust(entry)]),
    ...owned.map(({ entity, sorted }): [string, StageOutcome] => [
      entity.key,
      outcomeOf(entity, sorted),
    ]),
  ]);
};
