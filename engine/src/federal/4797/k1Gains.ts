/*
 * The K-1s' ordinary gain or loss for Form 4797 line 10: a partner's gain from a
 * distribution under section 751(b) (box 11 code L) and a specially allocated
 * ordinary gain (code R), each "Report this amount on Form 4797, Part II, line
 * 10" (irs-1065k1-inst-2025::sec::box-11-other-income-loss::b05, ::b13). One
 * row for each K-1, with columns (a) and (g) only: the K-1 states no property,
 * date or price.
 */

import { roundDollars, sum } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import { k1EntitiesWithRoute, receivedOnReturn } from "../passThrough/receipts.js";
import type { SaleRow } from "./properties.js";

export interface K1OrdinaryGains {
  /* The K-1s with such an amount, one that waits or is a gap too. */
  keys: string[];
  rows: SaleRow[];
  waitsOn: string[];
  gap?: string;
}

export function k1OrdinaryGains(inputs: ResolverInputs): K1OrdinaryGains {
  const sent = k1EntitiesWithRoute(inputs, "form_4797_line_10");
  const keys = [...new Set(sent.map(({ entity }) => entity.key))];
  const receipt = receivedOnReturn(inputs, "form_4797_line_10");
  if (receipt.kind === "waiting") return { keys, rows: [], waitsOn: receipt.factKeys };
  if (receipt.kind === "unsupported") {
    return { keys, rows: [], waitsOn: [], gap: receipt.reason };
  }
  const entities = [...new Set(receipt.items.map(({ entity }) => entity))];
  const rows = entities.map((entity): SaleRow => {
    const own = receipt.items.filter((each) => each.entity === entity);
    return {
      description: `From Schedule K-1 (Form ${entity.form})`,
      dateAcquired: "",
      dateSold: "",
      grossSalesPrice: 0,
      costPlusExpense: 0,
      gainOrLoss: sum(roundDollars(sum(...own.map(({ item }) => item.amount)))),
      fromScheduleK1: true,
    };
  });
  return { keys, rows, waitsOn: [] };
}
