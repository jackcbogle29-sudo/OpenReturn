/*
 * California's basis of a K-1 interest sold this year. Schedule D (540 or 540NR) line 1
 * column (c) is "the cost or adjusted basis of the asset for California purposes"
 * (ca-540-sched-d-inst-2025::sec::line-1::b02), and an owner's basis moves with the
 * income and losses that California counts (its Schedule K-1, column (d)), of this year
 * and of every year before. So a sale that a K-1's holding names waits for its
 * California basis, the fact next to the trade (californiaBasisKeyOf); the federal
 * basis is an answer too. Any other sale keeps the federal basis while no fact states
 * another.
 */

import {
  californiaBasisKeyOf,
  recordedSaleBasis,
  type K1HoldingFactValue,
} from "../../facts/index.js";
import { entitiesOnReturn } from "../../federal/passThrough/receipts.js";
import { sum } from "../../money.js";
import { num, type ResolverInputs } from "../../resolverInputs.js";

type FactRows = Parameters<typeof recordedSaleBasis>[0];

/* The keys of the California bases that nobody has stated, of the sales that a K-1's holding names. */
export function k1SaleBasesAsked(inputs: ResolverInputs): string[] {
  const recorded = new Set(inputs.trades.factKeys);
  if (recorded.size === 0) return [];
  const sold = entitiesOnReturn(inputs)
    .filter(({ form }) => form !== "1041")
    .flatMap(({ holding }) => holding?.dispositionSaleKeys ?? []);
  return [...new Set(sold)]
    .filter((key) => recorded.has(key))
    .map(californiaBasisKeyOf)
    .filter((key) => num(inputs, key) === undefined);
}

const californiaBasisOf = (facts: FactRows, saleKey: string) =>
  facts.find((fact) => fact.key === californiaBasisKeyOf(saleKey))?.value;

/* The keys of those that one holding's recorded sales still need. */
export function californiaBasesMissing(
  facts: FactRows,
  holding: K1HoldingFactValue | undefined,
): string[] {
  return [...new Set(holding?.dispositionSaleKeys)]
    .filter((key) => recordedSaleBasis(facts, [key]) !== undefined)
    .filter((key) => typeof californiaBasisOf(facts, key) !== "number")
    .map(californiaBasisKeyOf);
}

/* What the stated California bases take off the gain of the sales that the holding names; 0 while one is missing. */
export function californiaGainDifference(
  facts: FactRows,
  holding: K1HoldingFactValue | undefined,
): number {
  const differences = [...new Set(holding?.dispositionSaleKeys)].map((key) => {
    const stated = californiaBasisOf(facts, key);
    const federal = recordedSaleBasis(facts, [key]);
    return typeof stated === "number" && federal !== undefined ? sum(federal, -stated) : 0;
  });
  return sum(...differences);
}
