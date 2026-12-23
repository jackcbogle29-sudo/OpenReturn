/*
 * A sale of real estate that is a capital asset: a main home, other real
 * estate held for personal use (a vacation home), or investment real estate
 * (land). One fact per sale. Business or rental real estate is a business
 * property sale (businessPropertySale.ts, Form 4797), not this fact.
 *
 * The sale names its Form 1099-S when one came (form1099SKey), as the other
 * sale facts do. "Report the sale or exchange of your main home on Form 8949
 * if: You can't exclude all of your gain from income, or You received a Form
 * 1099-S" (irs-1040sd-inst-2025::sec::sale-of-your-home::b01). The rows are
 * built in federal/schedule-d/realEstateSales.ts.
 */

import { INHERITED, isReplacedSale } from "./businessPropertySale.js";

type FactRow = { key: string; value: unknown; category: string };

/* main_home: the taxpayer's main home; personal: other real estate held for personal use; investment: held for investment. */
export type RealEstateUse = "main_home" | "personal" | "investment";

export const REAL_ESTATE_USES: readonly RealEstateUse[] = ["main_home", "personal", "investment"];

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
   * After 2008, the home was not the main home of the seller or the spouse for
   * a time (rented out, a second home) before the last time it was: a period
   * of nonqualified use (26 U.S.C. 121(b)(5)(C); usc-26-2025::sec::s121::b-5-C).
   */
  nonqualifiedUseAfter2008: boolean;
  /*
   * The main reason for the sale was a change in workplace location, a health
   * issue or an unforeseeable event, so a partial exclusion is claimed
   * (irs-pub-523-2025::sec::does-your-home-qualify-for-a-partial::b01). Needed
   * when a test above is not met and the sale has a gain.
   */
  claimsPartialExclusion?: boolean;
  /*
   * Rare cases, absent when they do not apply. Each makes the sale a named
   * gap (homeExclusion.ts), except electsToReportGain.
   */
  /* A part of the property outside the living area was used for business or rental (Pub. 523, Property Used Partly for Business or Rental). */
  businessOrRentalPartOutsideLivingArea?: boolean;
  /* The home came in a like-kind exchange in the 5 years before the sale (irs-1040sd-inst-2025::sec::sale-of-home-acquired-in-a::b01). */
  acquiredInLikeKindExchangeWithinFiveYears?: boolean;
  /* The seller is subject to the expatriate tax (usc-26-2025::sec::s121::e). */
  subjectToExpatriateTax?: boolean;
  /* An unmarried seller whose spouse died in the 2 years before the sale (irs-1040sd-inst-2025::sec::reduced-exclusion::b01). */
  survivingSpouseWithinTwoYears?: boolean;
  /* The seller financed the buyer's purchase: an installment sale (irs-pub-523-2025::sec::reporting-gain-or-loss-on-your-home::b04). */
  sellerFinanced?: boolean;
  /* The sale is of vacant land next to the home or of a remainder interest (irs-pub-523-2025::sec::how-much-is-taxable::b02). */
  vacantLandOrRemainderInterest?: boolean;
  /* The seller chooses to report the whole gain as taxable (usc-26-2025::sec::s121::f). */
  electsToReportGain?: boolean;
  /* The seller served in the Peace Corps in the 5 years before the sale: California shortens the 2 years (ca-rtc-2025::sec::s17152::a). */
  peaceCorpsServiceWithinFiveYears?: boolean;
}

export interface RealEstateSaleFactValue {
  /* Column (a): the address or a legal description of the property (Form 1099-S box 3). */
  description: string;
  /* "MM/DD/YYYY", or "INHERITED". */
  dateAcquired: string;
  /* "MM/DD/YYYY", in the tax year: the date of closing (Form 1099-S box 1). */
  dateSold: string;
  /* The Form 1099-S that reports the sale; absent: none came. */
  form1099SKey?: string;
  /* A joint return: the other spouse's Form 1099-S for the same property. */
  secondForm1099SKey?: string;
  /*
   * The sellers' own gross proceeds. Needed when no Form 1099-S came, when box 4
   * is checked, and when another fact names the same form; stated also when box
   * 2 holds the part of an owner who is not on this return. Absent: box 2
   * (federal/schedule-d/realEstateProceeds.ts).
   */
  grossProceeds?: number;
  /* The adjusted basis: cost plus improvements, less depreciation (Pub. 523 Worksheet 2). */
  basis: number;
  /* Selling expenses (commissions, transfer taxes) not taken off the proceeds or basis shown. Absent: none. */
  sellingExpenses?: number;
  use: RealEstateUse;
  /* Required for a main home. */
  mainHome?: MainHomeExclusion;
}

/* Why the engine cannot figure a sale (federal/schedule-d/saleDocuments.ts has each reason). */
export const REAL_ESTATE_SALE_GAPS = [
  "paid_over_time",
  "exchange",
  "foreclosure_or_short_sale",
  "home_rented_when_sold",
  "other_depreciation",
  "held_for_resale",
  "price_not_final",
  "gift_below_basis",
  "condemned",
] as const;

export type RealEstateSaleGap = (typeof REAL_ESTATE_SALE_GAPS)[number];

/* A sale the engine cannot figure: Schedule D files, and its totals are the gap. */
export interface UnsupportedRealEstateSale {
  description: string;
  /* "MM/DD/YYYY", in the tax year. */
  dateSold: string;
  form1099SKey?: string;
  secondForm1099SKey?: string;
  notSupported: RealEstateSaleGap;
}

export interface RealEstateSaleFact {
  key: string;
  value: RealEstateSaleFactValue | UnsupportedRealEstateSale;
}

const CATEGORY = "capital_gains";
const PREFIX = "real_estate_sale";

export function makeRealEstateSaleFactKey(saleSlug: string): string {
  return `${PREFIX}.${saleSlug}`;
}

export function isRealEstateSaleFactKey(key: string): boolean {
  const parts = key.split(".");
  return parts.length === 2 && parts[0] === PREFIX && parts[1] !== "";
}

/*
 * The key the engine asks for a Form 1099-S that no sale names:
 * payer.<slug>.1099s.<id> → real_estate_sale.<slug>-<id>.
 */
export function realEstateSaleKeyForForm(form1099SKey: string): string {
  const parts = form1099SKey.split(".");
  return makeRealEstateSaleFactKey(`${parts[1] ?? ""}-${parts[3] ?? ""}`);
}

const isAmount = (value: unknown): boolean =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;
const isOptionalAmount = (value: unknown): boolean => value === undefined || isAmount(value);
const isText = (value: unknown): boolean => typeof value === "string" && value.trim() !== "";

/* "MM/DD/YYYY" as YYYY-MM-DD; undefined for anything else, a day the calendar lacks (02/30) included. */
export function isoOfSaleDate(printed: unknown): string | undefined {
  if (typeof printed !== "string" || !/^\d{2}\/\d{2}\/\d{4}$/.test(printed)) return undefined;
  const [month, day, year] = printed.split("/");
  const iso = `${year}-${month}-${day}`;
  const calendarDay = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return calendarDay.toISOString().slice(0, 10) === iso ? iso : undefined;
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
  "sellerFinanced",
  "vacantLandOrRemainderInterest",
  "electsToReportGain",
  "peaceCorpsServiceWithinFiveYears",
];

/* The answers every main home sale needs; the answers a filing status or a gain needs are checked with the rows. */
function isExclusion(value: unknown): boolean {
  if (typeof value !== "object" || value === null) return false;
  const fields = value as Record<string, unknown>;
  return (
    typeof fields.ownershipTestMet === "boolean" &&
    typeof fields.useTestMet === "boolean" &&
    typeof fields.excludedGainOnAnotherHomeWithinTwoYears === "boolean" &&
    isAmount(fields.depreciationAfterMay1997) &&
    typeof fields.nonqualifiedUseAfter2008 === "boolean" &&
    OPTIONAL_FLAGS.every((flag) => isOptionalFlag(fields[flag]))
  );
}

/* A second form is one more form than the first. */
const namesFormsOnce = (fields: Record<string, unknown>): boolean =>
  fields.secondForm1099SKey === undefined ||
  (fields.form1099SKey !== undefined && fields.secondForm1099SKey !== fields.form1099SKey);

/* Every field the rows need, a main home's answers included. */
export function isRealEstateSale(value: unknown): value is RealEstateSaleFactValue {
  if (typeof value !== "object" || value === null) return false;
  const fields = value as Record<string, unknown>;
  const use = fields.use as RealEstateUse;
  return (
    isText(fields.description) &&
    (fields.dateAcquired === INHERITED || isoOfSaleDate(fields.dateAcquired) !== undefined) &&
    isoOfSaleDate(fields.dateSold) !== undefined &&
    namesFormsOnce(fields) &&
    (fields.form1099SKey !== undefined || isAmount(fields.grossProceeds)) &&
    isOptionalAmount(fields.grossProceeds) &&
    isAmount(fields.basis) &&
    isOptionalAmount(fields.sellingExpenses) &&
    REAL_ESTATE_USES.includes(use) &&
    (use !== "main_home" || isExclusion(fields.mainHome))
  );
}

export function isUnsupportedRealEstateSale(value: unknown): value is UnsupportedRealEstateSale {
  if (typeof value !== "object" || value === null) return false;
  const fields = value as Record<string, unknown>;
  return (
    isText(fields.description) &&
    isoOfSaleDate(fields.dateSold) !== undefined &&
    namesFormsOnce(fields) &&
    REAL_ESTATE_SALE_GAPS.includes(fields.notSupported as RealEstateSaleGap)
  );
}

/* Every real estate sale fact, well formed or not, in the order recorded; one taken back is not. */
export function getRealEstateSaleFacts(facts: ReadonlyArray<FactRow>): FactRow[] {
  return facts.filter(
    (row) =>
      row.category === CATEGORY && isRealEstateSaleFactKey(row.key) && !isReplacedSale(row.value),
  );
}
