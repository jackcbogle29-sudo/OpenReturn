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
import { slugify } from "../ingest/ingestShared";

/* Which sale a call is about: the saleId and its facts, and the sales already on the return. */

export const REAL_ESTATE = "capital_gains";
export const BUSINESS_PROPERTY = "other";

export const refuse = (reason: string): never => {
  throw new Error(`${reason} Nothing was recorded.`);
};

const slugOf = (key: string) => key.split(".")[1] ?? "";

const CITY_STATE_ZIP = /,[^,\d#]+,\s*[A-Z]{2}\.?(\s+\d{5}(-\d{4})?)?\s*$/;

/* "500 Bay Street, Unit 5, Oakland, CA 94607" without its city, so the unit is kept; any other text whole. */
export const streetOf = (address: string): string =>
  slugify(address.replace(CITY_STATE_ZIP, "")) || "property";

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
      description: value.description.replace(/ \((building|land)\)$/, ""),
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

export interface SaleCall {
  saleId?: string;
  form1099SKey?: string;
  description: string;
  dateSold: string;
  differentProperty?: boolean;
}

const nameOf = ({ saleId, description, dateSold }: SaleOnReturn) =>
  `saleId ${saleId} (${description ?? "no address"}, closed ${dateSold ?? "on an unknown day"})`;

const isAt = ({ description }: SaleOnReturn, street: string) =>
  description !== undefined && streetOf(description) === street;

/* The id, or the first of <id>-2, <id>-3 that no sale has. */
function freeId(id: string, recorded: readonly SaleOnReturn[]): string {
  const taken = new Set(recorded.map(({ saleId }) => saleId));
  let free = id;
  for (let number = 2; taken.has(free); number += 1) free = `${id}-${number}`;
  return free;
}

/*
 * The id for a property that the user calls a different one. It is the id of its
 * form, or its street; the second property on one form gets both. An address
 * that is already recorded is the same sale told again, or another unit there:
 * two units that closed on two forms are two.
 */
function idOfDifferentProperty(call: SaleCall, recorded: readonly SaleOnReturn[]): string {
  const street = streetOf(call.description);
  const hasOtherForm = ({ forms }: SaleOnReturn) =>
    forms.length > 0 && call.form1099SKey !== undefined && !forms.includes(call.form1099SKey);
  const same = recorded.find((sale) => isAt(sale, street) && !hasOtherForm(sale));
  if (same !== undefined) {
    refuse(
      `This address is already recorded as ${nameOf(same)}: pass that saleId to correct it, or, for another property at the same address, pass saleId ${freeId(street, recorded)} and differentProperty true.`,
    );
  }
  if (call.form1099SKey === undefined) return freeId(street, recorded);
  const formsId = saleIdOfForm(call.form1099SKey);
  const isTaken = recorded.some(({ saleId }) => saleId === formsId);
  return isTaken ? freeId(`${formsId}-${street}`, recorded) : formsId;
}

/*
 * A new sale can be one that is already recorded: told first and then read from
 * its form, with a day that differs. Two sales that each name a form and closed
 * on different days are two sales; any other pair is asked about.
 */
function refuseSecondRecord(call: SaleCall, id: string, recorded: readonly SaleOnReturn[]): void {
  const same =
    recorded.find((sale) => sale.saleId === id || isAt(sale, streetOf(call.description))) ??
    recorded.find(
      ({ dateSold, forms }) =>
        dateSold === call.dateSold || forms.length === 0 || call.form1099SKey === undefined,
    );
  if (same === undefined) return;
  refuse(
    `A sale is already recorded as ${nameOf(same)}: pass that saleId to correct it or to add its form, or differentProperty true, and no saleId, when the user says that this is a different property.`,
  );
}

/*
 * The id of the sale a call is about. A call never lands on a recorded sale
 * unless it passes that sale's id, and then only with that sale's address: the
 * property next to it can be told with the id of the form that both share.
 */
export function saleIdOf(call: SaleCall, recorded: readonly SaleOnReturn[]): string {
  const { form1099SKey, description, differentProperty } = call;
  const given = givenSaleId(call.saleId ?? "");
  if (given === "" && differentProperty === true) return idOfDifferentProperty(call, recorded);
  const id = given || (form1099SKey ? saleIdOfForm(form1099SKey) : streetOf(description));
  const named = given === "" ? undefined : recorded.find(({ saleId }) => saleId === given);
  if (named === undefined) {
    if (differentProperty !== true) refuseSecondRecord(call, id, recorded);
    return id;
  }
  const isSame = named.description === undefined || isAt(named, streetOf(description));
  if (!isSame && differentProperty !== false) {
    refuse(
      `${given} is recorded as the sale of ${named.description}, not of ${description}: pass differentProperty false when this is the same property with its address corrected, or, for a different property, leave out saleId and pass differentProperty true.`,
    );
  }
  return id;
}
