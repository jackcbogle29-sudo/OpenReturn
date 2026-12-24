/*
 * A rental sold or kept in the year an owner died, with losses not allowed in earlier
 * years. The late owner's part of them is not the seller's to use: "The
 * decedent's losses are allowed only to the extent they exceed the amount by
 * which the transferee's basis in the passive activity has been increased"
 * (irs-pub-925-2025::sec::licensing-of-intangible-property::b06), and the rest
 * "shall not be allowed as a deduction for any taxable year"
 * (usc-26-2025::sec::s469::g-2; California changes only section 469(g)(1)(A),
 * ca-rtc-2025::sec::s17561::c). The engine does not figure that rise, so the
 * losses are a gap: the federal ones on Form 4797, or on Form 8582 for a rental
 * that was kept, California's on FTB 3801.
 * After a death in an earlier year, last year's forms hold the seller's own
 * losses.
 */

import {
  DATE_OF_DEATH_KEYS,
  INHERITED,
  makeRentalFactKey,
  readBusinessPropertySaleFacts,
  readDateOfDeath,
  type BusinessPropertySaleFactValue,
  type RentalFactValue,
} from "../../facts/index.js";
import { TAX_YEAR, yearOf } from "../8824/lines.js";

type FactRow = { key: string; value: unknown; category: string };
type Rental = { key: string; value: RentalFactValue };

/* The death that takes losses away, in words; undefined with none. An inherited rental says when its owner died. */
function deathOf({ dateAcquired, ownerDiedOn }: BusinessPropertySaleFactValue): string | undefined {
  if (ownerDiedOn === undefined) {
    return dateAcquired === INHERITED ? "was inherited on a day that is not stated" : undefined;
  }
  return yearOf(ownerDiedOn) === TAX_YEAR ? "was sold in the year an owner of it died" : undefined;
}

/* The fact key of each rental sold after such a death, with the reason that its losses of earlier years are a gap. */
function soldAfterDeath(facts: ReadonlyArray<FactRow>): Map<string, string> {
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
  rentals: ReadonlyArray<Rental>,
): string | undefined {
  const gaps = soldAfterDeath(facts);
  const carrying = rentals.filter(({ value }) => (value.priorYearUnallowedLoss ?? 0) > 0);
  return carrying.map(({ key }) => gaps.get(key)).find((gap) => gap !== undefined);
}

/*
 * Whether the return shows that a spouse died this year: the date of death on Form
 * 1040, or on the sale of a property that the couple owned. An inherited property's
 * date is another person's.
 */
function spouseDiedThisYear(facts: ReadonlyArray<FactRow>): boolean {
  const keys: ReadonlyArray<string> = Object.values(DATE_OF_DEATH_KEYS);
  const onReturn = facts
    .filter(({ key }) => keys.includes(key))
    .map(({ value }) => readDateOfDeath(value)?.year);
  const onSales = readBusinessPropertySaleFacts(facts)
    .sales.filter(({ value }) => value.dateAcquired !== INHERITED)
    .map(({ value }) => value.ownerDiedOn && yearOf(value.ownerDiedOn));
  return [...onReturn, ...onSales].includes(TAX_YEAR);
}

/* What the deaths of this year do to the losses that the rentals carry from earlier years, whatever the amount. */
export interface LateOwners {
  /* By fact key: why the losses cannot be figured. */
  gaps: ReadonlyMap<string, string>;
  /* The rentals that wait for ownerDiedThisYear. */
  asks: ReadonlySet<string>;
}

export function lateOwnersOf(
  facts: ReadonlyArray<FactRow>,
  rentals: ReadonlyArray<Rental>,
): LateOwners {
  const sold = soldAfterDeath(facts);
  const kept = rentals.filter(
    ({ key, value }) => !sold.has(key) && value.disposedOfEntirely !== true,
  );
  const gaps = kept
    .filter(({ value }) => value.ownerDiedThisYear === true)
    .map(({ key }): [string, string] => [key, keptReason(key)]);
  const open = spouseDiedThisYear(facts)
    ? kept.filter(({ value }) => value.ownerDiedThisYear === undefined)
    : [];
  return { gaps: new Map([...sold, ...gaps]), asks: new Set(open.map(({ key }) => key)) };
}

const keptReason = (key: string) =>
  `An owner of the rental ${key.slice(makeRentalFactKey("").length)} died this year, and it has losses that were not allowed in earlier years. The late owner's part of them counts only above the rise in the property's basis at the death, and the rest ends (section 469(g)(2)), which the engine does not figure.`;

/* The same for the federal losses that Form 8582 takes: the first gap, and the rentals that wait. */
export function lateOwnersOnForm8582(
  facts: ReadonlyArray<FactRow>,
  rentals: ReadonlyArray<Rental>,
): { gap?: string; asks: ReadonlySet<string> } {
  const carrying = rentals.filter(({ value }) => (value.priorYearUnallowedLoss ?? 0) > 0);
  const { gaps, asks } = lateOwnersOf(facts, carrying);
  const kept = carrying.filter(({ value }) => value.disposedOfEntirely !== true);
  return { gap: kept.map(({ key }) => gaps.get(key)).find(Boolean), asks };
}
