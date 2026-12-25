/*
 * Why each real estate sale that waits does, in one plain sentence, for the
 * person who answers: Cade returns it when it records a sale. The forms list
 * the same keys as missing inputs (saleDocuments.ts, 4797/resolveInfo.ts).
 */

import {
  businessesOnReturn,
  makeBusinessFactKey,
  makeRentalFactKey,
  NO_BUSINESS,
  readBusinessPropertySaleFacts,
  rentalsOnReturn,
} from "../../facts/index.js";
import { formatDollars } from "../../money.js";
import { salesToCorrect } from "../4797/saleAmount.js";
import { TAX_YEAR } from "../8824/lines.js";
import { REAL_ESTATE_TAX } from "../schedule-a/resolveInfo.js";
import { namesForm } from "./realEstateProceeds.js";
import {
  realEstateSales,
  unnamedForms1099S,
  type RealEstateSales,
  type RealEstateSaleWait,
} from "./realEstateSales.js";

type FactRow = { key: string; value: unknown; category: string };

/* A form with no sale: none was recorded, or the fact that names it is not one a form reads. */
function unnamedReason(facts: ReadonlyArray<FactRow>, formKey: string): string {
  const stray = facts.find((row) => namesForm(row, formKey));
  if (stray === undefined) return `No sale on the return names the Form 1099-S ${formKey}.`;
  return `The fact ${stray.key} names the Form 1099-S ${formKey}, but no form reads a sale with that key in the category ${stray.category}.`;
}

/*
 * The business and rental property sales that Form 4797 asks for again: one that
 * lacks an answer, has one that cannot be right, or names a property that is not
 * on the return.
 */
function businessPropertyWaits(
  facts: ReadonlyArray<FactRow>,
  joint: boolean,
): RealEstateSaleWait[] {
  const { sales, malformedKeys } = readBusinessPropertySaleFacts(facts);
  const onReturn = new Set([
    ...businessesOnReturn(facts, joint).businesses.map(({ key }) => key),
    ...rentalsOnReturn(facts, joint).properties.map(({ key }) => key),
  ]);
  const unknown = sales.flatMap(({ key, value: { rentalId, businessId } }) => {
    if (rentalId !== undefined && !onReturn.has(makeRentalFactKey(rentalId))) {
      return [
        { key, reason: `The sale names the rental ${rentalId}, which is not on the return.` },
      ];
    }
    const isUnknown =
      businessId !== undefined &&
      businessId !== NO_BUSINESS &&
      !onReturn.has(makeBusinessFactKey(businessId));
    return isUnknown
      ? [{ key, reason: `The sale names the business ${businessId}, which is not on the return.` }]
      : [];
  });
  return [
    ...malformedKeys.map((key) => ({
      key,
      reason: "An answer of the sale is missing or is wrong.",
    })),
    ...[...salesToCorrect(facts)].map(([key, reason]) => ({ key, reason })),
    ...unknown,
  ];
}

/* Schedule A line 5b: the buyers' part of the tax is more than all the tax stated (schedule-a/resolveInfo.ts). */
function buyersTaxWaits(
  facts: ReadonlyArray<FactRow>,
  { amount, saleKeys }: RealEstateSales["buyersTax"],
): RealEstateSaleWait[] {
  const paid = facts.find(({ key }) => key === REAL_ESTATE_TAX)?.value;
  if (typeof paid !== "number" || amount <= paid) return [];
  const reason = `The buyer's part of real estate tax, $${formatDollars(amount)}, is more than the real estate tax stated as paid in ${TAX_YEAR}, $${formatDollars(paid)}: state the tax before the buyer's part, or 0 as the sale's part of box 6 when the seller paid that tax before ${TAX_YEAR}.`;
  return saleKeys.map((key) => ({ key, reason }));
}

/*
 * `facts`: the current facts, one row for each key. `joint`: the return is
 * married filing jointly, which decides what the spouse must answer.
 * `itemizes`: the return can itemize, so it can deduct real estate tax.
 */
export function realEstateSaleWaits(
  facts: ReadonlyArray<FactRow>,
  joint: boolean,
  itemizes = true,
): RealEstateSaleWait[] {
  const sales = realEstateSales(facts, joint);
  return [
    ...sales.waits,
    ...(itemizes ? buyersTaxWaits(facts, sales.buyersTax) : []),
    ...businessPropertyWaits(facts, joint),
    ...unnamedForms1099S(facts).map(([formKey, key]) => ({
      key,
      reason: unnamedReason(facts, formKey),
    })),
  ];
}
