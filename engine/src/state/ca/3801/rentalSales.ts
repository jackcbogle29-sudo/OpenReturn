/*
 * The gain on a rental's property that was sold, for FTB 3801 Parts IV and V.
 *
 * DECISION (2026-12-23, by the author, 3801-2): the gain joins the rental's row
 * in column (a).
 * - Text A, FTB 3801 Step 2: Parts IV and V take "the amount from the California
 *   Passive Activity Worksheet, Side 2, column (f)"
 *   (ca-3801-inst-2025::sec::step-2-completing-form-ftb-3801-side-1::b01), and
 *   that worksheet starts from Schedule E line 21, which has no gain on a sale.
 * - Text B, Schedule D-1: "Gains from assets used in a passive activity should
 *   be reported on Schedule D-1 but should also be reported on form FTB 3801 ...
 *   to offset losses, if any, from other passive activities"
 *   (ca-540-sched-d1-inst-2025::sec::b-special-rules::b07). Form 8582, whose
 *   Part IV and V instructions this form uses, does the same
 *   (irs-8582-inst-2025::sec::part-iv-2::b01).
 * The engine follows Text B. The worksheet keeps the Schedule E amount alone.
 */

import {
  makeRentalFactKey,
  readBusinessPropertySaleFacts,
  type BusinessPropertySaleFact,
} from "../../../facts/index.js";
import type { Form4797Activities } from "../../../federal/4797/activities.js";
import { saleAmounts } from "../../../federal/4797/saleAmount.js";
import { rentalsSoldWhole } from "../../../federal/rentals/entireSale.js";
import { sum } from "../../../money.js";
import { californiaSale } from "../schedule-d-1/california.js";

/*
 * Each rental's gain in California amounts, in the shape that Form 8582's rows
 * take (federal/8582/activities.ts reads each total). A rental with a sale that
 * cannot be figured is not here, nor one with a sale at a loss: how much of the
 * loss is allowed on Schedule D-1 is not modeled (schedule-d-1/passive.ts). A
 * rental sold whole is here with its net gain or loss, since none of its losses
 * is limited.
 */
export function californiaRentalGains(
  facts: ReadonlyArray<{ key: string; value: unknown; category: string }>,
): Form4797Activities {
  const amounts = saleAmounts(facts, californiaSale);
  const soldWhole = rentalsSoldWhole(facts);
  const gainOf = (sale: BusinessPropertySaleFact): number | undefined => {
    const amount = amounts.get(sale.key);
    if (amount === undefined || "gap" in amount) return undefined;
    const isAllowed = amount.gainOrLoss >= 0 || soldWhole.has(sale.value.rentalId ?? "");
    return isAllowed ? amount.gainOrLoss : undefined;
  };
  const sales = readBusinessPropertySaleFacts(facts).sales.filter(
    (sale) => sale.value.rentalId !== undefined,
  );
  const rentals = [...new Set(sales.map((sale) => sale.value.rentalId ?? ""))];
  return {
    amounts: rentals.flatMap((rentalId) => {
      const gains = sales.filter((sale) => sale.value.rentalId === rentalId).map(gainOf);
      return gains.includes(undefined)
        ? []
        : [{ key: makeRentalFactKey(rentalId), ordinary: 0, total: sum(...gains) }];
    }),
    waiting: false,
  };
}
