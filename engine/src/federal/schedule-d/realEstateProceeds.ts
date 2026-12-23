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
  getRealEstateSaleFacts,
  readBusinessPropertySaleFacts,
  readInstallmentSaleFacts,
  readLikeKindExchangeFacts,
  type Form1099SFactValue,
  type RealEstateSaleFactValue,
} from "../../facts/index.js";
import { atLeast, sum } from "../../money.js";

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

/*
 * Undefined while the sale must state its price: no form came, a form is not on
 * the return or has box 4 checked, or another sale names the form too, so box 2
 * is not this sale's alone (`sales`: salesAndExchanges). Undefined too while the sale must state its part of
 * a box 6 that also holds another owner's or another sale's.
 */
export function proceedsOf(
  saleKey: string,
  sale: RealEstateSaleFactValue,
  forms: ReadonlyMap<string, Form1099SFactValue>,
  sales: readonly FactRow[],
): SaleProceeds | undefined {
  const keys = formKeysOf(sale);
  const printed = keys.flatMap((key) => forms.get(key) ?? []);
  const isShared = sales.some(
    (row) => row.key !== saleKey && keys.some((key) => namesForm(row, key)),
  );
  const boxTwoIsThePrice =
    keys.length > 0 &&
    printed.length === keys.length &&
    !isShared &&
    printed.every((form) => form.box4 !== true);
  const shown = boxTwoIsThePrice ? sum(...printed.map((form) => form.box2)) : undefined;
  const gross = sale.grossProceeds ?? shown;
  if (gross === undefined) return undefined;
  const notTheirs = atLeast(0, (shown ?? gross) - gross);
  const box6 = sum(...printed.map((form) => form.box6));
  const isTheirs = box6 === 0 || (!isShared && notTheirs === 0);
  const buyersTax = sale.buyersTax ?? (isTheirs ? box6 : undefined);
  if (buyersTax === undefined) return undefined;
  return { gross, hasForm: keys.length > 0, notTheirs, buyersTax };
}
