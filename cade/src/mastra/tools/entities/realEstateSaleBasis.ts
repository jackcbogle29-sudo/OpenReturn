import { notFigured, toCents } from "./realEstateSaleChecks";
import { refuse } from "./realEstateSaleIdentity";
import type { Cost, DatedCost, RealEstateSaleInput } from "./realEstateSaleSchema";

/*
 * What the property cost its seller, and the new basis when they owned it with a
 * spouse who has died: the spouse's half takes its value on the date of death,
 * and in community property the survivor's half does too
 * (irs-pub-523-2025::sec::home-inherited::b01 to b03; the same for any property,
 * irs-pub-551-2025::sec::qualified-joint-interest::b01 and community-property::b01;
 * usc-26-2025::sec::s1014::b-6).
 */

export const total = (costs: Cost[]) => toCents(costs.reduce((sum, { amount }) => sum + amount, 0));

type LateSpouse = NonNullable<RealEstateSaleInput["lateSpouse"]>;

/* The answers a basis needs; the caller has checked that they are there. */
export interface BasisAnswers extends Required<
  Pick<
    RealEstateSaleInput,
    | "startingBasis"
    | "buyingCosts"
    | "improvements"
    | "basisReductions"
    | "sellingExpenses"
    | "depreciation"
  >
> {
  lateSpouse?: LateSpouse;
  mainHome?: RealEstateSaleInput["mainHome"];
  rentalOrBusiness?: RealEstateSaleInput["rentalOrBusiness"];
}

export interface SaleBasis {
  /* Before depreciation; the land's part of it is landCost. */
  cost: number;
  landCost: number;
  /* The depreciation that the basis takes off, and what of it a home took before May 7, 1997. */
  depreciation: number;
  depreciationBeforeMay1997: number;
  californiaDepreciation: number | undefined;
  adjustedBasis: number;
  /* Each amount, for the source note. */
  note: string;
}

/* The same day some years later, YYYY-MM-DD: in order as text, February 29 included. */
const yearsAfter = (iso: string, years: number) =>
  `${Number(iso.slice(0, 4)) + years}${iso.slice(4)}`;

/* "not later than 2 years after the date of death" (usc-26-2025::sec::s121::b-4). */
const isWithinTwoYears = (diedOn: string, dateSold: string) => dateSold <= yearsAfter(diedOn, 2);

const DEPRECIATION_NOT_EXCLUDED_FROM = "1997-05-07";

/* The answers about the late spouse that the sale still needs, by name. */
export function missingAboutLateSpouse(input: RealEstateSaleInput): string[] {
  const { ownedWithLateSpouse, lateSpouse, mainHome } = input;
  if (ownedWithLateSpouse !== true) return [];
  if (lateSpouse === undefined) return ["lateSpouse"];
  const isUndated = (costs: DatedCost[] = []) =>
    costs.some(({ afterDeath }) => afterDeath === undefined);
  const needs: Array<[string, boolean]> = [
    ["afterDeath of each of the improvements", isUndated(input.improvements)],
    ["afterDeath of each of the basisReductions", isUndated(input.basisReductions)],
    [
      "lateSpouse.depreciationAfterDeath",
      (input.depreciation ?? 0) > 0 && lateSpouse.depreciationAfterDeath === undefined,
    ],
    [
      "lateSpouse.landValueAtDeath",
      input.rentalOrBusiness !== undefined && lateSpouse.landValueAtDeath === undefined,
    ],
    [
      "lateSpouse.californiaDepreciationAfterDeath",
      input.rentalOrBusiness?.californiaDepreciation !== undefined &&
        lateSpouse.californiaDepreciationAfterDeath === undefined,
    ],
    [
      "mainHome.survivingSpouseWithinTwoYears",
      mainHome !== undefined &&
        mainHome.survivingSpouseWithinTwoYears === undefined &&
        isWithinTwoYears(lateSpouse.diedOn, input.dateSold),
    ],
  ];
  return needs.filter(([, isMissing]) => isMissing).map(([name]) => name);
}

/* The late spouse's answers fit the sale's, or the sale is one the tool does not figure. */
export function checkLateSpouse(input: RealEstateSaleInput): void {
  const { ownedWithLateSpouse, lateSpouse, howAcquired, dateAcquired, dateSold, mainHome } = input;
  if (lateSpouse === undefined) return;
  if (ownedWithLateSpouse !== true) refuse("lateSpouse goes with ownedWithLateSpouse true.");
  const { diedOn } = lateSpouse;
  if (diedOn > dateSold) {
    refuse(
      `The spouse died on ${diedOn}, after the sale, so the basis does not change: pass ownedWithLateSpouse false.`,
    );
  }
  if ((lateSpouse.landValueAtDeath ?? 0) > lateSpouse.valueAtDeath) {
    refuse("landValueAtDeath is the land's part of valueAtDeath, so it cannot be more: ask again.");
  }
  if (mainHome?.survivingSpouseWithinTwoYears === true && !isWithinTwoYears(diedOn, dateSold)) {
    refuse(
      `The spouse died on ${diedOn}, more than 2 years before the sale: pass survivingSpouseWithinTwoYears false.`,
    );
  }
  if (howAcquired === "inherited") {
    refuse(
      'With ownedWithLateSpouse, howAcquired is how the couple got the property, bought or gift. When it was all the late spouse\'s own, pass howAcquired inherited and ownedWithLateSpouse false. When one of the couple had inherited it, record the sale with notSupported "late_spouse_basis".',
    );
  }
  if (dateAcquired !== undefined && dateAcquired > diedOn) {
    refuse(
      `dateAcquired ${dateAcquired} is after the death, ${diedOn}: with ownedWithLateSpouse it is the day the couple got the property.`,
    );
  }
  if (dateAcquired !== undefined && dateSold <= yearsAfter(dateAcquired, 1)) {
    notFigured(
      "late_spouse_basis",
      "The two halves of a property sold within a year of its purchase have different holding periods.",
    );
  }
  if ((mainHome?.depreciationBeforeMay1997 ?? 0) > 0 && diedOn < DEPRECIATION_NOT_EXCLUDED_FROM) {
    notFigured(
      "late_spouse_basis",
      "The depreciation from before May 7, 1997 can be from before or after the death.",
    );
  }
}

const isAfterDeath = ({ afterDeath }: DatedCost) => afterDeath === true;

/*
 * The part of an amount from before the death that the survivor keeps: half of
 * it, none in community property, all of it with no late spouse. The depreciation
 * goes the same way: "Subtract from this sum any deductions for wear and tear
 * ... allowed on that property to the surviving spouse", half of it in the
 * example (irs-pub-559-2025::sec::gifts-insurance-and-inheritances::b13, b14).
 */
function keptShare(lateSpouse: LateSpouse | undefined): number {
  if (lateSpouse === undefined) return 1;
  return lateSpouse.communityProperty ? 0 : 1 / 2;
}

function noteOf(answers: BasisAnswers): string {
  const { lateSpouse } = answers;
  const lists: Array<[string, DatedCost[]]> = [
    ["buying costs", answers.buyingCosts],
    ["improvements", answers.improvements],
    ["taken off the basis", answers.basisReductions],
    ["selling expenses", answers.sellingExpenses],
  ];
  const described = lists
    .filter(([, costs]) => costs.length > 0)
    .map(([name, costs]) => {
      const items = costs.map(
        (cost) => `${cost.what} ${cost.amount}${isAfterDeath(cost) ? " after the death" : ""}`,
      );
      return `${name}: ${items.join(", ")}`;
    });
  const before1997 = answers.mainHome?.depreciationBeforeMay1997 ?? 0;
  const death =
    lateSpouse === undefined
      ? []
      : [
          `owned with a spouse who died ${lateSpouse.diedOn}, ${lateSpouse.communityProperty ? "community property" : "half each"}`,
          `value at the death ${lateSpouse.valueAtDeath}`,
          `depreciation after the death ${lateSpouse.depreciationAfterDeath ?? 0}`,
        ];
  return [
    `starting basis ${answers.startingBasis}`,
    ...described,
    `depreciation ${toCents(answers.depreciation + before1997)}`,
    ...death,
  ].join("; ");
}

export function basisOf(answers: BasisAnswers): SaleBasis {
  const { lateSpouse, improvements, basisReductions, rentalOrBusiness } = answers;
  const kept = keptShare(lateSpouse);
  const renewed = (valueAtDeath = 0) => valueAtDeath * (1 - kept);
  const split = (all: number, afterDeath = 0) => {
    if (afterDeath > all) refuse("The depreciation after the death is more than all of it.");
    return toCents((all - afterDeath) * kept + afterDeath);
  };
  const net = (isAfter: boolean) =>
    total(improvements.filter((cost) => isAfterDeath(cost) === isAfter)) -
    total(basisReductions.filter((cost) => isAfterDeath(cost) === isAfter));
  const costBefore = answers.startingBasis + total(answers.buyingCosts) + net(false);
  const cost = toCents(costBefore * kept + renewed(lateSpouse?.valueAtDeath) + net(true));
  const depreciation = split(answers.depreciation, lateSpouse?.depreciationAfterDeath);
  const depreciationBeforeMay1997 = split(answers.mainHome?.depreciationBeforeMay1997 ?? 0);
  const california = rentalOrBusiness?.californiaDepreciation;
  const adjustedBasis = toCents(cost - depreciation - depreciationBeforeMay1997);
  if (adjustedBasis < 0) {
    refuse("The depreciation and the amounts taken off the basis are more than the property cost.");
  }
  return {
    cost,
    landCost: toCents(
      (rentalOrBusiness?.landCost ?? 0) * kept + renewed(lateSpouse?.landValueAtDeath),
    ),
    depreciation,
    depreciationBeforeMay1997,
    californiaDepreciation:
      california === undefined
        ? undefined
        : split(california, lateSpouse?.californiaDepreciationAfterDeath),
    adjustedBasis,
    note: noteOf(answers),
  };
}
