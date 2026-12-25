/*
 * One California outcome per K-1, whether or not FTB 3801 files. Start from
 * ALL the California items together: a change in the business income affects
 * how much of a capital loss fits in the owner's basis, and vice versa.
 *
 * ca-565-sched-k1-inst-2025::sec::loss-limitations::b01,
 * ca-100s-sched-k1-inst-2025::sec::c-limitations-on-losses-deductions-and-credits::b01,
 * ca-3801-inst-2025::sec::c-coordination-with-other-limitations::b01.
 * Basis and at-risk come before the rows for FTB 3801. Only a publicly traded
 * partnership runs through the passive stage here, with every account of the
 * same partnership together (ca-3801-inst-2025::sec::passive-activity-loss-rules-for-partners-in-ptps::b01).
 */
import { caPassiveCarryoverOf } from "../../../facts/index.js";
import { isSection1231 } from "../../../federal/passThrough/activityType.js";
import { mayBePassive, withPassiveDeductions } from "../../../federal/passThrough/form8582Rows.js";
import {
  entityTitle,
  type PassThroughEntity,
  type PassThroughItem,
} from "../../../federal/passThrough/items.js";
import { isLossOrDeduction, labelOf } from "../../../federal/passThrough/itemTypes.js";
import {
  applyLossLimits,
  LIMIT_STAGES,
  type LimitContext,
  type LimitedEntity,
  type StoppedOutcome,
} from "../../../federal/passThrough/limits.js";
import { isUnplacedOnForm8582 } from "../../../federal/passThrough/passiveActivity.js";
import { isPubliclyTraded } from "../../../federal/passThrough/publiclyTraded.js";
import { entitiesOnReturn, limitContextOf } from "../../../federal/passThrough/receipts.js";
import { routeOf } from "../../../federal/passThrough/routes.js";
import { routeEntities, type RoutedEntity } from "../../../federal/passThrough/routing.js";
import type { ResolverInputs } from "../../../resolverInputs.js";
import {
  californiaAmountsOf,
  leastPassiveNet,
  LIMITS,
  netOf,
  type CaliforniaAmounts,
  type Facts,
} from "./californiaView.js";

const BEFORE_PASSIVE = LIMIT_STAGES.filter(([name]) => name === "basis" || name === "atRisk");

type CaliforniaLimit =
  | StoppedOutcome
  | {
      kind: "allowed";
      view: PassThroughEntity;
      allowed: PassThroughItem[];
      federal: PassThroughItem[];
      partVCarry?: number;
    };

export interface CaliforniaK1Result {
  entity: PassThroughEntity;
  limit: CaliforniaLimit;
  passive: boolean;
  differs: boolean;
  hasLoss: boolean;
  /* An adjustment across activities can stand as a total only without a worksheet. */
  totalOnly: boolean;
}

/*
 * These California readers can use the item the California limits allowed.
 * A deduction elsewhere (e.g. investment interest on FTB 3526 line 1) still
 * comes from the federal return. Never copy it if a different share cleared.
 */
function otherDifference(
  entity: PassThroughEntity,
  allowed: PassThroughItem[],
  federal: PassThroughItem[],
) {
  for (const { type, amount } of entity.items) {
    if (!isLossOrDeduction(type, amount) && type !== "foreign_tax_paid") continue;
    const route = routeOf(entity.form, type);
    if (
      route === "schedule_e_part_ii" ||
      route === "schedule_d_line_5" ||
      route === "schedule_d_line_12" ||
      route === "form_4797_line_2"
    )
      continue;
    const total = (items: PassThroughItem[]) => netOf(items.filter((item) => item.type === type));
    if (total(allowed) !== total(federal)) return labelOf(type);
  }
  return undefined;
}

/*
 * A PTP reports its allowed section 1231 loss on D-1. A different part
 * held back for California would need its own carryover by character.
 */
function ptpLossDiffers(allowed: PassThroughItem[], federal: PassThroughItem[]) {
  const losses = (items: PassThroughItem[]) =>
    netOf(items.filter((item) => isSection1231(item) && (item.amount ?? 0) < 0));
  return losses(allowed) !== losses(federal);
}

function resultOf(
  routed: RoutedEntity,
  amounts: CaliforniaAmounts,
  limited: LimitedEntity | undefined,
  saleUnplaced: boolean,
  passiveLosses: boolean,
): CaliforniaLimit {
  const { entity } = routed;
  if (routed.kind === "waiting") return routed;
  if (routed.kind === "unsupported")
    return { kind: "unsupported", reason: routed.reasons.join(" ") };
  if (saleUnplaced) return { kind: "waiting", factKeys: [entity.holdingKey] };
  if (amounts.kind === "waiting") return amounts;
  const gap = (reason: string): CaliforniaLimit => ({
    kind: "unsupported",
    reason: `${entityTitle(entity)}${amounts.passive ? " on FTB 3801" : ""}: ${reason}`,
  });
  if (amounts.kind === "unsupported") return gap(amounts.reason);
  const { view, differs } = amounts;
  if (amounts.unplacedGain && (passiveLosses || isPubliclyTraded(view))) {
    return gap(
      "the California-only section 1231 gain can free passive losses, and the California K-1 amount does not identify the business or rental it belongs to.",
    );
  }
  if (!limited) return gap(LIMITS);
  if (limited.kind === "waiting") return limited;
  if (limited.kind === "unsupported") {
    /*
     * The federal limits passed. Identify the California calculation and
     * avoid asserting a gain from an unknown California opening basis.
     */
    if (limited.limit === "basis" && view.items.some((item) => item.type === "distribution")) {
      return gap(
        "California's opening basis is needed to check whether the distribution exceeds basis and creates a taxable gain under California's amounts.",
      );
    }
    const stage = limited.limit === "atRisk" ? "at-risk" : limited.limit;
    return gap(`the California ${stage} calculation cannot be completed. ${limited.reason}`);
  }
  const { basis, atRisk } = limited.carried;
  if (differs && basis.length + atRisk.length > 0) return gap(LIMITS);
  const changed = differs && otherDifference(entity, limited.allowed, routed.allowed);
  if (changed)
    return gap(
      `California's limits change the allowed ${changed}, and the return only takes the federal amount for that item.`,
    );
  if (isPubliclyTraded(view) && ptpLossDiffers(limited.allowed, routed.allowed)) {
    return gap(
      "the publicly traded partnership's passive limit allows a different section 1231 loss for California, which needs a separate carryover.",
    );
  }
  return {
    kind: "allowed",
    view,
    allowed: limited.allowed,
    federal: routed.allowed,
    partVCarry: amounts.partVCarry,
  };
}

export function californiaLimits(
  facts: Facts,
  entities: ReadonlyArray<PassThroughEntity>,
  federal: LimitContext,
  rentalLoss = false,
) {
  const entries = routeEntities(entities, federal).map((routed) => {
    const { entity } = routed;
    const amounts = californiaAmountsOf(facts, entity);
    // A missing split can stop the view but cannot make a carried loss disappear.
    const hasLoss =
      (caPassiveCarryoverOf(facts, entity.key) ?? 0) > 0 ||
      withPassiveDeductions(entity) ||
      (amounts.kind === "ready"
        ? withPassiveDeductions(amounts.view)
        : leastPassiveNet(entity) < 0);
    return { routed, amounts, hasLoss };
  });
  const passiveLosses =
    federal.passiveLosses === true || rentalLoss || entries.some((each) => each.hasLoss);
  const context = { ...federal, passiveLosses };
  const views = entries.flatMap(({ amounts }) => (amounts.kind === "ready" ? [amounts.view] : []));
  const limits = [
    ...applyLossLimits(
      views.filter((view) => !isPubliclyTraded(view)),
      context,
      BEFORE_PASSIVE,
    ),
    ...applyLossLimits(views.filter(isPubliclyTraded), context),
  ];
  const byKey = new Map(limits.map((each) => [each.entity.key, each]));
  const results = entries.map(({ routed, amounts, hasLoss }): CaliforniaK1Result => {
    const { entity } = routed;
    const saleUnplaced =
      passiveLosses &&
      isUnplacedOnForm8582(entity, entity.items) &&
      entity.holding?.soldActivity === undefined;
    const passive =
      entity.form === "1041"
        ? mayBePassive(entity) && routed.kind !== "routed"
        : amounts.passive || saleUnplaced;
    return {
      entity,
      limit: resultOf(routed, amounts, byKey.get(entity.key), saleUnplaced, passiveLosses),
      passive,
      differs: amounts.kind === "ready" ? amounts.differs : amounts.kind !== "waiting",
      hasLoss,
      totalOnly: amounts.kind === "unsupported" && amounts.totalOnly === true,
    };
  });
  return { context, results };
}

export const californiaLimitsOnReturn = (inputs: ResolverInputs) =>
  californiaLimits(inputs.facts, entitiesOnReturn(inputs), limitContextOf(inputs)).results;
