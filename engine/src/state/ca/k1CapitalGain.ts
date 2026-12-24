/*
 * A K-1's capital gain or loss for California: Schedule D (540 or 540NR) line
 * 2 combines the California Schedules K-1 (k1California.ts). It takes the
 * amount the owner states, column (d) of the California K-1's net capital gain
 * lines, unless a loss limit is in the way: "you must first apply the basis,
 * at-risk, and the passive activity loss limitations before such
 * losses/deductions can be deducted on your California return"
 * (ca-565-sched-k1-inst-2025::sec::schedule-k-1-565::b01), and the K-1 prints
 * the amount before them.
 */

import { entityTitle, type PassThroughEntity } from "../../federal/passThrough/items.js";
import { limitContextOf, routedOnReturn } from "../../federal/passThrough/receipts.js";
import type { Route } from "../../federal/passThrough/routes.js";
import {
  allowedWithRoute,
  itemsWithRoute,
  type RoutedEntity,
} from "../../federal/passThrough/routing.js";
import { roundDollars, sum } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import { californiaLimitsOf } from "./3801/californiaView.js";
import { k1sForCalifornia, type CaliforniaK1Amount } from "./k1California.js";

const SHORT_TERM: Route = "schedule_d_line_5";
const LONG_TERM: Route = "schedule_d_line_12";
const ROUTES: readonly Route[] = [SHORT_TERM, LONG_TERM];

/* The K-1's gains and losses for Schedule D, a loss carried from an earlier year included. */
const itemsFor = (entity: PassThroughEntity) =>
  ROUTES.flatMap((route) => itemsWithRoute(entity, route));

const k1sWithGain = (inputs: ResolverInputs) =>
  k1sForCalifornia(inputs, ROUTES, "californiaCapitalGain");

/* What this year's federal K-1 prints for Schedule D, before the loss limits. */
function printedGain(entity: PassThroughEntity): number {
  const thisYear = itemsFor(entity).filter((item) => item.fromPriorYear !== true);
  return sum(...thisYear.map((item) => item.amount));
}

/* The stated California amount is the federal K-1's, in whole dollars. */
const sameAsFederal = (entity: PassThroughEntity) =>
  roundDollars(entity.holding?.californiaCapitalGain) === roundDollars(printedGain(entity));

/*
 * Whether Schedule D (540) files: the holdings whose California gain is not
 * stated yet, and those whose gain is not the federal K-1's.
 */
export function k1GainsAgainstFederal(inputs: ResolverInputs): {
  waiting: string[];
  differ: string[];
} {
  const entities = k1sWithGain(inputs);
  const stated = (entity: PassThroughEntity) => entity.holding?.californiaCapitalGain !== undefined;
  const keysOf = (each: PassThroughEntity[]) => [...new Set(each.map((one) => one.holdingKey))];
  return {
    waiting: keysOf(entities.filter((entity) => !stated(entity))),
    differ: keysOf(entities.filter((entity) => stated(entity) && !sameAsFederal(entity))),
  };
}

/* One K-1's gain on each return, or the keys it waits on, or why it is not known. */
export interface K1GainOnReturns {
  entity: PassThroughEntity;
  /* What federal Schedule D lines 5 and 12 take after the limits. */
  federal?: number;
  california?: number;
  waitsOn: string[];
  gap?: string;
}

const limitedGap = (entity: PassThroughEntity) =>
  `${entityTitle(entity)}: the basis or at-risk limit changes this K-1's capital loss on one of the returns, and the California Schedule K-1 has another amount than the federal one. California's own limit on that loss is not figured.`;

/*
 * With the federal K-1's amount stated, California takes what the federal
 * limits allow, a loss carried from an earlier year included: "Generally,
 * California tax law conforms to federal tax law concerning basis limitations"
 * (ca-565-sched-k1-inst-2025::sec::basis-rules::b01). Another amount stands
 * only when no limit changed the federal one, and a loss only when none cuts
 * California's own (3801/californiaView.ts).
 */
function gainOnReturns(inputs: ResolverInputs, routed: RoutedEntity): K1GainOnReturns {
  const { entity } = routed;
  const stated = entity.holding?.californiaCapitalGain;
  if (stated === undefined) return { entity, waitsOn: [entity.holdingKey] };
  if (routed.kind === "waiting") return { entity, waitsOn: routed.factKeys };
  const allowed = ROUTES.flatMap((route) => allowedWithRoute(routed, route));
  if (routed.kind === "unsupported" && itemsFor(entity).length > 0 && allowed.length === 0) {
    return { entity, waitsOn: [], gap: routed.reasons.join(" ") };
  }
  const federal = sum(...allowed.map((item) => item.amount));
  if (sameAsFederal(entity)) return { entity, federal, california: federal, waitsOn: [] };
  if (roundDollars(federal) !== roundDollars(printedGain(entity))) {
    return { entity, waitsOn: [], gap: limitedGap(entity) };
  }
  if (stated >= 0) return { entity, federal, california: stated, waitsOn: [] };
  const { cut, waitsOn } = californiaLimitsOf(inputs.facts, entity, limitContextOf(inputs));
  if (cut) return { entity, waitsOn, gap: limitedGap(entity) };
  return waitsOn.length > 0
    ? { entity, waitsOn }
    : { entity, federal, california: stated, waitsOn };
}

/* Every K-1 with a capital gain or loss on either return. */
export function k1GainsOnReturns(inputs: ResolverInputs): K1GainOnReturns[] {
  const keys = new Set(k1sWithGain(inputs).map((entity) => entity.key));
  if (keys.size === 0) return [];
  return routedOnReturn(inputs)
    .filter(({ entity }) => keys.has(entity.key))
    .map((routed) => gainOnReturns(inputs, routed));
}

/* Schedule D (540 or 540NR) line 2: every California K-1 gain combined. */
export function californiaK1CapitalGain(
  inputs: ResolverInputs,
): CaliforniaK1Amount & { gap?: string } {
  const gains = k1GainsOnReturns(inputs);
  const waitingKeys = [...new Set(gains.flatMap((gain) => gain.waitsOn))];
  const gap = gains.find((gain) => gain.gap !== undefined)?.gap;
  const known = gains.length > 0 && waitingKeys.length === 0 && gap === undefined;
  return {
    amount: known ? sum(...gains.map((gain) => gain.california)) : undefined,
    waitingKeys,
    ...(gap === undefined ? {} : { gap }),
  };
}

/*
 * The holding period of a K-1's California difference: its federal gains' when
 * they are all short term or all long term. The owner states one net amount,
 * so with both kinds, or with no federal gain, it is not known.
 */
export function termOfK1Gain(entity: PassThroughEntity): "short" | "long" | undefined {
  const has = (route: Route) => itemsWithRoute(entity, route).length > 0;
  if (has(SHORT_TERM) === has(LONG_TERM)) return undefined;
  return has(LONG_TERM) ? "long" : "short";
}
