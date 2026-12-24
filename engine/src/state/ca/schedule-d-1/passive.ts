/*
 * Schedule D-1 and FTB 3801: "get form FTB 3801 ... to see how much of the loss
 * is allowed before entering it on Schedule D-1. Gains from assets used in a
 * passive activity should be reported on Schedule D-1 but should also be
 * reported on form FTB 3801 ... to offset losses, if any, from other passive
 * activities" (ca-540-sched-d1-inst-2025::sec::b-special-rules::b07). FTB 3801
 * takes a rental's gain (3801/rentalSales.ts). It takes no loss on property
 * sold, and no passive business, so those cannot be placed while it files. The
 * sales here leave out a rental sold whole: none of its losses is limited.
 */

import {
  businessesOnReturn,
  makeBusinessFactKey,
  makeRentalFactKey,
  rentalsOnReturn,
  type BusinessPropertySaleFact,
} from "../../../facts/index.js";
import type { PlacedProperty } from "../../../federal/4797/properties.js";
import { californiaPassive } from "../3801/californiaRentals.js";

/* A row's gain or loss: a Part I or II row's column (g), a Part III column's line 24. */
const gainOrLossOf = (each: PlacedProperty): number =>
  each.part === "part_iii" ? each.column.line24 : each.row.gainOrLoss;

/*
 * The sale's activity is passive for California: a rental (every rental activity
 * is, californiaPassive; undefined while its answers are missing counts), or a
 * Schedule C business the owner did not materially participate in.
 */
function passiveForCalifornia(
  sale: BusinessPropertySaleFact,
  rentals: Map<string, Parameters<typeof californiaPassive>[0]>,
  passiveBusinesses: Set<string>,
): boolean {
  const { rentalId, businessId } = sale.value;
  if (rentalId !== undefined) {
    const rental = rentals.get(makeRentalFactKey(rentalId));
    return rental !== undefined && californiaPassive(rental) !== false;
  }
  return businessId !== undefined && passiveBusinesses.has(makeBusinessFactKey(businessId));
}

/* A loss, or a gain of an activity that is not a rental: FTB 3801 does not take it. */
const notOnForm3801 = (sale: BusinessPropertySaleFact, gainOrLoss: number): boolean =>
  gainOrLoss < 0 || (gainOrLoss > 0 && sale.value.rentalId === undefined);

/*
 * Why a California passive activity's gain or loss cannot be placed while FTB
 * 3801 files, or undefined. Schedule D-1 then files: its amounts cannot be
 * compared with federal Form 4797, whose loss Form 8582 decides.
 */
export function californiaPassiveGap(
  facts: ReadonlyArray<{ key: string; value: unknown; category: string }>,
  joint: boolean,
  sales: BusinessPropertySaleFact[],
  placed: PlacedProperty[],
): string | undefined {
  const rentals = new Map(
    rentalsOnReturn(facts, joint).properties.map((each) => [each.key, each.value]),
  );
  const passiveBusinesses = new Set(
    businessesOnReturn(facts, joint)
      .businesses.filter((each) => each.value.materiallyParticipated === false)
      .map((each) => each.key),
  );
  const named = sales.flatMap((sale, index) =>
    notOnForm3801(sale, gainOrLossOf(placed[index])) &&
    passiveForCalifornia(sale, rentals, passiveBusinesses)
      ? [sale.value.description]
      : [],
  );
  if (named.length === 0) return undefined;
  return `${named.join(", ")}: a gain or loss of an asset used in an activity that is passive for California while FTB 3801 files. FTB 3801 decides how much of a loss is allowed and offsets its losses with a gain (b-special-rules::b07), and the engine puts only a rental's gain on it.`;
}
