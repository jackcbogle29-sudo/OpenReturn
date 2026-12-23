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

import type { Form1099SFactValue, RealEstateSaleFactValue } from "../../facts/index.js";
import { sum } from "../../money.js";

type FactRow = { key: string; value: unknown; category: string };

export interface SaleProceeds {
  /* The sellers' own gross proceeds. */
  gross: number;
  /* A Form 1099-S reports the sale. */
  hasForm: boolean;
  /* What the form shows that is not the sellers' own; 0 when it is all theirs. */
  notTheirs: number;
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
 * is not this sale's alone.
 */
export function proceedsOf(
  saleKey: string,
  sale: RealEstateSaleFactValue,
  forms: ReadonlyMap<string, Form1099SFactValue>,
  facts: ReadonlyArray<FactRow>,
): SaleProceeds | undefined {
  const keys = formKeysOf(sale);
  const stated = sale.grossProceeds;
  const printed = keys.map((key) => forms.get(key));
  const isShared = facts.some(
    (row) => row.key !== saleKey && keys.some((key) => namesForm(row, key)),
  );
  const boxTwoIsThePrice =
    keys.length > 0 && !isShared && printed.every((form) => form && form.box4 !== true);
  if (!boxTwoIsThePrice) {
    return stated === undefined
      ? undefined
      : { gross: stated, hasForm: keys.length > 0, notTheirs: 0 };
  }
  const shown = sum(...printed.map((form) => form?.box2));
  const gross = stated ?? shown;
  return { gross, hasForm: true, notTheirs: gross < shown ? shown - gross : 0 };
}
