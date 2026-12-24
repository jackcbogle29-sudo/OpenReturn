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
import { isMainHomeExclusion, type MainHomeExclusion } from "./mainHomeExclusion.js";

type FactRow = { key: string; value: unknown; category: string };

/* main_home: the taxpayer's main home; personal: other real estate held for personal use; investment: held for investment. */
export type RealEstateUse = "main_home" | "personal" | "investment";

export const REAL_ESTATE_USES: readonly RealEstateUse[] = ["main_home", "personal", "investment"];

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
  /*
   * The sellers' own part of Form 1099-S box 6, the buyer's part of real estate
   * tax. Needed when the form also holds another owner's or another sale's
   * part. 0 when the buyer paid back tax that the sellers paid before this year:
   * "don't reduce your deduction by this amount" (irs-1040sa-inst-2025::sec::line-5b::b03).
   * Absent: box 6. Schedule A line 5b takes it off (schedule-a/resolveInfo.ts).
   */
  buyersTax?: number;
  /*
   * Someone who is not on this return owned a part, so the form shows more than
   * the prices stated. Needed when two or more sales share the form, or box 4 is
   * checked; a price below box 2 of the sale's own form says it alone.
   */
  otherOwner?: boolean;
  /* The adjusted basis: cost plus improvements, less depreciation (Pub. 523 Worksheet 2). */
  basis: number;
  /* Selling expenses (commissions, transfer taxes) not taken off the proceeds or basis shown. Absent: none. */
  sellingExpenses?: number;
  /*
   * Personal or investment property that was once rented or used in a business:
   * the straight line depreciation allowed or allowable, which the basis already
   * takes off (a vacation home; irs-1040sd-inst-2025::sec::line-12::b01). Absent:
   * none. A main home has depreciationAfterMay1997 instead.
   */
  depreciation?: number;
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
  "former_home_sold_at_loss",
  "sold_to_related_party",
  "rental_losses_not_used",
  "late_spouse_basis",
] as const;

export type RealEstateSaleGap = (typeof REAL_ESTATE_SALE_GAPS)[number];

/* A sale the engine cannot figure: Schedule D files, and its totals are the gap. */
export interface UnsupportedRealEstateSale {
  description: string;
  /* "MM/DD/YYYY", in the tax year. */
  dateSold: string;
  form1099SKey?: string;
  secondForm1099SKey?: string;
  /* The rental that was sold (rental.ts propertyId): the property then asks for no other sale. */
  rentalId?: string;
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

/* A second form is one more form than the first. */
const namesFormsOnce = (fields: Record<string, unknown>): boolean =>
  fields.secondForm1099SKey === undefined ||
  (fields.form1099SKey !== undefined && fields.secondForm1099SKey !== fields.form1099SKey);

type Fields = Record<string, unknown>;

const AMOUNT_FIELDS = ["grossProceeds", "buyersTax", "sellingExpenses", "depreciation"] as const;

/* What the rows need of a sale, a main home's answers included, each with the sentence for a sale that lacks it. */
const NEEDS: ReadonlyArray<[(sale: Fields) => boolean, string]> = [
  [(sale) => isText(sale.description), "The property's address is missing."],
  [
    (sale) => sale.dateAcquired === INHERITED || isoOfSaleDate(sale.dateAcquired) !== undefined,
    "The date the property was acquired is missing, or is not a calendar date.",
  ],
  [
    (sale) => isoOfSaleDate(sale.dateSold) !== undefined,
    "The date of the sale is missing, or is not a calendar date.",
  ],
  [namesFormsOnce, "The second Form 1099-S must be another form than the first."],
  [
    (sale) => sale.form1099SKey !== undefined || isAmount(sale.grossProceeds),
    "The sale has no Form 1099-S, so it must state its price.",
  ],
  [(sale) => isAmount(sale.basis), "The adjusted basis is missing."],
  [
    (sale) => AMOUNT_FIELDS.every((field) => isOptionalAmount(sale[field])),
    "An amount of the sale is not a number of 0 or more.",
  ],
  [
    (sale) => sale.otherOwner === undefined || typeof sale.otherOwner === "boolean",
    "Whether someone else owned a part must be yes or no.",
  ],
  [(sale) => sale.notSupported === undefined, "The sale states a reason the return does not know."],
  [
    (sale) => REAL_ESTATE_USES.includes(sale.use as RealEstateUse),
    "What the property was when it was sold is missing: a main home, a second home or an investment.",
  ],
  [
    (sale) => sale.use !== "main_home" || isMainHomeExclusion(sale.mainHome),
    "An answer for the exclusion of gain on a main home is missing or is not complete.",
  ],
  [
    (sale) => sale.use !== "main_home" || sale.depreciation === undefined,
    "A main home's depreciation goes with its exclusion answers, not on the sale.",
  ],
];

/* Why a sale is not one the rows can hold; undefined when it is. */
export function whyNotRealEstateSale(value: unknown): string | undefined {
  if (typeof value !== "object" || value === null) return "The sale has no answers.";
  return NEEDS.find(([holds]) => !holds(value as Fields))?.[1];
}

export const isRealEstateSale = (value: unknown): value is RealEstateSaleFactValue =>
  whyNotRealEstateSale(value) === undefined;

export function isUnsupportedRealEstateSale(value: unknown): value is UnsupportedRealEstateSale {
  if (typeof value !== "object" || value === null) return false;
  const fields = value as Record<string, unknown>;
  return (
    isText(fields.description) &&
    isoOfSaleDate(fields.dateSold) !== undefined &&
    namesFormsOnce(fields) &&
    (fields.rentalId === undefined || isText(fields.rentalId)) &&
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
