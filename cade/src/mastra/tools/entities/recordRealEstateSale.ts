import { createTool } from "@mastra/core/tools";
import {
  INHERITED,
  getForm1099SFacts,
  getRealEstateSaleFacts,
  isRealEstateSale,
  isUnsupportedRealEstateSale,
  isoOfSaleDate,
  makeBusinessPropertySaleFactKey,
  makeRealEstateSaleFactKey,
  readBusinessPropertySaleFacts,
  type BusinessPropertySaleFactValue,
  type Form1099SFactValue,
  type RealEstateSaleFactValue,
  type TaxFactRow,
  type UnsupportedRealEstateSale,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listFacts, recordFacts } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import { saleIdOfForm } from "../ingest/ingest1099S";
import { slugify } from "../ingest/ingestShared";
import { realEstateSaleInput, type Cost, type RealEstateSaleInput } from "./realEstateSaleSchema";

type Row = Pick<TaxFactRow, "category" | "key" | "value">;

export interface SaleRecord {
  saleId: string;
  /* The sale's facts first, then the facts of an earlier answer that they replace. */
  rows: Row[];
  factKeys: string[];
  sourceNote: string;
  adjustedBasis?: number;
  totalSellingExpenses?: number;
}

const CENTS = 100;
const toCents = (amount: number) => Math.round(amount * CENTS) / CENTS;
const total = (costs: Cost[]) => toCents(costs.reduce((sum, { amount }) => sum + amount, 0));

/* YYYY-MM-DD as the real estate sale fact holds it: MM/DD/YYYY. */
function printedDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${month}/${day}/${year}`;
}

const REAL_ESTATE = "capital_gains";
const BUSINESS_PROPERTY = "other";

const refuse = (reason: string): never => {
  throw new Error(`${reason} Nothing was recorded.`);
};

const NEEDED = [
  "use",
  "startingBasis",
  "buyingCosts",
  "improvements",
  "basisReductions",
  "sellingExpenses",
  "depreciation",
] as const;

type Figured = Required<
  Pick<
    RealEstateSaleInput,
    (typeof NEEDED)[number] | "dateAcquired" | "mainHome" | "rentalOrBusiness"
  >
>;

const isBusinessUse = (use: RealEstateSaleInput["use"]) => use === "rental" || use === "business";

/* The answers that a sale the return figures needs; 0 and an empty list are answers. */
function figuredAnswers(input: RealEstateSaleInput): Figured {
  const answers = {
    ...input,
    dateAcquired: input.inherited === true ? INHERITED : input.dateAcquired,
  };
  const needed = [
    ...NEEDED,
    "dateAcquired" as const,
    ...(input.use === "main_home" ? (["mainHome"] as const) : []),
    ...(isBusinessUse(input.use) ? (["rentalOrBusiness"] as const) : []),
  ];
  const missing = needed.filter((name) => answers[name] === undefined);
  if (missing.length > 0) refuse(`The sale still needs: ${missing.join(", ")}.`);
  return answers as Figured;
}

/* What the property cost, before depreciation, and the note that lists each item. */
function costOf(answers: Figured) {
  const groups: Array<[string, Cost[]]> = [
    ["buying costs", answers.buyingCosts],
    ["improvements", answers.improvements],
    ["taken off the basis", answers.basisReductions],
    ["selling expenses", answers.sellingExpenses],
  ];
  const lists = groups
    .filter(([, costs]) => costs.length > 0)
    .map(
      ([name, costs]) =>
        `${name}: ${costs.map((cost) => `${cost.what} ${cost.amount}`).join(", ")}`,
    );
  const cost = toCents(
    answers.startingBasis +
      total(answers.buyingCosts) +
      total(answers.improvements) -
      total(answers.basisReductions),
  );
  if (cost < answers.depreciation) {
    refuse("The depreciation and the amounts taken off the basis are more than the property cost.");
  }
  const note = [
    `starting basis ${answers.startingBasis}`,
    ...lists,
    `depreciation ${answers.depreciation}`,
  ];
  return { cost, note: note.join("; ") };
}

/* The Forms 1099-S the sale names, each recorded. */
function formsOf(input: RealEstateSaleInput, facts: readonly TaxFactRow[]): Form1099SFactValue[] {
  const forms = getForm1099SFacts(facts);
  return [input.form1099SKey, input.secondForm1099SKey]
    .filter((key) => key !== undefined)
    .map(
      (key) => forms.get(key) ?? refuse(`No Form 1099-S is recorded as ${key}: ingest it first.`),
    );
}

/* The price of this return's part: the stated one, else the forms' gross proceeds. */
function priceOf(input: RealEstateSaleInput, printed: Form1099SFactValue[]): number {
  if (input.sellersPrice !== undefined) return input.sellersPrice;
  if (printed.length === 0) {
    refuse("The sale needs a Form 1099-S (form1099SKey) or, when none came, sellersPrice.");
  }
  if (printed.some((form) => form.box4 === true)) {
    refuse(
      "The form's property or services box is checked, so its gross proceeds are not the whole price: ask for the full price, with the value of what they received, and pass it as sellersPrice.",
    );
  }
  return toCents(printed.reduce((sum, form) => sum + form.box2, 0));
}

const namedForms = ({ form1099SKey, secondForm1099SKey }: RealEstateSaleInput) => ({
  form1099SKey,
  secondForm1099SKey,
});

/* A home, a second home or an investment: one real_estate_sale fact. */
function realEstateRows(input: RealEstateSaleInput, saleId: string, answers: Figured): Row[] {
  const { use, depreciation, mainHome } = answers;
  const value = {
    description: input.description,
    dateAcquired:
      answers.dateAcquired === INHERITED ? INHERITED : printedDate(answers.dateAcquired),
    dateSold: printedDate(input.dateSold),
    ...namedForms(input),
    grossProceeds: input.sellersPrice,
    buyersTax: input.buyersPartOfTax,
    basis: toCents(costOf(answers).cost - depreciation),
    sellingExpenses: total(answers.sellingExpenses),
    use,
    ...(use === "main_home"
      ? { mainHome: { ...mainHome, depreciationAfterMay1997: depreciation } }
      : { depreciation }),
  };
  if (!isRealEstateSale(value)) {
    refuse(
      "The dates or the main home's answers cannot be right: the times of nonqualifiedUse go with nonqualifiedUseAfter2008 true, and each starts before it ends.",
    );
  }
  return [{ category: REAL_ESTATE, key: makeRealEstateSaleFactKey(saleId), value }];
}

/* The property's id, on the return: a rental's rentalId or a business's businessId. */
function propertyOnReturn({ use, rentalId, businessId }: RealEstateSaleInput) {
  const [itsId, otherId] = use === "rental" ? [rentalId, businessId] : [businessId, rentalId];
  if (itsId === undefined || otherId !== undefined) {
    refuse("A rental needs its rentalId, and a business property its businessId, not both.");
  }
  return { rentalId, businessId };
}

/* The land's part of the cost, the price and the selling expenses; the building has the rest. */
function landParts(answers: Figured, price: number) {
  const { landCost, landValue, buildingValue } = answers.rentalOrBusiness;
  if (landValue + buildingValue <= 0) refuse("landValue and buildingValue are both 0.");
  if ((landValue === 0) !== (landCost === 0)) {
    refuse("landCost and landValue go together: both are 0 when no land came with the property.");
  }
  const buildingCost = toCents(costOf(answers).cost - landCost);
  if (buildingCost < answers.depreciation || (buildingValue === 0 && buildingCost > 0)) {
    refuse("The building's part of the cost does not fit landCost, the depreciation or its value.");
  }
  const share = landValue / (landValue + buildingValue);
  const landPrice = toCents(price * share);
  const landExpenses = toCents(total(answers.sellingExpenses) * share);
  return { buildingCost, landPrice, landExpenses };
}

/*
 * A rental or business property: a fact for the building and one for its land,
 * because only the building was depreciated (Form 4797). The price and the
 * selling expenses split by the two values (irs-4797-inst-2025::sec::depreciable-property-and-other-property::b01).
 */
function businessPropertyRows(
  input: RealEstateSaleInput,
  saleId: string,
  answers: Figured,
  price: number,
): Row[] {
  const { landCost, landValue, buildingValue, ...split } = answers.rentalOrBusiness;
  const { buildingCost, landPrice, landExpenses } = landParts(answers, price);
  const shared = {
    dateAcquired: answers.dateAcquired,
    dateSold: input.dateSold,
    ...namedForms(input),
    ...propertyOnReturn(input),
    partOfHome: split.partOfHome,
  };
  const building: BusinessPropertySaleFactValue = {
    ...shared,
    description: `${input.description} (building)`,
    kind: "section_1250",
    grossSalesPrice: toCents(price - landPrice),
    costOrOtherBasis: buildingCost,
    expenseOfSale: toCents(total(answers.sellingExpenses) - landExpenses),
    depreciationAllowed: answers.depreciation,
    californiaDepreciationAllowed: split.californiaDepreciation,
  };
  const land: BusinessPropertySaleFactValue = {
    ...shared,
    description: `${input.description} (land)`,
    kind: "land",
    grossSalesPrice: landPrice,
    costOrOtherBasis: landCost,
    expenseOfSale: landExpenses,
  };
  const [buildingKey, landKey] = businessPropertyKeys(saleId);
  const category = BUSINESS_PROPERTY;
  return [
    ...(buildingValue > 0 ? [{ category, key: buildingKey, value: building }] : []),
    ...(landValue > 0 ? [{ category, key: landKey, value: land }] : []),
  ];
}

const businessPropertyKeys = (saleId: string): [string, string] => [
  makeBusinessPropertySaleFactKey(`${saleId}-building`),
  makeBusinessPropertySaleFactKey(`${saleId}-land`),
];

/* The newest row of each key: facts are append-only, newest first. */
function currentFacts(rows: readonly TaxFactRow[]): TaxFactRow[] {
  const seen = new Set<string>();
  return rows.filter((row) => !seen.has(row.key) && seen.add(row.key));
}

interface SaleOnReturn {
  saleId: string;
  category: string;
  key: string;
  dateSold: string | undefined;
}

const slugOf = (key: string) => key.split(".")[1] ?? "";

/* Each real estate sale on the return: its fact, the saleId it was recorded under, and the closing date. */
function salesOnReturn(facts: readonly TaxFactRow[]): SaleOnReturn[] {
  const realEstate = getRealEstateSaleFacts(facts).map(({ key, value }) => ({
    saleId: slugOf(key),
    category: REAL_ESTATE,
    key,
    dateSold: isoOfSaleDate((value as Partial<RealEstateSaleFactValue> | null)?.dateSold),
  }));
  const business = readBusinessPropertySaleFacts(facts)
    .sales.filter(({ value }) => value.kind === "section_1250" || value.kind === "land")
    .map(({ key, value }) => ({
      saleId: slugOf(key).replace(/-(building|land)$/, ""),
      category: BUSINESS_PROPERTY,
      key,
      dateSold: value.dateSold,
    }));
  return [...realEstate, ...business];
}

/*
 * The facts of one sale. A second answer about a sale lands on the same keys;
 * when what the property was changes, the facts of the earlier answer are taken
 * back ({ replacedBy }).
 */
export function realEstateSaleRecord(
  input: RealEstateSaleInput,
  rows: readonly TaxFactRow[],
): SaleRecord {
  const { year, form1099SKey } = input;
  if (!input.dateSold.startsWith(`${year}-`)) {
    refuse(`The closing date is ${input.dateSold}: this sale is not on the ${year} return.`);
  }
  const facts = currentFacts(rows);
  const sales = salesOnReturn(facts);
  const saleId =
    input.saleId ||
    (form1099SKey ? saleIdOfForm(form1099SKey) : slugify(input.description.split(",")[0] ?? "")) ||
    "property";
  const ofThisSale = sales.filter((sale) => sale.saleId === saleId);
  const sameDay = sales.find(({ dateSold }) => dateSold === input.dateSold);
  if (ofThisSale.length === 0 && sameDay !== undefined && input.differentProperty !== true) {
    refuse(
      `A sale with the same closing date is already recorded as saleId ${sameDay.saleId}: pass that saleId to correct it, or differentProperty true when the user says that this is a different property.`,
    );
  }
  const record = saleFacts(input, saleId, formsOf(input, facts));
  const factKeys = record.rows.map(({ key }) => key);
  const replaced = ofThisSale
    .filter(({ key }) => !factKeys.includes(key))
    .map(({ category, key }) => ({ category, key, value: { replacedBy: factKeys[0] } }));
  return { ...record, saleId, factKeys, rows: [...record.rows, ...replaced] };
}

function saleFacts(input: RealEstateSaleInput, saleId: string, forms: Form1099SFactValue[]) {
  if (input.notSupported !== undefined) {
    const value = {
      description: input.description,
      dateSold: printedDate(input.dateSold),
      ...namedForms(input),
      rentalId: input.rentalId,
      notSupported: input.notSupported,
    } satisfies UnsupportedRealEstateSale;
    if (!isUnsupportedRealEstateSale(value)) refuse("The sale's date or address cannot be right.");
    const rows = [{ category: REAL_ESTATE, key: makeRealEstateSaleFactKey(saleId), value }];
    return { rows, sourceNote: input.sourceNote };
  }
  const answers = figuredAnswers(input);
  const price = priceOf(input, forms);
  const { cost, note } = costOf(answers);
  return {
    rows: isBusinessUse(answers.use)
      ? businessPropertyRows(input, saleId, answers, price)
      : realEstateRows(input, saleId, answers),
    sourceNote: `${input.sourceNote} (${note})`,
    adjustedBasis: toCents(cost - answers.depreciation),
    totalSellingExpenses: total(answers.sellingExpenses),
  };
}

export const recordRealEstateSale = createTool({
  id: "record-real-estate-sale",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Record the sale of one property from the user's answers: a home, a second home, land, a rental or business real estate. Call once per sale; to correct it, call again with every field and the saleId. Give each cost as its own item: the tool adds them up. Read the totals it returns back to the user.",
  inputSchema: realEstateSaleInput,
  outputSchema: z.object({
    saleId: z.string(),
    factKeys: z.array(z.string()),
    adjustedBasis: z.number().optional(),
    totalSellingExpenses: z.number().optional(),
  }),
  execute: async (input, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const { year } = input;
    const existing = await listFacts(scope, { taxYear: year, limit: 2000 });
    const { rows, sourceNote, ...result } = realEstateSaleRecord(input, existing);
    await recordFacts(
      scope,
      rows.map((row) => ({
        ...row,
        id: crypto.randomUUID(),
        userId,
        filingId,
        taxYear: year,
        sourceNote,
      })),
    );
    return result;
  },
});
