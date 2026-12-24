/*
 * Form 4797 line 2 from the partnership and S corporation K-1s: "If the amount is
 * either (a) a loss that isn't from a passive activity or (b) a gain, report it in
 * column (g) of Form 4797, line 2. Don't complete columns (b) through (f) ...
 * Instead, enter 'From Schedule K-1 (Form 1065)' across these columns"
 * (irs-1065k1-inst-2025::sec::box-10-net-section-1231-gain-loss::b01,
 * irs-1120sk1-inst-2025::sec::box-9-net-section-1231-gain-loss::b02). One row for each
 * amount the basis, at-risk and passive limits allow, a loss carried from an
 * earlier year on its own. The PDF has a separate field for each of columns (b) to
 * (f), so column (a) has the words and the entity's name.
 */

import { roundDollars } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import { k1ActivityKey } from "../passThrough/activityType.js";
import type { PassThroughItem } from "../passThrough/items.js";
import {
  k1KeysWithRoute,
  receivedAmounts,
  receivedOnReturn,
  type ReceivedItem,
} from "../passThrough/receipts.js";
import type { LinkedProperty } from "./activities.js";
import type { PlacedProperty } from "./properties.js";

const ROUTE = "form_4797_line_2";

export interface K1Section1231 {
  /* The line 2 rows, each with its K-1's activity. */
  rows: LinkedProperty[];
  /* The K-1s that file the form. */
  k1Keys: string[];
  /* The facts a K-1 waits on: lines 7 to 18b wait. */
  waitsOn: string[];
  /* A K-1 whose amount is not known: lines 7 to 18b are a gap. */
  gap?: string;
}

/* One line 2 row: columns (a) and (g). Schedule D-1 (540) prints California's (state/ca/schedule-d-1/k1Rows.ts). */
export const k1Row = (description: string, amount: number): PlacedProperty => ({
  part: "part_i",
  row: {
    description,
    dateAcquired: "",
    dateSold: "",
    grossSalesPrice: 0,
    costPlusExpense: 0,
    gainOrLoss: amount,
    fromScheduleK1: true,
  },
});

/* What column (a) adds for a loss held back in an earlier year and allowed now. */
export const carriedText = (item: PassThroughItem) =>
  item.fromPriorYear === true ? ", loss carried from an earlier year" : "";

const rowOf = ({ entity, item }: ReceivedItem): LinkedProperty => ({
  ...k1Row(
    `From Schedule K-1 (Form ${entity.form}), ${entity.name}${carriedText(item)}`,
    roundDollars(item.amount ?? 0),
  ),
  activity: k1ActivityKey(entity, item),
});

export function k1Section1231(inputs: ResolverInputs): K1Section1231 {
  const receipt = receivedOnReturn(inputs, ROUTE);
  if (receipt.kind === "received") {
    const received = receivedAmounts(receipt);
    return {
      rows: received.map(rowOf),
      k1Keys: [...new Set(received.map(({ entity }) => entity.key))],
      waitsOn: [],
    };
  }
  const k1Keys = k1KeysWithRoute(inputs, ROUTE);
  return receipt.kind === "waiting"
    ? { rows: [], k1Keys, waitsOn: receipt.factKeys }
    : { rows: [], k1Keys, waitsOn: [], gap: receipt.reason };
}
