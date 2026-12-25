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

import type { PassThroughEntity, PassThroughItem } from "../../federal/passThrough/items.js";
import { routeOf, type Route } from "../../federal/passThrough/routes.js";
import { itemsWithRoute } from "../../federal/passThrough/routing.js";
import { roundDollars, sum } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import { californiaLimitsOnReturn, type CaliforniaK1Result } from "./3801/californiaLimits.js";
import { k1sForCalifornia, type CaliforniaK1Amount } from "./k1California.js";

const SHORT_TERM: Route = "schedule_d_line_5";
const LONG_TERM: Route = "schedule_d_line_12";
const ROUTES: readonly Route[] = [SHORT_TERM, LONG_TERM];

const k1sWithGain = (inputs: ResolverInputs) =>
  k1sForCalifornia(inputs, ROUTES, "californiaCapitalGain");

/*
 * Schedule D (540) compares the gains AFTER the limits. A difference
 * elsewhere on the same K-1 can change a loss even with equal printed gains.
 */
export function k1GainsAgainstFederal(inputs: ResolverInputs): {
  waiting: string[];
  differ: string[];
} {
  const gains = k1GainsOnReturns(inputs);
  const differs = gains.filter(
    ({ gap, federal, california }) =>
      gap !== undefined || roundDollars(federal) !== roundDollars(california),
  );
  return {
    waiting: [...new Set(gains.flatMap((gain) => gain.waitsOn))],
    differ: [...new Set(differs.map((gain) => gain.entity.holdingKey))],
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

function gainOnReturns({ entity, limit }: CaliforniaK1Result): K1GainOnReturns {
  const stated = entity.holding?.californiaCapitalGain;
  if (stated === undefined) return { entity, waitsOn: [entity.holdingKey] };
  if (limit.kind === "waiting") return { entity, waitsOn: limit.factKeys };
  if (limit.kind === "unsupported") return { entity, waitsOn: [], gap: limit.reason };
  const total = (items: PassThroughItem[]) =>
    sum(
      ...items
        .filter((item) => {
          const route = routeOf(entity.form, item.type);
          return route === SHORT_TERM || route === LONG_TERM;
        })
        .map((item) => item.amount),
    );
  const federal = total(limit.federal);
  // A trust has no shareholder or partner basis limit.
  const california = entity.form === "1041" ? stated : total(limit.allowed);
  return { entity, federal, california, waitsOn: [] };
}

/* Every K-1 with a capital gain or loss on either return. */
export function k1GainsOnReturns(inputs: ResolverInputs): K1GainOnReturns[] {
  const keys = new Set(k1sWithGain(inputs).map((entity) => entity.key));
  if (keys.size === 0) return [];
  return californiaLimitsOnReturn(inputs)
    .filter(({ entity }) => keys.has(entity.key))
    .map(gainOnReturns);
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
