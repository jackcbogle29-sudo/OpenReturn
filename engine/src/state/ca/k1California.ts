/*
 * The California Schedule K-1 (100S, 541, 565 or 568) amounts the owner states
 * on each K-1's holding fact (facts/kinds/k1Holding.ts): the K-1s whose federal
 * items reach the given routes, their stated California amounts, and the
 * holdings that do not state one yet (the missing inputs). A capital gain has
 * its own file (k1CapitalGain.ts): the loss limits can change it.
 */

import type { K1HoldingFactValue } from "../../facts/index.js";
import {
  passThroughEntitiesOnReturn,
  type PassThroughEntity,
} from "../../federal/passThrough/items.js";
import { roleOf } from "../../federal/passThrough/itemTypes.js";
import type { Route } from "../../federal/passThrough/routes.js";
import { itemsWithRoute } from "../../federal/passThrough/routing.js";
import { spousePropertiesOnReturn } from "../../federal/rentals/passive.js";
import { atLeast, sum } from "../../money.js";
import { filingStatusOf, type ResolverInputs } from "../../resolverInputs.js";

/* The holding's answers that a California Schedule K-1 gives. */
export type CaliforniaK1Field = keyof Pick<
  K1HoldingFactValue,
  | "californiaCapitalGain"
  | "californiaSection1231Gain"
  | "californiaCapitalLossCarryover"
  | "californiaScheduleEAdjustment"
  | "californiaInterestAdjustment"
  | "californiaTaxExemptInterestAdjustment"
  | "californiaDividendAdjustment"
>;

/* The items of Schedule E, whose one stated amount is californiaScheduleEAdjustment. */
export const SCHEDULE_E_ROUTES: readonly Route[] = [
  "schedule_e_part_i",
  "schedule_e_part_ii",
  "schedule_e_part_iii",
];

export interface CaliforniaK1Amount {
  /* The stated amounts in total; undefined while one is not stated, or with no such K-1. */
  amount: number | undefined;
  /* The holding facts that do not state the amount. */
  waitingKeys: string[];
}

const hasAmountFor = (entity: PassThroughEntity, routes: readonly Route[]) =>
  routes.some((route) => itemsWithRoute(entity, route).some((item) => (item.amount ?? 0) !== 0));

/*
 * The K-1s to ask: a federal amount reaches one of the routes. A K-1 with none
 * whose owner states a California amount all the same counts too: California
 * can have an amount where the federal K-1 has 0.
 */
export function k1sForCalifornia(
  inputs: ResolverInputs,
  routes: readonly Route[],
  field: CaliforniaK1Field,
): PassThroughEntity[] {
  const joint = spousePropertiesOnReturn(filingStatusOf(inputs));
  return passThroughEntitiesOnReturn(inputs.facts, joint).entities.filter(
    (entity) => hasAmountFor(entity, routes) || (entity.holding?.[field] ?? 0) !== 0,
  );
}

/* Each K-1's stated amount, and the holdings that do not state it yet. */
export function statedByK1(
  inputs: ResolverInputs,
  routes: readonly Route[],
  field: CaliforniaK1Field,
): { amounts: number[]; waitingKeys: string[] } {
  const entities = k1sForCalifornia(inputs, routes, field);
  const waiting = entities.filter((entity) => entity.holding?.[field] === undefined);
  return {
    amounts: entities.flatMap((entity) => entity.holding?.[field] ?? []),
    waitingKeys: [...new Set(waiting.map((entity) => entity.holdingKey))],
  };
}

export function californiaK1Amount(
  inputs: ResolverInputs,
  routes: readonly Route[],
  field: CaliforniaK1Field,
): CaliforniaK1Amount {
  const { amounts, waitingKeys } = statedByK1(inputs, routes, field);
  const known = amounts.length > 0 && waitingKeys.length === 0;
  return { amount: known ? sum(...amounts) : undefined, waitingKeys };
}

/*
 * The part of a loss that column (c) of a California Schedule K-1 adds to the federal
 * one, on the K-1's Schedule E items together. Income that California only lowers
 * is no loss.
 */
export function californiaK1LossAboveFederal(inputs: ResolverInputs): number {
  const field = "californiaScheduleEAdjustment";
  const losses = k1sForCalifornia(inputs, SCHEDULE_E_ROUTES, field).map((entity) => {
    const items = SCHEDULE_E_ROUTES.flatMap((route) => itemsWithRoute(entity, route));
    const federal = sum(
      ...items.map(({ type, amount = 0 }) =>
        roleOf(type) === "deduction" ? -Math.abs(amount) : amount,
      ),
    );
    const california = federal + (entity.holding?.[field] ?? 0);
    return atLeast(0, atLeast(0, -california) - atLeast(0, -federal));
  });
  return sum(...losses);
}
