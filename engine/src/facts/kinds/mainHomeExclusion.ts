/*
 * The seller's answers for the exclusion of gain on the sale of a main home
 * (26 U.S.C. 121; Pub. 523), a part of the sale's fact (realEstateSale.ts).
 */

import { isIsoDate } from "./depreciation.js";

const isAmount = (value: unknown): boolean =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
const isOptionalAmount = (value: unknown): boolean => value === undefined || isAmount(value);

/*
 * One person's periods for a partial exclusion, in whole months: owning the
 * home and living in it in the 5 years before the sale, and since they last
 * sold a home whose gain they excluded (irs-pub-523-2025::sec::basis-adjustments-details-and::b02).
 * On a joint return the longer monthsOwned counts for both spouses (homeExclusion.ts).
 */
export interface PartialExclusionPeriods {
  monthsOwned: number;
  monthsLived: number;
  /* Needed when that other sale was in the 2 years before this one. */
  monthsSinceLastExcludedSale?: number;
}

/* A time the home was not the main home: YYYY-MM-DD dates; the day `to` is not counted. */
export interface NonqualifiedUsePeriod {
  from: string;
  to: string;
}

/*
 * The seller's answers for the exclusion of gain on a main home (Pub. 523;
 * 26 U.S.C. 121). Each is a thing the seller knows; the engine figures the
 * exclusion from them (federal/schedule-d/homeExclusion.ts). "If you qualify
 * for an exclusion on your home sale, up to $250,000 ($500,000 if married and
 * filing jointly) of your gain will be tax free"
 * (irs-pub-523-2025::sec::how-much-is-taxable::b02).
 */
export interface MainHomeExclusion {
  /*
   * The ownership requirement: the home was owned for at least 24 months of
   * the 5 years ending on the date of sale; on a joint return "only one spouse
   * has to meet the ownership requirement"
   * (irs-pub-523-2025::sec::eligibility-step-2-ownership::b01). The answer
   * counts the time Pub. 523 Step 5 lets the seller count (a spouse's or a
   * former spouse's ownership, a suspended period of service).
   */
  ownershipTestMet: boolean;
  /*
   * The residence (use) requirement, for the taxpayer: the home was the main
   * home for at least 24 months (730 days) of those 5 years
   * (irs-pub-523-2025::sec::eligibility-step-3-residence::b01).
   */
  useTestMet: boolean;
  /*
   * The look-back requirement, for the taxpayer: gain on another home sold in
   * the 2 years before this sale was excluded
   * (irs-pub-523-2025::sec::eligibility-step-4-look-back::b01). True fails the test.
   */
  excludedGainOnAnotherHomeWithinTwoYears: boolean;
  /*
   * A joint return only, and needed there: the spouse meets the residence
   * requirement ("each spouse must meet the residence requirement
   * individually", eligibility-step-3-residence::b01).
   */
  spouseUseTestMet?: boolean;
  /* A joint return only, and needed there: the spouse's look-back answer, as excludedGainOnAnotherHomeWithinTwoYears. */
  spouseExcludedGainOnAnotherHomeWithinTwoYears?: boolean;
  /*
   * Depreciation allowed or allowable on the home after May 6, 1997 (a home
   * office, a rented room); 0 when none. "The exclusion of gain doesn't apply
   * to any gain from depreciation adjustments attributable to periods after
   * May 6, 1997" (irs-pub-523-2025::sec::reporting-gain-or-loss-on-your-home::b02).
   * The basis already takes it off.
   */
  depreciationAfterMay1997: number;
  /*
   * Depreciation allowed or allowable on the home before May 7, 1997, which the
   * basis also takes off. Its gain can be excluded; what is taxed goes on the
   * Unrecaptured Section 1250 Gain Worksheet line 12, "the depreciation allowed
   * or allowable" (irs-1040sd-inst-2025::sec::line-12::b03). Absent: none.
   */
  depreciationBeforeMay1997?: number;
  /*
   * After 2008, the home was not the main home of the seller or the spouse for
   * a time (rented out, a second home) before the last time it was: a period
   * of nonqualified use (26 U.S.C. 121(b)(5)(C); usc-26-2025::sec::s121::b-5-C).
   */
  nonqualifiedUseAfter2008: boolean;
  /*
   * Those times, needed when the answer is true and there is a gain to exclude:
   * after 2008 and before the last day the home was the main home; a time after
   * that day does not count (irs-pub-523-2025::sec::recapturing-depreciation::b05).
   */
  nonqualifiedUse?: NonqualifiedUsePeriod[];
  /*
   * YYYY-MM-DD: the day the seller or the spouse became an owner, when
   * dateAcquired is not that day (a gift holds the giver's date; INHERITED holds
   * none). The nonqualified part is over "the period such property was owned by
   * the taxpayer" (usc-26-2025::sec::s121::b-5-B), so a gift or an inherited home
   * with nonqualified use needs it.
   */
  ownedFrom?: string;
  /* The home was a gift: dateAcquired is the day the giver got it. */
  gift?: boolean;
  /*
   * The main reason for the sale was a change in workplace location, a health
   * issue or an unforeseeable event, so a partial exclusion is claimed
   * (irs-pub-523-2025::sec::does-your-home-qualify-for-a-partial::b01). Needed
   * when a test above is not met and the gain is more than the tests met exclude.
   */
  claimsPartialExclusion?: boolean;
  /* The periods of each person who claims it and does not meet a test above. */
  partialExclusion?: { taxpayer?: PartialExclusionPeriods; spouse?: PartialExclusionPeriods };
  /*
   * Rare cases, absent when they do not apply. Each makes the sale a named
   * gap (homeExclusion.ts), except electsToReportGain and
   * survivingSpouseWithinTwoYears.
   */
  /* A part of the property outside the living area was used for business or rental (Pub. 523, Property Used Partly for Business or Rental). */
  businessOrRentalPartOutsideLivingArea?: boolean;
  /* The home came in a like-kind exchange in the 5 years before the sale (irs-1040sd-inst-2025::sec::sale-of-home-acquired-in-a::b01). */
  acquiredInLikeKindExchangeWithinFiveYears?: boolean;
  /* The seller is subject to the expatriate tax (usc-26-2025::sec::s121::e). */
  subjectToExpatriateTax?: boolean;
  /* An unmarried seller whose spouse died in the 2 years before the sale (irs-1040sd-inst-2025::sec::reduced-exclusion::b01). */
  survivingSpouseWithinTwoYears?: boolean;
  /*
   * Just before the death, both spouses met the residence requirement, one of
   * them the ownership requirement, and neither had excluded gain on another
   * home in 2 years: the maximum is $500,000 (the same block). Needed with a
   * gain over $250,000.
   */
  lateSpouseMetTests?: boolean;
  /* The seller financed the buyer's purchase: an installment sale (irs-pub-523-2025::sec::reporting-gain-or-loss-on-your-home::b04). */
  sellerFinanced?: boolean;
  /* The sale is of vacant land next to the home or of a remainder interest (irs-pub-523-2025::sec::how-much-is-taxable::b02). */
  vacantLandOrRemainderInterest?: boolean;
  /* The seller chooses to report the whole gain as taxable (usc-26-2025::sec::s121::f). */
  electsToReportGain?: boolean;
  /* The seller served in the Peace Corps in the 5 years before the sale: California shortens the 2 years (ca-rtc-2025::sec::s17152::a). */
  peaceCorpsServiceWithinFiveYears?: boolean;
}

const isOptionalFlag = (value: unknown): boolean =>
  value === undefined || typeof value === "boolean";

const OPTIONAL_FLAGS: ReadonlyArray<keyof MainHomeExclusion> = [
  "spouseUseTestMet",
  "spouseExcludedGainOnAnotherHomeWithinTwoYears",
  "claimsPartialExclusion",
  "businessOrRentalPartOutsideLivingArea",
  "acquiredInLikeKindExchangeWithinFiveYears",
  "subjectToExpatriateTax",
  "survivingSpouseWithinTwoYears",
  "lateSpouseMetTests",
  "sellerFinanced",
  "vacantLandOrRemainderInterest",
  "electsToReportGain",
  "gift",
  "peaceCorpsServiceWithinFiveYears",
];

const isPeriods = (value: unknown): boolean => {
  if (value === undefined) return true;
  const fields = value as Record<string, unknown> | null;
  return (
    isAmount(fields?.monthsOwned) &&
    isAmount(fields?.monthsLived) &&
    isOptionalAmount(fields?.monthsSinceLastExcludedSale)
  );
};

const isPartialExclusion = (value: unknown): boolean => {
  if (value === undefined) return true;
  const people = value as Record<string, unknown> | null;
  return people !== null && isPeriods(people.taxpayer) && isPeriods(people.spouse);
};

/* The times of nonqualified use go with a yes to nonqualifiedUseAfter2008. */
const isNonqualifiedUse = (value: unknown, answer: unknown): boolean =>
  value === undefined ||
  (answer === true &&
    Array.isArray(value) &&
    value.every(
      (period: Partial<NonqualifiedUsePeriod> | null) =>
        isIsoDate(period?.from) && isIsoDate(period?.to) && period.from < period.to,
    ));

/* The answers every main home sale needs; the answers a filing status or a gain needs are checked with the rows. */
export function isMainHomeExclusion(value: unknown): value is MainHomeExclusion {
  if (typeof value !== "object" || value === null) return false;
  const fields = value as Record<string, unknown>;
  return (
    typeof fields.ownershipTestMet === "boolean" &&
    typeof fields.useTestMet === "boolean" &&
    typeof fields.excludedGainOnAnotherHomeWithinTwoYears === "boolean" &&
    isAmount(fields.depreciationAfterMay1997) &&
    isOptionalAmount(fields.depreciationBeforeMay1997) &&
    (fields.ownedFrom === undefined || isIsoDate(fields.ownedFrom)) &&
    typeof fields.nonqualifiedUseAfter2008 === "boolean" &&
    isNonqualifiedUse(fields.nonqualifiedUse, fields.nonqualifiedUseAfter2008) &&
    isPartialExclusion(fields.partialExclusion) &&
    OPTIONAL_FLAGS.every((flag) => isOptionalFlag(fields[flag]))
  );
}
