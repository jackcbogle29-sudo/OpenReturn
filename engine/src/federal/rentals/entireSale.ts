/*
 * A rental that was sold: its sale and its property fact each need the other.
 * "If you completely dispose of your entire interest in a passive activity",
 * the year's income and all its losses, the unallowed ones of earlier years
 * too, are combined with the gain
 * (irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b01).
 * So a building's sale asks whether all of the rental was sold, and a rental
 * sold whole asks for the sale: without it the losses are released and no gain
 * is taxed.
 */

import {
  getRealEstateSaleFacts,
  isUnsupportedRealEstateSale,
  makeBusinessPropertySaleFactKey,
  makeRentalFactKey,
  readBusinessPropertySaleFacts,
  readInstallmentSaleFacts,
  readLikeKindExchangeFacts,
  rentalsOnReturn,
  type RentalFactValue,
} from "../../facts/index.js";
import { TAX_YEAR, yearOf } from "../8824/lines.js";

type FactRow = { key: string; value: unknown; category: string };
type Rental = { key: string; value: RentalFactValue };

const REAL_PROPERTY = new Set(["section_1250", "land"]);

/*
 * All of the rental was sold to someone unrelated, so no loss of it is limited,
 * a building sold below its basis beside land sold above it too: an overall loss
 * is "not from a passive activity" (usc-26-2025::sec::s469::g-1), "allowed in
 * full" (irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b01),
 * and with an overall gain its own gains take its losses.
 */
export const isSoldWhole = (rental: Pick<RentalFactValue, "disposedOfEntirely">): boolean =>
  rental.disposedOfEntirely === true;

/* The propertyId of each rental that was sold whole. */
export const rentalsSoldWhole = (facts: ReadonlyArray<FactRow>): Set<string> =>
  new Set(
    rentalsOnReturn(facts, true)
      .properties.filter(({ value }) => isSoldWhole(value))
      .map(({ key }) => key.slice(makeRentalFactKey("").length)),
  );

/* The rentals whose building or land was sold and that do not say whether all of the rental was (disposedOfEntirely). */
export function rentalsWithOpenDisposal(
  facts: ReadonlyArray<FactRow>,
  rentals: readonly Rental[],
): string[] {
  const sold = new Set(
    readBusinessPropertySaleFacts(facts)
      .sales.filter(({ value }) => REAL_PROPERTY.has(value.kind) && value.rentalId !== undefined)
      .map(({ value }) => makeRentalFactKey(value.rentalId ?? "")),
  );
  return rentals
    .filter(({ key, value }) => sold.has(key) && value.disposedOfEntirely === undefined)
    .map(({ key }) => key);
}

/*
 * The sale each rental sold whole still needs: business_property_sale.<propertyId>.
 * A sale, an exchange or a sale the engine cannot figure names its rental. An
 * installment sale does not, so with one of business property this year nothing
 * is asked.
 * A royalty interest is not real estate this asks about.
 */
export function salesOfRentalsToAsk(
  facts: ReadonlyArray<FactRow>,
  rentals: readonly Rental[],
): string[] {
  const soldWhole = rentals.filter(
    ({ value }) => value.disposedOfEntirely === true && value.propertyType !== "royalties",
  );
  if (soldWhole.length === 0) return [];
  const installmentSale = readInstallmentSaleFacts(facts).sales.some(
    ({ value }) => value.use === "business" && yearOf(value.dateSold) === TAX_YEAR,
  );
  if (installmentSale) return [];
  const named = new Set([
    ...readBusinessPropertySaleFacts(facts).sales.map(({ value }) => value.rentalId),
    ...readLikeKindExchangeFacts(facts).facts.map(({ value }) => value.givenUp.rentalId),
    ...getRealEstateSaleFacts(facts).map(({ value }) =>
      isUnsupportedRealEstateSale(value) ? value.rentalId : undefined,
    ),
  ]);
  return soldWhole
    .map(({ key }) => key.slice(makeRentalFactKey("").length))
    .filter((propertyId) => !named.has(propertyId))
    .map(makeBusinessPropertySaleFactKey);
}
