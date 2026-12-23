/*
 * Oil and gas depletion on a partnership's or an S corporation's K-1 (Form 1065
 * box 20 code T, Form 1120-S box 17 code R). The entity does not deduct it: "the
 * depletion allowance shall be computed separately by the partners and not by
 * the partnership" (usc-26-2025::sec::s613a::c-7-D), and "separately by each
 * shareholder" (::c-11-A). So the K-1's royalties and business income are
 * before depletion, and the K-1 stays unsupported, with a reason that names the
 * missing deduction.
 */

import {
  describeItem,
  entityTitle,
  type PassThroughEntity,
  type PassThroughItem,
} from "./items.js";

/*
 * Box 20 code T (irs-1065k1-inst-2025::sec::box-20-other-information::b12) and
 * box 17 code R (irs-1120sk1-inst-2025::sec::box-17-other-information::b09).
 */
export const isOilAndGasDepletion = (item: PassThroughItem) =>
  item.type === "other_information" && item.detail === "oil_gas_depletion";

/* Why a K-1 that lists oil and gas depletion information is not complete. */
export function depletionReason(entity: PassThroughEntity): string | undefined {
  const listed = entity.items.find(isOilAndGasDepletion);
  if (listed === undefined) return undefined;
  return `${entityTitle(entity)}: ${describeItem(listed)} is oil and gas depletion information. The owner, not the entity, figures the depletion deduction for each property (cost depletion, or percentage depletion with its limits), and the engine does not. Missing: the 2025 depletion deduction for each property on the K-1's statement.`;
}
