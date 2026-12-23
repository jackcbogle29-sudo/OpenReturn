/*
 * Form 4952 line 4a and FTB 3526 line 4a: "Also include on line 4a (or 4d, if
 * applicable) net passive income from a passive activity of a publicly traded
 * partnership (as defined in section 469(k)(2))"
 * (irs-4952-form-2025::sec::part-ii-net-investment-income::b01;
 * ca-3526-inst-2025::sec::line-4a::b01). It is the net gain portion that
 * Schedule E takes in column (k) (publiclyTraded.ts); a gain on the sale of the
 * interest is on Schedule D, which line 4d reads.
 */

import type { ResolverInputs } from "../../resolverInputs.js";
import { isPubliclyTraded } from "./publiclyTraded.js";
import { receivedAt, routedOnReturn, type Receipt } from "./receipts.js";

/* The net gain portion of each publicly traded partnership on this return. */
export function ptpNetIncome(inputs: ResolverInputs): Receipt {
  const routed = routedOnReturn(inputs).filter(({ entity }) => isPubliclyTraded(entity));
  const receipt = receivedAt(routed, "schedule_e_part_ii");
  if (receipt.kind !== "received") return receipt;
  return { kind: "received", items: receipt.items.filter(({ item }) => item.ptpNetGain === true) };
}
