/*
 * A K-1's capital gain or loss for California: Schedule D (540 or 540NR) line
 * 2 combines the California Schedules K-1 (k1California.ts). It takes the
 * amount the owner states, column (d) of the California K-1's net capital gain
 * lines, unless a loss limit is in the way: "you must first apply the basis,
 * at-risk, and the passive activity loss limitations before such
 * losses/deductions can be deducted on your California return"
 * (ca-565-sched-k1-inst-2025::sec::schedule-k-1-565::b01), and the K-1 prints
 * the amount before them (3801/californiaLimits.ts).
 */

import type { PassThroughEntity, PassThroughItem } from "../../federal/passThrough/items.js";
import { limitContextOf, routedOnReturn } from "../../federal/passThrough/receipts.js";
import type { Route } from "../../federal/passThrough/routes.js";
import {
  allowedWithRoute,
  itemsWithRoute,
  type RoutedEntity,
} from "../../federal/passThrough/routing.js";
import { roundDollars, sum } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import { californiaItems } from "./3801/californiaLimits.js";
import { californiaAmountsOf, isCapitalGain } from "./3801/californiaView.js";
import { k1sForCalifornia, type CaliforniaK1Amount } from "./k1California.js";

const SHORT_TERM: Route = "schedule_d_line_5";
const LONG_TERM: Route = "schedule_d_line_12";
const ROUTES: readonly Route[] = [SHORT_TERM, LONG_TERM];

/* The K-1's gains and losses for Schedule D, a loss carried from an earlier year included. */
const itemsFor = (entity: PassThroughEntity) =>
  ROUTES.flatMap((route) => itemsWithRoute(entity, route));

const k1sWithGain = (inputs: ResolverInputs) =>
  k1sForCalifornia(inputs, ROUTES, "californiaCapitalGain");

const totalOf = (items: PassThroughItem[]) => sum(...items.map((item) => item.amount));

/* What this year's federal K-1 prints for Schedule D, before the loss limits. */
function printedGain(entity: PassThroughEntity): number {
  return totalOf(itemsFor(entity).filter((item) => item.fromPriorYear !== true));
}

/* One K-1's gain on each return, or the keys it waits on, or why it is not known. */
export interface K1GainOnReturns {
  entity: PassThroughEntity;
  /* What federal Schedule D lines 5 and 12 take after the limits. */
  federal?: number;
  california?: number;
  /* The owner states another amount than the federal one, or California's limits leave another part of it. */
  differs: boolean;
  waitsOn: string[];
  gap?: string;
}

function gainOnReturns(inputs: ResolverInputs, routed: RoutedEntity): K1GainOnReturns {
  const { entity } = routed;
  const stated = roundDollars(entity.holding?.californiaCapitalGain);
  if (stated === undefined) return { entity, differs: false, waitsOn: [entity.holdingKey] };
  const known = { entity, differs: stated !== roundDollars(printedGain(entity)), waitsOn: [] };
  if (routed.kind === "waiting") return { ...known, waitsOn: routed.factKeys };
  const allowed = ROUTES.flatMap((route) => allowedWithRoute(routed, route));
  if (routed.kind === "unsupported" && itemsFor(entity).length > 0 && allowed.length === 0) {
    return { ...known, gap: routed.reasons.join(" ") };
  }
  const amounts = californiaAmountsOf(inputs.facts, entity);
  const part = californiaItems(amounts, allowed, isCapitalGain, limitContextOf(inputs));
  if (part.kind === "waiting") return { ...known, waitsOn: part.factKeys };
  if (part.kind === "unsupported") return { ...known, differs: true, gap: part.reason };
  const [federal, california] = [totalOf(allowed), totalOf(part.items)];
  const differs = known.differs || roundDollars(federal) !== roundDollars(california);
  return { ...known, federal, california, differs };
}

/* Every K-1 with a capital gain or loss on either return. */
export function k1GainsOnReturns(inputs: ResolverInputs): K1GainOnReturns[] {
  const keys = new Set(k1sWithGain(inputs).map((entity) => entity.key));
  if (keys.size === 0) return [];
  return routedOnReturn(inputs)
    .filter(({ entity }) => keys.has(entity.key))
    .map((routed) => gainOnReturns(inputs, routed));
}

/*
 * Whether Schedule D (540) files: the holdings whose California gain is not the federal
 * one, and the answers without which nobody can tell.
 */
export function k1GainsAgainstFederal(inputs: ResolverInputs): {
  waiting: string[];
  differ: string[];
} {
  const gains = k1GainsOnReturns(inputs);
  const differ = gains.filter(({ differs }) => differs).map(({ entity }) => entity.holdingKey);
  return {
    waiting: [...new Set(gains.flatMap(({ waitsOn }) => waitsOn))],
    differ: [...new Set(differ)],
  };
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
