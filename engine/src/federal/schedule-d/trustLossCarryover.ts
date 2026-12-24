/*
 * An ended trust's or estate's unused capital loss: "Upon termination of the
 * trust or decedent's estate, the beneficiary succeeding to the property is
 * allowed to deduct any unused capital loss carryover". Schedule K-1 (Form 1041)
 * box 11 code C goes on Schedule D line 5; code D goes on line 12, on line 5 of
 * the 28% Rate Gain Worksheet and on line 16 of the Unrecaptured Section 1250
 * Gain Worksheet (irs-1041k1-inst-2025::sec::box-11-codes-c-and-d-unused-capital-loss::b01).
 * It counts as the beneficiary's own loss, so the Schedule D line 21 limit and
 * the carryover to next year follow from lines 5 and 12.
 */

import { roundDollars, sum } from "../../money.js";
import type { Unsupported } from "../../types.js";
import {
  joinReceipts,
  receivedAmounts,
  roundedWithReceived,
  type Receipt,
} from "../passThrough/receipts.js";

/* What the ended trusts' K-1s send to lines 5 and 12, apart from the K-1s' gains. Form 1116 reads it too. */
export interface TrustLossCarryoverInfo {
  trustShortTermCarryover?: Receipt;
  trustLongTermCarryover?: Receipt;
}

/* The K-1's amount is a loss whether the document prints a minus or not. */
function asLosses(carryover: Receipt): Receipt {
  if (carryover.kind !== "received") return carryover;
  const items = carryover.items.map(({ entity, item }) => ({
    entity,
    item: item.amount === undefined ? item : { ...item, amount: -Math.abs(item.amount) },
  }));
  return { kind: "received", items };
}

/* Line 5 or 12: every K-1's net gain or loss, less the carryovers of ended trusts. */
export function passThroughGainLine(
  gains: Receipt | undefined,
  carryover: Receipt | undefined,
): number | Unsupported | undefined {
  const receipts = [gains, carryover && asLosses(carryover)].filter((each) => each !== undefined);
  return receipts.length === 0
    ? undefined
    : roundedWithReceived(undefined, joinReceipts(...receipts));
}

/* The carryover in whole dollars, above 0; 0 while a K-1 waits or is a gap, as line 5 or 12 is with it. */
export const trustCarryoverAmount = (carryover: Receipt | undefined): number =>
  roundDollars(sum(...receivedAmounts(carryover).map(({ item }) => Math.abs(item.amount ?? 0))));
