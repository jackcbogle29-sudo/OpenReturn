import {
  NO_BUSINESS,
  getForm1099SFacts,
  isBusinessFactKey,
  isRentalFactKey,
  makeBusinessFactKey,
  makeRentalFactKey,
  type Form1099SFactValue,
  type RealEstateSaleGap,
  type RentalFactValue,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { refuse } from "./realEstateSaleIdentity";
import type { RealEstateSaleInput } from "./realEstateSaleSchema";

/*
 * What a sale's answers must agree with: its Forms 1099-S, the property on the
 * return and each other. Each refusal says what to ask or what to pass.
 */

const CENTS = 100;
export const toCents = (amount: number) => Math.round(amount * CENTS) / CENTS;

/* The Forms 1099-S the sale names, each recorded and with the sale's date. */
export function formsOf(
  { form1099SKey, secondForm1099SKey, dateSold }: RealEstateSaleInput,
  facts: readonly TaxFactRow[],
): Form1099SFactValue[] {
  if (secondForm1099SKey !== undefined && secondForm1099SKey === form1099SKey) {
    refuse(
      "form1099SKey and secondForm1099SKey are the same form: secondForm1099SKey is the other spouse's form, left out when one form came.",
    );
  }
  if (secondForm1099SKey !== undefined && form1099SKey === undefined) {
    refuse("secondForm1099SKey goes with form1099SKey: pass the only form as form1099SKey.");
  }
  const recorded = getForm1099SFacts(facts);
  const forms = [form1099SKey, secondForm1099SKey]
    .filter((key) => key !== undefined)
    .map(
      (key) =>
        recorded.get(key) ?? refuse(`No Form 1099-S is recorded as ${key}: ingest it first.`),
    );
  /* Two copies of one form (the first reading and a corrected copy) would count the price twice. */
  if (forms.length > 1 && !forms.some(({ owner }) => owner === "spouse")) {
    refuse(
      `Neither form was read as the spouse's. ${secondForm1099SKey} is the other spouse's form: ingest it again with transferor "spouse" and corrects: "${secondForm1099SKey}". It is a corrected copy or a second reading: ingest it again with corrects: "${form1099SKey}".`,
    );
  }
  if (forms.length > 1 && forms.every(({ owner }) => owner === "spouse")) {
    refuse(
      "Both forms name the same spouse. Check which form belongs to each seller before combining them.",
    );
  }
  for (const { box1 } of forms) {
    if (box1 !== undefined && box1 !== dateSold) {
      refuse(
        `The form's date of closing is ${box1}, not ${dateSold}: pass the form's date as dateSold. If the form was read wrong, ingest it again with its factKey in corrects; if it is printed wrong, the user asks the filer for a corrected form.`,
      );
    }
  }
  return forms;
}

/*
 * The price of this return's part: the forms' gross proceeds, or the stated
 * price when no form came or when the form's total is not this return's price.
 * A price told from memory never replaces the form's: the difference would
 * leave the return as another owner's part.
 */
export function priceOf(input: RealEstateSaleInput, forms: Form1099SFactValue[]): number {
  const { sellersPrice, formAlsoCovers } = input;
  if (forms.length === 0) {
    return (
      sellersPrice ??
      refuse("The sale needs a Form 1099-S (form1099SKey) or, when none came, sellersPrice.")
    );
  }
  const shown = toCents(forms.reduce((sum, form) => sum + form.box2, 0));
  const isPaidInProperty = forms.some((form) => form.box4 === true);
  if (sellersPrice === undefined) {
    if (isPaidInProperty) {
      refuse(
        "The form's property or services box is checked, so its gross proceeds are not the whole price: ask for the full price, with the value of what they received, and pass it as sellersPrice.",
      );
    }
    if (formAlsoCovers !== undefined) {
      refuse("With formAlsoCovers, pass this return's part of the price as sellersPrice.");
    }
    if (forms.length > 1 && forms.every((form) => form.box2 === forms[0]?.box2)) {
      refuse(
        `Both forms show ${forms[0]?.box2}: ask whether that is the whole price or each spouse's half, and pass the whole price as sellersPrice.`,
      );
    }
    return shown;
  }
  if (sellersPrice > shown && !isPaidInProperty) {
    refuse(
      `sellersPrice ${sellersPrice} is more than the gross proceeds on the form, ${shown}: leave sellersPrice out to use the form's.`,
    );
  }
  const bothShowTheWhole = forms.length > 1 && forms.every((form) => form.box2 === sellersPrice);
  if (sellersPrice < shown && !bothShowTheWhole && formAlsoCovers === undefined) {
    refuse(
      `sellersPrice ${sellersPrice} is less than the gross proceeds on the form, ${shown}: leave sellersPrice out to use the form's, or, when the form also holds the part of an owner who is not on this return or the price of another property, pass formAlsoCovers.`,
    );
  }
  return sellersPrice;
}

const keysOf = (facts: readonly TaxFactRow[], isKey: (key: string) => boolean) =>
  facts.map(({ key }) => key).filter(isKey);

/* This year's depreciation of the rental is another amount for California, so the total over the years is too. */
function californiaDepreciates({
  expenses,
  californiaDepreciation,
  depreciation,
}: Partial<RentalFactValue>): boolean {
  const thisYear = [
    [expenses?.depreciationOrDepletion, californiaDepreciation],
    [depreciation?.priorYearMacrs, depreciation?.californiaPriorYearDepreciation],
  ];
  return thisYear.some(
    ([federal, california]) => california !== undefined && california !== federal,
  );
}

/* The rental or the business the sale names is on the return. */
export function checkProperty(input: RealEstateSaleInput, facts: readonly TaxFactRow[]): void {
  const { rentalId, businessId, buyer, notSupported, rentalOrBusiness } = input;
  const refuseUnknown = (name: string, id: string, keys: string[]) =>
    refuse(
      `Nothing is recorded with the ${name} ${id} (recorded: ${keys.map((key) => key.split(".").at(-1)).join(", ") || "none"}): pass the id that record-rental or record-business returned, or record the property first.`,
    );
  const rental = facts.find(({ key }) => key === makeRentalFactKey(rentalId ?? ""));
  if (rentalId !== undefined && rental === undefined) {
    refuseUnknown("rentalId", rentalId, keysOf(facts, isRentalFactKey));
  }
  const businesses = keysOf(facts, isBusinessFactKey);
  if (
    businessId !== undefined &&
    businessId !== NO_BUSINESS &&
    !businesses.includes(makeBusinessFactKey(businessId))
  ) {
    refuseUnknown("businessId", businessId, businesses);
  }
  if (rental === undefined || notSupported !== undefined) return;
  const { disposedOfEntirely, priorYearUnallowedLoss } = rental.value as Partial<RentalFactValue>;
  if (priorYearUnallowedLoss === undefined) {
    return refuse(
      `The rental ${rentalId} does not say what losses were not allowed last year (last year's Form 8582), and the sale can free them: ask, and record the rental again with priorYearUnallowedLoss, 0 if none.`,
    );
  }
  if (
    rentalOrBusiness !== undefined &&
    rentalOrBusiness.californiaDepreciation === undefined &&
    californiaDepreciates(rental.value as Partial<RentalFactValue>)
  ) {
    refuse(
      `The rental ${rentalId} has another amount of depreciation for California this year than for the federal return, so the totals differ too: ask for California's total depreciation over all the years (the California depreciation schedule, or form FTB 3885A), and pass it as rentalOrBusiness.californiaDepreciation.`,
    );
  }
  if (buyer !== undefined && buyer !== "unrelated" && disposedOfEntirely === true) {
    refuse(
      `The rental ${rentalId} says that it was sold to someone unrelated: record it again with disposedOfEntirely false first, because its losses not allowed stay with the user.`,
    );
  }
}

/* A sale the return cannot figure from these answers: the caller records it as one. */
export const notFigured = (gap: RealEstateSaleGap, why: string): never =>
  refuse(
    `${why} Record the sale with notSupported "${gap}" instead, and tell the user that a CPA must finish it.`,
  );

/*
 * A transfer that is no sale, two losses that are not what the price less the
 * basis says, and a gain that is not a capital gain:
 * - "there is no recognized gain or loss on the transfer of property between
 *   spouses, or between former spouses, if the transfer is because of a divorce"
 *   (irs-pub-504-2025::sec::property-settlements::b01);
 * - a home later rented or held for investment: "Figure the basis for a loss
 *   starting with the smaller of your adjusted basis or the FMV of the property
 *   at the time of the change" (irs-pub-551-2025::sec::property-changed-to-business-or::b02);
 * - "A loss on the sale or exchange of property between related persons is not
 *   deductible" (irs-pub-544-2025::sec::nondeductible-loss::b01); a loss on a
 *   home or a second home is not deductible whoever buys it;
 * - a gain on property that is depreciable to the buyer's company or trust is
 *   ordinary income (irs-pub-544-2025::sec::gain-is-ordinary-income::b01).
 */
export function checkGainOrLoss(
  input: Pick<
    RealEstateSaleInput,
    "use" | "buyer" | "personalUseBefore" | "rentalLossesNotAllowed"
  >,
  gain: number,
): void {
  if (input.rentalLossesNotAllowed === true) {
    notFigured(
      "rental_losses_not_used",
      "The sale frees the losses that were never allowed, and the return does not figure them for this kind of sale.",
    );
  }
  if (input.buyer === "spouse") {
    refuse(
      'A transfer to a spouse, or to a former spouse because of a divorce, has no gain or loss: record no sale when no Form 1099-S came. When one came, record the sale with notSupported "sold_to_related_party" and tell the user that a CPA must finish it.',
    );
  }
  if (input.buyer === "own_company_or_trust") {
    notFigured(
      "sold_to_related_party",
      "A sale to a company or a trust of their own has its own rules: a loss is not deductible and a gain can be ordinary income.",
    );
  }
  const isPersonal = input.use === "main_home" || input.use === "personal";
  if (gain >= 0 || isPersonal) return;
  if (input.buyer === "relative") {
    notFigured("sold_to_related_party", "A loss on a sale to a relative is not deductible.");
  }
  if (input.personalUseBefore === true) {
    notFigured(
      "former_home_sold_at_loss",
      "The loss on a former home depends on its value on the day they stopped using it themselves.",
    );
  }
}
