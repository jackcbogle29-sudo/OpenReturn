/*
 * The Part I amounts of a California Schedule K-1: "report this amount on Schedule P
 * (540) ... Part I, line 12" for a trust's or an estate's line 12, column (d)
 * (ca-541-sched-k1-inst-2025::sec::line-12a-adjustment-for-alternative-minimum-tax-purposes::b01),
 * and lines 17a to 17c of a partnership's (15a to 15c of an S corporation's) "to
 * complete Schedule P"
 * (ca-565-sched-k1-inst-2025::sec::line-17a-through-line-17f-column-d::b01,
 * ca-100s-sched-k1-inst-2025::sec::line-15a-through-line-15f::b01).
 *
 * The taxpayer states each line (ca_amt.adjustment.*, 0 is an answer): the federal
 * K-1 shows that there is an item and not California's amount. Its line is the
 * one Form 6251 has for it: depreciation and depletion of a passive activity go to
 * line 11 and not to lines 8 and 13b
 * (ca-540-sched-p-inst-2025::sec::property-placed-in-service-after-1998::b02).
 *
 * A qualified taxpayer leaves out the adjustments "attributable to any trade or
 * business" (::g-alternative-minimum-taxable-income-amti-exclusion::b04), so with
 * stated receipts under the limit only the trust's line is asked.
 */

import {
  CA_AMT_ADJUSTMENT_KEYS,
  CA_AMT_KEYS,
  isCaAmtiExclusion,
  type CaAmtAdjustmentName,
} from "../../../facts/index.js";
import { k1AdjustmentLine, type K1Adjustment } from "../../../federal/6251/k1AmtItems.js";
import {
  passThroughEntitiesOnReturn,
  type PassThroughEntity,
  type PassThroughItem,
} from "../../../federal/passThrough/items.js";
import { spousePropertiesOnReturn } from "../../../federal/rentals/passive.js";
import { filingStatusOf, num, type ResolverInputs } from "../../../resolverInputs.js";
import { QUALIFIED_TAXPAYER_RECEIPTS_LIMIT } from "./lines.js";

const CALIFORNIA_LINE: Readonly<Record<K1Adjustment, CaAmtAdjustmentName>> = {
  postDepreciation1986: "postDepreciation",
  dispositionOfProperty: "adjustedGainOrLoss",
  depletion: "depletion",
  passiveActivities: "passiveActivities",
};

/* The Part I line of a K-1's item (Schedule P (540) and (540NR)); undefined for every other item. */
export function californiaAmtLine(
  entity: PassThroughEntity,
  item: PassThroughItem,
): CaAmtAdjustmentName | undefined {
  if (item.type !== "amt_item" || item.amount === 0) return undefined;
  if (entity.form === "1041")
    return item.detail === "adjustment_total" ? "estateOrTrustBeneficiary" : undefined;
  const line = k1AdjustmentLine(entity, item);
  return line && CALIFORNIA_LINE[line];
}

function isQualifiedTaxpayer(inputs: ResolverInputs): boolean {
  const exclusion = inputs.factByKey.get(CA_AMT_KEYS.amtiExclusion);
  return (
    isCaAmtiExclusion(exclusion) &&
    exclusion.aggregateGrossReceipts < QUALIFIED_TAXPAYER_RECEIPTS_LIMIT
  );
}

/* The stated lines that a K-1 of the return makes necessary, by fact key; undefined while not stated. */
export function k1AdjustmentAnswers(inputs: ResolverInputs): Record<string, unknown> {
  const joint = spousePropertiesOnReturn(filingStatusOf(inputs));
  const { entities } = passThroughEntitiesOnReturn(inputs.facts, joint);
  const lines = entities.flatMap((entity) =>
    entity.items.flatMap((item) => californiaAmtLine(entity, item) ?? []),
  );
  const needed = lines.filter(
    (line) => line === "estateOrTrustBeneficiary" || !isQualifiedTaxpayer(inputs),
  );
  return Object.fromEntries(
    needed.map((line) => {
      const key = CA_AMT_ADJUSTMENT_KEYS[line];
      return [key, num(inputs, key)];
    }),
  );
}
