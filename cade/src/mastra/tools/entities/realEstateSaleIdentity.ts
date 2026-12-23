import {
  getRealEstateSaleFacts,
  isoOfSaleDate,
  makeBusinessPropertySaleFactKey,
  makeRealEstateSaleFactKey,
  readBusinessPropertySaleFacts,
  realEstateSaleKeyForForm,
  type RealEstateSaleFactValue,
  type TaxFactRow,
} from "@openreturn/engine/facts";

/* Which sale a call is about: the saleId and its facts, and the sales already on the return. */

export const REAL_ESTATE = "capital_gains";
export const BUSINESS_PROPERTY = "other";

export const refuse = (reason: string): never => {
  throw new Error(`${reason} Nothing was recorded.`);
};

const slugOf = (key: string) => key.split(".")[1] ?? "";

/* The id of the sale that reports a form: real_estate_sale.<id>. */
export const saleIdOfForm = (formKey: string): string => slugOf(realEstateSaleKeyForForm(formKey));

/* The part of a form's id that says it is the spouse's (ingest-1099-s, transferor). */
export const SPOUSES_FORM = "spouse";
export const isSpousesForm = (formKey: string | undefined): boolean =>
  formKey?.split(".").at(-1)?.split("-").includes(SPOUSES_FORM) === true;

/* A rental's or a business's sale: the building's fact and the land's. */
export const businessPropertyKeys = (saleId: string): [string, string] => [
  makeBusinessPropertySaleFactKey(`${saleId}-building`),
  makeBusinessPropertySaleFactKey(`${saleId}-land`),
];

/* Every fact key a sale can be recorded under. */
export const keysOfSale = (saleId: string): string[] => [
  makeRealEstateSaleFactKey(saleId),
  ...businessPropertyKeys(saleId),
];

export interface SaleOnReturn {
  saleId: string;
  category: string;
  key: string;
  dateSold: string | undefined;
  description: string | undefined;
  /* The Forms 1099-S it names. */
  forms: string[];
}

/* The row that takes a recorded fact off the return: facts are append-only, so none is deleted. */
export const takenBack = ({ category, key }: Pick<SaleOnReturn, "category" | "key">) => ({
  category,
  key,
  value: { replacedBy: "nothing" },
});

type NamedForms = Pick<RealEstateSaleFactValue, "form1099SKey" | "secondForm1099SKey">;

const formsOfSale = ({ form1099SKey, secondForm1099SKey }: Partial<NamedForms>): string[] =>
  [form1099SKey, secondForm1099SKey].filter((key) => key !== undefined);

/* Each fact of a real estate sale on the return, with the saleId it was recorded under. */
export function salesOnReturn(facts: readonly TaxFactRow[]): SaleOnReturn[] {
  const realEstate = getRealEstateSaleFacts(facts).map(({ key, value }) => {
    const sale = (value ?? {}) as Partial<RealEstateSaleFactValue>;
    return {
      saleId: slugOf(key),
      category: REAL_ESTATE,
      key,
      dateSold: isoOfSaleDate(sale.dateSold),
      description: sale.description,
      forms: formsOfSale(sale),
    };
  });
  const business = readBusinessPropertySaleFacts(facts)
    .sales.filter(({ value }) => value.kind === "section_1250" || value.kind === "land")
    .map(({ key, value }) => ({
      saleId: slugOf(key).replace(/-(building|land)$/, ""),
      category: BUSINESS_PROPERTY,
      key,
      dateSold: value.dateSold,
      description: value.description,
      forms: formsOfSale(value),
    }));
  return [...realEstate, ...business];
}

/*
 * The saleId in what the caller gave: the id, or a key that `pendingFacts`
 * lists (real_estate_sale.<id>, business_property_sale.<id>-building). A fact
 * under any other key is a fact that the return never reads.
 */
export function givenSaleId(given: string): string {
  const saleId = given
    .replace(/^business_property_sale\.(.*?)(-building|-land)?$/, "$1")
    .replace(/^real_estate_sale\./, "");
  if (saleId.includes(".")) {
    refuse(
      `${given} is not a saleId: pass the one that ingest-1099-s or record-real-estate-sale returned.`,
    );
  }
  return saleId;
}

/*
 * A new sale can be one that is already recorded: told first and then read from
 * its form, with a day that differs. Two sales that each name a form and closed
 * on different days are two sales; any other pair is asked about.
 */
export function refuseSecondRecord(
  sale: { dateSold: string; form1099SKey?: string; differentProperty?: boolean },
  recorded: readonly SaleOnReturn[],
): void {
  if (sale.differentProperty === true) return;
  const same = recorded.find(
    ({ dateSold, forms }) =>
      dateSold === sale.dateSold || forms.length === 0 || sale.form1099SKey === undefined,
  );
  if (same === undefined) return;
  refuse(
    `A sale is already recorded as saleId ${same.saleId} (${same.description ?? "no address"}, closed ${same.dateSold ?? "on an unknown day"}): pass that saleId to correct it or to add its form, or differentProperty true when the user says that this is a different property.`,
  );
}
