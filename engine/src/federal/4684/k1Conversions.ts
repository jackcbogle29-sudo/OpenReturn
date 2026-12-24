/*
 * The K-1s' net gain from involuntary conversions "due to casualty or theft" on
 * line 34, one row for each K-1 with its amount in column (c)
 * (irs-1120sk1-inst-2025::sec::box-10-other-income-loss::b01, code B;
 * irs-1065k1-inst-2025::sec::box-11-other-income-loss::b01). Line 34 is
 * "Casualty or Theft of Property Held More Than One Year", so the gain goes on
 * to Form 4797 line 3. A net loss is the K-1's gap (passThrough/routing.ts): its
 * column is not known. The entity's own Form 4684 has the Part I.
 */

import { roundDollars, sum } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import { k1EntitiesWithRoute, receivedOnReturn } from "../passThrough/receipts.js";
import type { PartIIRow } from "./sectionB.js";

export interface K1Conversions {
  /* The K-1s with such an amount, one that waits or is a gap too. */
  keys: string[];
  rows: PartIIRow[];
  waitsOn: string[];
  gap?: string;
}

export function k1Conversions(inputs: ResolverInputs): K1Conversions {
  const sent = k1EntitiesWithRoute(inputs, "form_4684_line_34");
  const keys = [...new Set(sent.map(({ entity }) => entity.key))];
  const receipt = receivedOnReturn(inputs, "form_4684_line_34");
  if (receipt.kind === "waiting") return { keys, rows: [], waitsOn: receipt.factKeys };
  if (receipt.kind === "unsupported") {
    return { keys, rows: [], waitsOn: [], gap: receipt.reason };
  }
  if (receipt.items.some(({ item }) => (item.amount ?? 0) < 0)) {
    const gap =
      "A Schedule K-1 has a net loss from involuntary conversions, and its column on line 34 is not known.";
    return { keys, rows: [], waitsOn: [], gap };
  }
  const entities = [...new Set(receipt.items.map(({ entity }) => entity))];
  const rows = entities.map((entity): PartIIRow => {
    const own = receipt.items.filter((each) => each.entity === entity);
    return {
      description: `Schedule K-1, ${entity.name}`,
      businessLoss: undefined,
      incomeProducingLoss: undefined,
      gain: sum(roundDollars(sum(...own.map(({ item }) => item.amount)))),
    };
  });
  return { keys, rows, waitsOn: [] };
}
