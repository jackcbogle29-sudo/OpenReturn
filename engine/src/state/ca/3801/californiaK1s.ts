/*
 * FTB 3801's part of the K-1s on federal Schedule E, in California amounts,
 * figured from the facts (resolver side).
 *
 * The owner of a passive interest skips Step 1 and uses "the California amount
 * from your Schedule K-1 (565, 568, or 100S), column (d), to complete Part IV and
 * Part V" (ca-3801-inst-2025::sec::step-1-figuring-your-california-passive-activity-income-loss::b01).
 * Column (d) is the federal amount with column (c), which the holding states
 * (californiaScheduleEAdjustment); column (c) of Parts IV and V is California's own
 * prior year unallowed loss (caPassiveCarryover.ts). So a passive K-1 is made again
 * in California amounts (inCaliforniaAmounts) and goes through the federal rules:
 * - basis and at-risk come first
 *   (ca-3801-inst-2025::sec::c-coordination-with-other-limitations::b01), then the
 *   rows of Parts IV and V (passThrough/passiveActivity.ts);
 * - a publicly traded partnership (PTP) stays off Side 1 and is limited alone, on
 *   "California amounts" (ca-3801-inst-2025::sec::passive-activity-loss-rules-for-partners-in-ptps::b01,
 *   ::b03), by the federal limit for its pool (passThrough/passive.ts).
 * The adjustment worksheet for Schedule E lists every K-1 on that schedule, passive
 * or not (ca-3801-inst-2025::sec::step-4-figuring-the-california-adjustment::b02).
 */

import {
  caPassiveCarryoverOf,
  makeCaPassiveCarryoverKey,
  type K1HoldingFactValue,
} from "../../../facts/index.js";
import type { PassiveActivity } from "../../../federal/8582/activities.js";
import { isSection1231 } from "../../../federal/passThrough/activityType.js";
import { carriedAtRiskItems } from "../../../federal/passThrough/atRisk.js";
import { mayBePassive, withPassiveDeductions } from "../../../federal/passThrough/form8582Rows.js";
import {
  entityTitle,
  type PassThroughEntity,
  type PassThroughItem,
} from "../../../federal/passThrough/items.js";
import { roleOf } from "../../../federal/passThrough/itemTypes.js";
import {
  applyLossLimits,
  LIMIT_STAGES,
  type LimitContext,
  type LimitedEntity,
} from "../../../federal/passThrough/limits.js";
import { sortPassiveK1 } from "../../../federal/passThrough/passiveActivity.js";
import {
  activityWithAmount,
  isPassiveItem,
  passiveItemsOf,
} from "../../../federal/passThrough/passiveGroups.js";
import { isPubliclyTraded } from "../../../federal/passThrough/publiclyTraded.js";
import { routeOf } from "../../../federal/passThrough/routes.js";
import { routeEntities, type RoutedEntity } from "../../../federal/passThrough/routing.js";
import { guaranteedPaymentsOnce } from "../../../federal/schedule-e/partII.js";
import { roundDollars, sum } from "../../../money.js";
import { SCHEDULE_E_ROUTES } from "../k1California.js";
import { californiaGainDifference } from "../k1SaleBasis.js";
import type { CaActivity } from "./californiaRentals.js";

/* A K-1's passive activity, or what else the K-1 has on Schedule E. */
export interface CaK1Activity extends CaActivity {
  /* What Schedule E takes from it after the federal limits: the worksheet's column (d). */
  federalNet: number;
  /* The net gain portion of a PTP, which FTB 3526 line 4a takes too. */
  ptpNetGain?: true;
}

export interface CaliforniaK1s {
  activities: CaK1Activity[];
  /* Why the form cannot take a passive K-1: every field of it shows the reason. */
  gap?: string;
  /* Why the Schedule E worksheet cannot list a K-1 that is not passive. */
  worksheetGap?: string;
  /* The answers the K-1s wait on. */
  waitingKeys: string[];
  /* Those of a K-1 that is or may be passive: a missing answer could file the form. */
  openKeys: string[];
  /* The K-1s with a passive loss, this year's or an earlier year's, on either return. */
  triggers: string[];
}

type Facts = Parameters<typeof caPassiveCarryoverOf>[0];

type Outcome =
  | { kind: "ready"; activities: CaK1Activity[] }
  | { kind: "waiting"; factKeys: string[] }
  | { kind: "unsupported"; reason: string };

/* The California amounts the owner states for one K-1. */
interface Stated {
  adjustment: number;
  carryover: number;
}

const SPLIT =
  "California's Schedule E adjustment, or its loss carried from 2024, is stated in one amount, and the K-1 has more than one activity on Schedule E, or none this year. FTB 3801 needs the amount of each.";
const LIMITS =
  "the basis or the at-risk limit holds back a passive loss of this year or of an earlier one. FTB 3801 comes after those limits in California amounts (ca-3801-inst-2025::sec::c-coordination-with-other-limitations::b01), and California's own basis is not asked for.";
const SECTION_1231 =
  "a section 1231 loss, or several section 1231 amounts, of a passive activity. FTB 3801 decides how much of the loss goes on Schedule D-1 (ca-540-sched-d1-inst-2025::sec::b-special-rules::b07), which is not modeled for a K-1.";
const SALE =
  "the interest was sold at an overall gain, and FTB 3801 takes California's own gain on the sale with the activity's income (irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b01), which is not modeled.";

const unsupportedFor = (entity: PassThroughEntity, reason: string): Outcome => ({
  kind: "unsupported",
  reason: `${entityTitle(entity)} on FTB 3801: ${reason}`,
});

/* The items that go on Schedule E, each guaranteed payment once. */
const onScheduleE = (entity: PassThroughEntity, items: PassThroughItem[]) =>
  guaranteedPaymentsOnce(
    items.filter((item) => {
      const route = routeOf(entity.form, item.type);
      return item.amount !== 0 && route !== undefined && SCHEDULE_E_ROUTES.includes(route);
    }),
  );

/* Income less losses and deductions, in whole dollars. */
const netOf = (items: PassThroughItem[]) =>
  sum(
    ...items.map(({ type, amount = 0 }) =>
      roundDollars(roleOf(type) === "deduction" ? -Math.abs(amount) : amount),
    ),
  );

/* The K-1's California answers, or the keys of the missing ones. */
function statedOf(facts: Facts, entity: PassThroughEntity, passive: boolean): Stated | string[] {
  const { key, holdingKey, holding, items } = entity;
  const adjustment = holding?.californiaScheduleEAdjustment;
  const carryover = passive ? caPassiveCarryoverOf(facts, key) : 0;
  const has1231 = passive && passiveItemsOf(entity, items).some(isSection1231);
  const waits =
    (adjustment === undefined && onScheduleE(entity, items).length > 0) ||
    (has1231 && holding?.californiaSection1231Gain === undefined);
  if (!waits && carryover !== undefined) {
    return { adjustment: roundDollars(adjustment ?? 0), carryover: roundDollars(carryover) };
  }
  return [
    ...(waits ? [holdingKey] : []),
    ...(carryover === undefined ? [makeCaPassiveCarryoverKey(key)] : []),
  ];
}

/* Why a passive K-1's stated amounts have no place on the form. */
function statedGap(entity: PassThroughEntity, stated: Stated): string | undefined {
  const passive = passiveItemsOf(entity, entity.items);
  const types = new Set(passive.map(activityWithAmount));
  const own = onScheduleE(entity, entity.items);
  const oneActivity =
    types.size === 1 && own.length > 0 && own.every((item) => passive.includes(item));
  if (stated.adjustment !== 0 && !oneActivity) return SPLIT;
  if (stated.carryover > 0 && types.size !== 1) return SPLIT;
  if (entity.priorYearItems.length + carriedAtRiskItems(entity).length > 0) return LIMITS;
  const section1231 = passive.filter(isSection1231);
  const loss = netOf(section1231) < 0 || (entity.holding?.californiaSection1231Gain ?? 0) < 0;
  return section1231.length > 1 || (section1231.length > 0 && loss) ? SECTION_1231 : undefined;
}

/*
 * The K-1 with California's amounts in place of the federal ones; its one activity
 * takes the adjustment, and the gain on a sale is California's (k1SaleBasis.ts). A
 * recorded sale has the federal basis, so the two are not compared (saleBasis.ts).
 */
function inCaliforniaAmounts(
  facts: Facts,
  entity: PassThroughEntity,
  stated: Stated,
): PassThroughEntity {
  const [first] = onScheduleE(entity, entity.items);
  const section1231 = entity.holding?.californiaSection1231Gain;
  const difference = californiaGainDifference(facts, entity.holding);
  const gainOn = (gain: number | undefined) =>
    gain === undefined ? undefined : sum(gain, difference);
  const holding: K1HoldingFactValue = {
    ...entity.holding,
    carriedLosses: { passive: stated.carryover },
    gainOnDisposition: gainOn(entity.holding?.gainOnDisposition),
  };
  const items = entity.items.map((item) => {
    if (item === first) return { ...item, amount: (item.amount ?? 0) + stated.adjustment };
    return isSection1231(item) ? { ...item, amount: section1231 ?? item.amount } : item;
  });
  const dispositionSaleGain = gainOn(entity.dispositionSaleGain);
  return { ...entity, items, holding, dispositionSaleGain, dispositionSaleBasis: undefined };
}

/*
 * A passive K-1 in California amounts; undefined for any other, and while an answer
 * is missing or has no place. The rules that ask about a K-1 read it too, since
 * California can have a loss, or net income, where the federal K-1 has none
 * (k1Questions/index.ts).
 */
export function californiaViewOf(
  facts: Facts,
  entity: PassThroughEntity,
): PassThroughEntity | undefined {
  if (entity.form === "1041" || !mayBePassive(entity)) return undefined;
  const stated = statedOf(facts, entity, true);
  if (Array.isArray(stated) || statedGap(entity, stated) !== undefined) return undefined;
  return inCaliforniaAmounts(facts, entity, stated);
}

const restOf = (
  { key, name }: PassThroughEntity,
  california: number,
  federal: PassThroughItem[],
  passive = false,
): CaK1Activity => ({
  factKey: key,
  worksheetName: name,
  passive,
  rows: [],
  californiaNet: california,
  federalNet: netOf(federal),
});

/* A section 1231 gain is in the row's column (a), and Schedule D-1 reports it (b-special-rules::b07). */
const withScheduleD1Gain = (row: PassiveActivity, gain: number): PassiveActivity =>
  gain === 0 ? row : { ...row, otherForms: [{ form: "form4797_part_i", net: gain }] };

const BEFORE_PASSIVE = LIMIT_STAGES.filter(([name]) => name === "basis" || name === "atRisk");

/*
 * The activities of a passive K-1 on Parts IV and V, and what passes the passive
 * limit as it is: nonpassive items, net income treated as nonpassive, and the
 * losses that a sale of the interest releases (judged by the federal gain).
 */
function onPartsIVAndV(
  view: PassThroughEntity,
  items: PassThroughItem[],
  federal: PassThroughItem[],
  context: LimitContext,
): Outcome {
  const sorted = sortPassiveK1({ entity: view, items }, context);
  if (sorted.kind === "stopped") return sorted.outcome;
  if (sorted.activities.some(({ rows }) => rows.some((row) => row.saleGain !== undefined))) {
    return unsupportedFor(view, SALE);
  }
  const activities = sorted.activities.map(({ rows: [current, ...prior], passive }) => ({
    factKey: current.factKey,
    worksheetName: current.name,
    passive: true,
    rows: [withScheduleD1Gain(current, netOf(passive.filter(isSection1231))), ...prior],
    californiaNet: current.netIncome - current.netLoss,
    federalNet: netOf(federal.filter((item) => activityWithAmount(item) === current.k1?.type)),
  }));
  const types = sorted.activities.map(({ rows }) => rows[0].k1?.type);
  const rest = onScheduleE(view, sorted.passed);
  const federalRest = federal.filter((item) => !types.includes(activityWithAmount(item)));
  if (rest.length + federalRest.length === 0) return { kind: "ready", activities };
  const released = rest.some((item) => item.releasedByDisposition === true);
  return {
    kind: "ready",
    activities: [...activities, restOf(view, netOf(rest), federalRest, released)],
  };
}

/*
 * A PTP's lines, "From PTP": its net gain portion is nonpassive, and the rest of its
 * passive income and losses is passive
 * (ca-3801-inst-2025::sec::passive-activity-loss-rules-for-partners-in-ptps::b05).
 */
function fromPtp(
  view: PassThroughEntity,
  california: PassThroughItem[],
  federal: PassThroughItem[],
): Outcome {
  const parts: Array<[(item: PassThroughItem) => boolean, Partial<CaK1Activity>]> = [
    [(item) => item.ptpNetGain === true, { ptpNetGain: true }],
    [(item) => isPassiveItem(view, item), { passive: true }],
    [(item) => item.ptpNetGain !== true && !isPassiveItem(view, item), {}],
  ];
  const activities = parts.flatMap(([isIn, marks]) => {
    const [ours, theirs] = [california.filter(isIn), federal.filter(isIn)];
    if (ours.length + theirs.length === 0) return [];
    const line = restOf(view, netOf(ours), theirs);
    return [{ ...line, ...marks, worksheetName: `From PTP: ${view.name}` }];
  });
  return { kind: "ready", activities };
}

/* A passive K-1 after California's limits; traded holds every PTP, because the K-1s of one share its pool. */
function passiveOutcome(
  facts: Facts,
  entity: PassThroughEntity,
  stated: Stated,
  federal: PassThroughItem[],
  traded: ReadonlyArray<LimitedEntity>,
  context: LimitContext,
): Outcome {
  const gap = statedGap(entity, stated);
  if (gap !== undefined) return unsupportedFor(entity, gap);
  const view = inCaliforniaAmounts(facts, entity, stated);
  const limited = isPubliclyTraded(entity)
    ? traded.find((each) => each.entity.key === entity.key)!
    : applyLossLimits([view], context, BEFORE_PASSIVE)[0];
  if (limited.kind !== "allowed") return limited;
  const { allowed, carried } = limited;
  if (carried.basis.length + carried.atRisk.length > 0) return unsupportedFor(entity, LIMITS);
  return isPubliclyTraded(entity)
    ? fromPtp(view, onScheduleE(view, allowed), federal)
    : onPartsIVAndV(view, allowed, federal, context);
}

/* California's adjustment on every item it can belong to: a loss here is a loss California may have. */
const atItsLowest = (entity: PassThroughEntity): PassThroughEntity => ({
  ...entity,
  items: entity.items.map((item) => ({
    ...item,
    amount: sum(item.amount, entity.holding?.californiaScheduleEAdjustment),
  })),
});

/* Every K-1 with something for Schedule E, or with a passive loss carried from an earlier year. */
export function californiaK1s(
  facts: Facts,
  entities: ReadonlyArray<PassThroughEntity>,
  context: LimitContext,
): CaliforniaK1s {
  const inView = (entity: PassThroughEntity) => californiaViewOf(facts, entity) ?? entity;
  const traded = applyLossLimits(entities.filter(isPubliclyTraded).map(inView), context);
  const outcomeOf = (routed: RoutedEntity, passive: boolean): Outcome => {
    if (routed.kind === "waiting") return routed;
    if (routed.kind === "unsupported") {
      return { kind: "unsupported", reason: routed.reasons.join(" ") };
    }
    const { entity, allowed } = routed;
    const stated = statedOf(facts, entity, passive);
    if (Array.isArray(stated)) return { kind: "waiting", factKeys: stated };
    const federal = onScheduleE(entity, allowed);
    if (passive) return passiveOutcome(facts, entity, stated, federal, traded, context);
    const rest = restOf(entity, netOf(federal) + stated.adjustment, federal);
    return { kind: "ready", activities: [rest] };
  };
  const listed = routeEntities(entities, context)
    .map((routed) => {
      const { entity } = routed;
      // A beneficiary's rental or business income is not on the form (decision passThrough-8).
      const passive = mayBePassive(entity) && !(entity.form === "1041" && routed.kind === "routed");
      return { routed, entity, passive };
    })
    .filter(
      ({ entity, passive }) =>
        passive ||
        onScheduleE(entity, entity.items).length > 0 ||
        (entity.holding?.californiaScheduleEAdjustment ?? 0) !== 0,
    )
    .map((each) => ({ ...each, outcome: outcomeOf(each.routed, each.passive) }));
  const reasonOf = (passive: boolean) =>
    listed.flatMap((each) =>
      each.outcome.kind === "unsupported" && each.passive === passive ? [each.outcome.reason] : [],
    )[0];
  const keysOf = ({ outcome }: { outcome: Outcome }) =>
    outcome.kind === "waiting" ? outcome.factKeys : [];
  const files = ({ entity, passive }: { entity: PassThroughEntity; passive: boolean }) =>
    passive &&
    ((caPassiveCarryoverOf(facts, entity.key) ?? 0) > 0 ||
      [entity, atItsLowest(entity)].some(withPassiveDeductions));
  return {
    activities: listed.flatMap(({ outcome }) =>
      outcome.kind === "ready" ? outcome.activities : [],
    ),
    gap: reasonOf(true),
    worksheetGap: reasonOf(false),
    waitingKeys: listed.flatMap(keysOf),
    openKeys: listed.filter(({ passive }) => passive).flatMap(keysOf),
    triggers: listed.filter(files).map(({ entity }) => entity.key),
  };
}
