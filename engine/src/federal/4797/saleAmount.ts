/*
 * One property's gain or loss on Form 4797, from the sale facts alone: column
 * (g) of line 2 or 10, or line 24 of Part III, which is the same amount (gross
 * sales price plus depreciation less cost and expense of sale). Form 4797 is
 * figured after Schedule C, so a form that needs a sale's amount before then
 * (the home office's gross income limit, Schedule C line 30) reads it here,
 * as Form 4797 does.
 */

import {
  INHERITED,
  readBusinessPropertySaleFacts,
  type BusinessPropertySaleFact,
  type BusinessPropertySaleFactValue,
} from "../../facts/kinds/businessPropertySale.js";
import { getForm1099SFacts, type Form1099SFactValue } from "../../facts/kinds/form1099S.js";
import { TAX_YEAR, yearOf } from "../8824/lines.js";
import {
  namesForm,
  salesAndExchanges,
  salesShortOfBox2,
} from "../schedule-d/realEstateProceeds.js";
import { saleGap, saleRow } from "./properties.js";

type FactRow = { key: string; value: unknown; category: string };

/* The Form 1099-S keys that more than one sale names: a building and its land in one closing, or a home beside them. */
export function sharedForms(facts: ReadonlyArray<FactRow>): Set<string> {
  const sales = salesAndExchanges(facts);
  const isShared = (formKey: string) => sales.filter((row) => namesForm(row, formKey)).length > 1;
  return new Set([...getForm1099SFacts(facts).keys()].filter(isShared));
}

/* Why the dates of a sale cannot be right: another year's sale, or a property acquired after it was sold. */
function datesReason({ description, dateAcquired, dateSold }: BusinessPropertySaleFactValue) {
  if (yearOf(dateSold) !== TAX_YEAR) {
    return `${description}: sold on ${dateSold}, which is not in ${TAX_YEAR}.`;
  }
  return dateAcquired !== INHERITED && dateAcquired > dateSold
    ? `${description}: the date acquired, ${dateAcquired}, is after the date of the sale, ${dateSold}.`
    : undefined;
}

/*
 * The sales with an answer that cannot be right, by key, each with the reason:
 * its dates, or a price that leaves a part of a shared Form 1099-S to no one
 * (schedule-d/realEstateProceeds.ts). Form 4797 is a gap and asks for the sale again.
 */
export function salesToCorrect(facts: ReadonlyArray<FactRow>): Map<string, string> {
  const short = salesShortOfBox2(getForm1099SFacts(facts), salesAndExchanges(facts));
  return new Map(
    readBusinessPropertySaleFacts(facts).sales.flatMap(({ key, value }): [string, string][] => {
      const reason = datesReason(value) ?? short.get(key);
      return reason === undefined ? [] : [[key, reason]];
    }),
  );
}

/*
 * The gross sales price: the stated one, else box 2 of the Form 1099-S the sale
 * names. A form that more than one sale names gives no sale its box 2: the amount
 * realized is split between the properties by fair market value
 * (irs-4797-inst-2025::sec::depreciable-property-and-other-property::b01), so each
 * sale states its own price.
 */
export function priceOf(
  sale: BusinessPropertySaleFact,
  forms: Map<string, Form1099SFactValue>,
  shared: Set<string>,
) {
  if (sale.value.grossSalesPrice !== undefined) return sale.value.grossSalesPrice;
  const key = sale.value.form1099SKey ?? "";
  return shared.has(key) ? undefined : forms.get(key)?.box2;
}

/* A sale's gain (above 0) or loss (below 0), or the reason Form 4797 cannot figure it. */
export type SaleAmount = { gainOrLoss: number } | { gap: string };

/*
 * Each sale fact on the return with its amount, by key. A state form passes the
 * sale with its own amounts (valueOf).
 */
export function saleAmounts(
  facts: ReadonlyArray<FactRow>,
  valueOf = (value: BusinessPropertySaleFactValue) => value,
): Map<string, SaleAmount> {
  const { sales } = readBusinessPropertySaleFacts(facts);
  const forms = getForm1099SFacts(facts);
  const shared = sharedForms(facts);
  const toCorrect = salesToCorrect(facts);
  return new Map(
    sales.map((sale) => {
      const price = priceOf(sale, forms, shared);
      const value = valueOf(sale.value);
      const gap = toCorrect.get(sale.key) ?? saleGap(value, price);
      const amount: SaleAmount =
        gap !== undefined || price === undefined
          ? { gap: gap ?? `${value.description}: no gross sales price.` }
          : { gainOrLoss: saleRow(value, value.description, price).gainOrLoss };
      return [sale.key, amount];
    }),
  );
}
