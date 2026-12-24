/*
 * A rental sold in the year an owner died, with losses not allowed in earlier
 * years. The late owner's part of them is not the seller's to use: "The
 * decedent's losses are allowed only to the extent they exceed the amount by
 * which the transferee's basis in the passive activity has been increased"
 * (irs-pub-925-2025::sec::licensing-of-intangible-property::b06), and the rest
 * "shall not be allowed as a deduction for any taxable year"
 * (usc-26-2025::sec::s469::g-2; California changes only section 469(g)(1)(A),
 * ca-rtc-2025::sec::s17561::c). The engine does not figure that rise, so the
 * losses are a gap: the federal ones on Form 4797, California's on FTB 3801.
 * After a death in an earlier year, last year's forms hold the seller's own
 * losses.
 */

import {
  INHERITED,
  makeRentalFactKey,
  readBusinessPropertySaleFacts,
  type BusinessPropertySaleFactValue,
  type RentalFactValue,
} from "../../facts/index.js";
import { TAX_YEAR, yearOf } from "../8824/lines.js";

type FactRow = { key: string; value: unknown; category: string };

/* The death that takes losses away, in words; undefined with none. An inherited rental says when its owner died. */
function deathOf({ dateAcquired, ownerDiedOn }: BusinessPropertySaleFactValue): string | undefined {
  if (ownerDiedOn === undefined) {
    return dateAcquired === INHERITED ? "was inherited on a day that is not stated" : undefined;
  }
  return yearOf(ownerDiedOn) === TAX_YEAR ? "was sold in the year an owner of it died" : undefined;
}

/* The fact key of each rental sold after such a death, with the reason that its losses of earlier years are a gap. */
export function lateOwnerGaps(facts: ReadonlyArray<FactRow>): Map<string, string> {
  return new Map(
    readBusinessPropertySaleFacts(facts).sales.flatMap(({ value }): Array<[string, string]> => {
      const death = deathOf(value);
      if (value.rentalId === undefined || death === undefined) return [];
      const reason = `The rental ${value.rentalId} ${death}, and it has losses that were not allowed in earlier years. A late spouse's part of them counts only above the rise in the property's basis at the death (section 469(g)(2)), which the engine does not figure. Losses of any other late owner are not this return's: the rental is recorded without them.`;
      return [[makeRentalFactKey(value.rentalId), reason]];
    }),
  );
}

/* The gap of the first such rental with a federal loss carried. */
export function lateOwnerGap(
  facts: ReadonlyArray<FactRow>,
  rentals: ReadonlyArray<{ key: string; value: RentalFactValue }>,
): string | undefined {
  const gaps = lateOwnerGaps(facts);
  const carrying = rentals.filter(({ value }) => (value.priorYearUnallowedLoss ?? 0) > 0);
  return carrying.map(({ key }) => gaps.get(key)).find((gap) => gap !== undefined);
}
