/*
 * The proceeds of a real estate sale (facts/kinds/realEstateSale.ts): the
 * sellers' own part, and what their Form 1099-S shows above it.
 *
 * Column (d) takes "the proceeds shown on the form", or "the correct proceeds"
 * when they were more, as with box 4 checked (irs-8949-inst-2025::sec::part-ii::b18).
 * The form of one owner can show the whole price: with no allocation, "report
 * on each transferor's Form 1099-S the total unallocated gross proceeds"
 * (irs-1099s-inst-2025::sec::multiple-transferors::b02).
 */

import {
  isBusinessPropertySaleFactKey,
  readBusinessPropertySaleFacts,
} from "../../facts/kinds/businessPropertySale.js";
import type { Form1099SFactValue } from "../../facts/kinds/form1099S.js";
import { readInstallmentSaleFacts } from "../../facts/kinds/installmentSale.js";
import { readLikeKindExchangeFacts } from "../../facts/kinds/likeKindExchange.js";
import {
  getRealEstateSaleFacts,
  isRealEstateSaleFactKey,
  type RealEstateSaleFactValue,
} from "../../facts/kinds/realEstateSale.js";
import { atLeast, formatDollars, sum } from "../../money.js";
import { TAX_YEAR, yearOf } from "../8824/lines.js";

type FactRow = { key: string; value: unknown; category: string };

export interface SaleProceeds {
  /* The sellers' own gross proceeds. */
  gross: number;
  /* A Form 1099-S reports the sale. */
  hasForm: boolean;
  /* What the form shows that is not the sellers' own; 0 when it is all theirs. */
  notTheirs: number;
  /* The sellers' own part of box 6, the buyer's part of real estate tax. */
  buyersTax: number;
}

/*
 * The facts whose form1099SKey counts: each sale or exchange that a form's reader
 * takes, one that lacks an answer included, because it waits on its own key. A
 * fact under another key or category reaches no form, so its Form 1099-S still
 * asks for its sale.
 */
export function salesAndExchanges(facts: ReadonlyArray<FactRow>): FactRow[] {
  const business = readBusinessPropertySaleFacts(facts);
  const installment = readInstallmentSaleFacts(facts);
  const exchanges = readLikeKindExchangeFacts(facts);
  const read = new Set([
    ...[
      ...getRealEstateSaleFacts(facts),
      ...business.sales,
      ...installment.sales,
      ...exchanges.facts,
    ].map(({ key }) => key),
    ...business.malformedKeys,
    ...installment.malformedKeys,
    ...exchanges.malformedKeys,
  ]);
  return facts.filter(({ key }) => read.has(key));
}

/* A fact names a Form 1099-S by its form1099SKey field (businessPropertySale.ts and others). */
export function namesForm(row: FactRow, formKey: string): boolean {
  const value = row.value as { form1099SKey?: unknown; secondForm1099SKey?: unknown } | null;
  if (typeof value !== "object" || value === null) return false;
  return value.form1099SKey === formKey || value.secondForm1099SKey === formKey;
}

/* The Forms 1099-S the sale names: one, or one for each spouse. */
const formKeysOf = (sale: RealEstateSaleFactValue): string[] =>
  [sale.form1099SKey, sale.secondForm1099SKey].filter((key) => key !== undefined);

/* The price a sale states; a sale the engine cannot figure and an exchange state none. */
function statedPrice({ value }: FactRow): number | undefined {
  const sale = value as Record<string, unknown>;
  const price = sale.grossProceeds ?? sale.grossSalesPrice ?? sale.sellingPrice;
  return typeof price === "number" ? price : undefined;
}

/* Box 2 less the prices of the sales; undefined while one of them states none. */
function leftOf(box2: number, sales: readonly FactRow[]): number | undefined {
  const prices = sales.map(statedPrice);
  return prices.includes(undefined)
    ? undefined
    : sum(box2, ...prices.map((price) => -(price ?? 0)));
}

/* Prices kept in cents can leave a part of a dollar. */
const isPartOfPrice = (left: number | undefined): left is number => (left ?? 0) >= 1;

/*
 * The last of the sales that share a form: it takes, or asks for, what the
 * prices leave of box 2. A real estate sale has a row for that, and Form 4797
 * asks for its sales again, so those come before an installment sale or an exchange.
 */
function lastOf(sales: readonly FactRow[]): string | undefined {
  const rank = (key: string) =>
    isRealEstateSaleFactKey(key) ? 2 : Number(isBusinessPropertySaleFactKey(key));
  const order = ({ key, value }: FactRow) =>
    `${rank(key)} ${(value as { dateSold?: unknown }).dateSold} ${key}`;
  return [...sales].sort((one, other) => order(one).localeCompare(order(other))).at(-1)?.key;
}

/* A form, the couple's other form when a sale names both, and every sale that names one of them. */
function formsAndSales(
  formKey: string,
  forms: ReadonlyMap<string, Form1099SFactValue>,
  sales: readonly FactRow[],
): { formKeys: string[]; sharing: FactRow[] } {
  const naming = (keys: string[]) => sales.filter((row) => keys.some((key) => namesForm(row, key)));
  const formKeys = [...forms.keys()].filter((key) =>
    naming([formKey]).some((row) => namesForm(row, key)),
  );
  return { formKeys, sharing: naming(formKeys) };
}

/*
 * What the prices of the sales on a form leave of its box 2. A couple's two
 * forms each show the whole price, or each show a part: prices above one form's
 * box 2 say that it shows a part, so both forms hold them.
 */
function restOfPrice(
  formKey: string,
  formKeys: string[],
  forms: ReadonlyMap<string, Form1099SFactValue>,
  sharing: readonly FactRow[],
): { left: number | undefined; named: string } {
  const leftOn = (keys: string[]) =>
    leftOf(sum(...keys.map((key) => forms.get(key)?.box2)), sharing);
  const left = leftOn([formKey]);
  if (!isPartOfPrice(-(left ?? 0))) return { left, named: `the Form 1099-S ${formKey}` };
  return { left: leftOn(formKeys), named: `the Forms 1099-S ${formKeys.join(" and ")}` };
}

/*
 * The sales of a Form 1099-S whose prices add to less than its box 2, with no
 * other owner stated: the last of them, with the sentence that asks for the
 * rest. One sale alone counts when it says that no one else owned a part. The
 * form's proceeds are all on the return, or another owner has the rest
 * (irs-8949-inst-2025::sec::part-ii::b18, b35).
 */
export function salesShortOfBox2(
  forms: ReadonlyMap<string, Form1099SFactValue>,
  sales: readonly FactRow[],
): Map<string, string> {
  const short = new Map<string, string>();
  for (const formKey of forms.keys()) {
    const { formKeys, sharing } = formsAndSales(formKey, forms, sales);
    const saysOtherOwner = (answer: boolean) =>
      sharing.some(({ value }) => (value as { otherOwner?: unknown }).otherOwner === answer);
    const isAllOnReturn = sharing.length > 1 || saysOtherOwner(false);
    const key = lastOf(sharing);
    if (key === undefined || !isAllOnReturn || saysOtherOwner(true)) continue;
    const { left, named } = restOfPrice(formKey, formKeys, forms, sharing);
    if (!isPartOfPrice(left)) continue;
    short.set(
      key,
      sharing.length > 1
        ? `The sales that share ${named} state prices that add to $${formatDollars(left)} less than box 2: a price is wrong, or someone else owned a part.`
        : `The price is $${formatDollars(left)} less than box 2 of ${named}, and no one else owned a part: another property on the form is not recorded, or the price is wrong.`,
    );
  }
  return short;
}

/*
 * What the forms show that is not the sellers' own: another owner's part, or a
 * price that both spouses' forms show. Sales that share a form show it once, on
 * the last of them.
 */
function notTheirsOf(saleKey: string, box2: number, sharing: readonly FactRow[]): number {
  if (lastOf(sharing) !== saleKey) return 0;
  return atLeast(0, leftOf(box2, sharing));
}

/* Why the sale's forms cannot be read with it; undefined when they can. */
function formsWait(
  sale: RealEstateSaleFactValue,
  forms: ReadonlyMap<string, Form1099SFactValue>,
  isShared: boolean,
): string | undefined {
  const keys = formKeysOf(sale);
  const absent = keys.find((key) => !forms.has(key));
  if (absent !== undefined) {
    return `The sale names the Form 1099-S ${absent}, which is not on the return.`;
  }
  const printed = keys.flatMap((key) => forms.get(key) ?? []);
  const closing = printed.find(({ box1 }) => box1 !== undefined && yearOf(box1) !== TAX_YEAR)?.box1;
  if (closing !== undefined) {
    return `The Form 1099-S shows a closing on ${closing}, which is not in ${TAX_YEAR}.`;
  }
  const hasBox4 = printed.some((form) => form.box4 === true);
  if (sale.grossProceeds === undefined) {
    if (isShared) {
      return "Another sale names the same Form 1099-S, so this sale must state its own price.";
    }
    return hasBox4
      ? "Box 4 of the Form 1099-S is checked (property or services), so box 2 is not the whole price: the sale must state it."
      : undefined;
  }
  const box2 = sum(...printed.map((form) => form.box2));
  return hasBox4 &&
    !isShared &&
    sale.otherOwner !== true &&
    isPartOfPrice(box2 - sale.grossProceeds)
    ? "The price stated is less than box 2 of the Form 1099-S, and box 4 (property or services) can only add to it."
    : undefined;
}

/*
 * The proceeds, or the sentence that says what the sale must still state: its
 * price when box 2 is not this sale's alone (`sales`: salesAndExchanges), or its
 * part of a box 6 that also holds another owner's or another sale's.
 */
export function proceedsOf(
  saleKey: string,
  sale: RealEstateSaleFactValue,
  forms: ReadonlyMap<string, Form1099SFactValue>,
  sales: readonly FactRow[],
): SaleProceeds | { waits: string } {
  const keys = formKeysOf(sale);
  const sharing = sales.filter((row) => keys.some((key) => namesForm(row, key)));
  const isShared = sharing.some((row) => row.key !== saleKey);
  const waits = formsWait(sale, forms, isShared);
  if (waits !== undefined) return { waits };
  const printed = keys.flatMap((key) => forms.get(key) ?? []);
  const box2 = sum(...printed.map((form) => form.box2));
  const gross = sale.grossProceeds ?? box2;
  const notTheirs = sale.grossProceeds === undefined ? 0 : notTheirsOf(saleKey, box2, sharing);
  const box6 = sum(...printed.map((form) => form.box6));
  const isTheirs = box6 === 0 || (!isShared && notTheirs === 0);
  const buyersTax = sale.buyersTax ?? (isTheirs ? box6 : undefined);
  if (buyersTax === undefined) {
    return {
      waits:
        "Box 6 of the Form 1099-S (the buyer's part of real estate tax) also holds another part, so the sale must state its own part of it.",
    };
  }
  return { gross, hasForm: keys.length > 0, notTheirs, buyersTax };
}
