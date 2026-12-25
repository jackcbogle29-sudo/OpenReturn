import { createTool } from "@mastra/core/tools";
import {
  INHERITED,
  isRealEstateSale,
  isUnsupportedRealEstateSale,
  makeRealEstateSaleFactKey,
  type BusinessPropertySaleFactValue,
  type Form1099SFactValue,
  type TaxFactRow,
  type UnsupportedRealEstateSale,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listFacts, newestFacts, recordPlannedFacts } from "../../db/taxFacts";
import { loadScenarioInputs } from "../../loadScenario";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import { factRow } from "../ingest/ingestShared";
import {
  basisOf,
  checkLateSpouse,
  missingAboutLateSpouse,
  total,
  type SaleBasis,
} from "./realEstateSaleBasis";
import { checkGainOrLoss, checkProperty, formsOf, priceOf, toCents } from "./realEstateSaleChecks";
import {
  BUSINESS_PROPERTY,
  REAL_ESTATE,
  businessPropertyKeys,
  refuse,
  saleIdOf,
  salesOnReturn,
} from "./realEstateSaleIdentity";
import { saleOutcome } from "./realEstateSaleOutcome";
import { realEstateSaleInput, type RealEstateSaleInput } from "./realEstateSaleSchema";

type Row = Pick<TaxFactRow, "category" | "key" | "value">;

export interface SaleRecord {
  saleId: string;
  /* The sale's facts first, then the facts of an earlier answer that they replace. */
  rows: Row[];
  factKeys: string[];
  sourceNote: string;
  adjustedBasis?: number;
  totalSellingExpenses?: number;
  /* The form also holds the price of a property whose sale is not recorded yet. */
  otherPropertyToRecord: boolean;
}

/* YYYY-MM-DD as the real estate sale fact holds it: MM/DD/YYYY. */
function printedDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return `${month}/${day}/${year}`;
}

const NEEDED = [
  "use",
  "buyer",
  "howAcquired",
  "startingBasis",
  "ownedWithLateSpouse",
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
> &
  Pick<RealEstateSaleInput, "lateSpouse">;

const isBusinessUse = (use: RealEstateSaleInput["use"]) => use === "rental" || use === "business";

/* The answers that a sale the return figures needs; 0, false and an empty list are answers. */
function figuredAnswers(input: RealEstateSaleInput): Figured {
  const { use, howAcquired, dateSold } = input;
  /* An inherited rental gives the date of death too, for its losses of earlier years (ownerDiedOn). */
  const isDated =
    use !== "rental" || input.lateSpouse !== undefined || input.dateAcquired !== undefined;
  const dateAcquired = howAcquired === "inherited" && isDated ? INHERITED : input.dateAcquired;
  const answers = { ...input, dateAcquired };
  const isPersonal = use === "main_home" || use === "personal";
  const wasRented = !isBusinessUse(use) && (input.depreciation ?? 0) > 0;
  const needed = [
    ...NEEDED,
    "dateAcquired" as const,
    ...(use === "main_home" ? (["mainHome"] as const) : []),
    ...(isBusinessUse(use) ? (["rentalOrBusiness"] as const) : []),
    ...(use !== undefined && !isPersonal ? (["personalUseBefore"] as const) : []),
    ...(wasRented ? (["rentalLossesNotAllowed"] as const) : []),
  ];
  const missing = [
    ...needed.filter((name) => answers[name] === undefined),
    ...missingAboutLateSpouse(input),
  ];
  if (missing.length > 0) refuse(`The sale still needs: ${missing.join(", ")}.`);
  if (input.dateAcquired !== undefined && input.dateAcquired > dateSold) {
    refuse(
      `dateAcquired ${input.dateAcquired} is after the sale, ${dateSold}: ask for the right date.`,
    );
  }
  checkLateSpouse(input);
  return answers as Figured;
}

const namedForms = ({ form1099SKey, secondForm1099SKey }: RealEstateSaleInput) => ({
  form1099SKey,
  secondForm1099SKey,
});

/* Whose the rest of the form's gross proceeds is: an owner's who is not on this return, or another property's. */
const restOfForm = ({ formAlsoCovers }: RealEstateSaleInput) => ({
  otherOwner: formAlsoCovers === undefined ? undefined : formAlsoCovers === "another_owner",
});

/* A home, a second home or an investment: one real_estate_sale fact. */
function realEstateRows(
  input: RealEstateSaleInput,
  saleId: string,
  answers: Figured,
  { adjustedBasis, depreciation, depreciationBeforeMay1997 }: SaleBasis,
): Row[] {
  const { use, mainHome, howAcquired } = answers;
  const value = {
    description: input.description,
    dateAcquired:
      answers.dateAcquired === INHERITED ? INHERITED : printedDate(answers.dateAcquired),
    dateSold: printedDate(input.dateSold),
    ...namedForms(input),
    ...restOfForm(input),
    grossProceeds: input.sellersPrice,
    buyersTax: input.buyersPartOfTax,
    basis: adjustedBasis,
    sellingExpenses: total(answers.sellingExpenses),
    use,
    ...(use === "main_home"
      ? {
          mainHome: {
            ...mainHome,
            depreciationAfterMay1997: depreciation,
            depreciationBeforeMay1997: depreciationBeforeMay1997 || undefined,
            gift: howAcquired === "gift" ? true : undefined,
          },
        }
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
function landParts(answers: Figured, { cost, landCost, depreciation }: SaleBasis, price: number) {
  const { landValue, buildingValue } = answers.rentalOrBusiness;
  if (landValue + buildingValue <= 0) refuse("landValue and buildingValue are both 0.");
  if ((landValue === 0) !== (landCost === 0)) {
    refuse("landCost and landValue go together: both are 0 when no land came with the property.");
  }
  const buildingCost = toCents(cost - landCost);
  if (buildingCost < depreciation || (buildingValue === 0 && buildingCost > 0)) {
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
  basis: SaleBasis,
  price: number,
): Row[] {
  const { landValue, buildingValue, partOfHome } = answers.rentalOrBusiness;
  const { buildingCost, landPrice, landExpenses } = landParts(answers, basis, price);
  const shared = {
    dateAcquired: answers.dateAcquired,
    dateSold: input.dateSold,
    ...namedForms(input),
    ...restOfForm(input),
    ...propertyOnReturn(input),
    /* Losses carried from earlier years end with an owner who died: the engine says when (rentals/lateOwner.ts). */
    ownerDiedOn:
      answers.howAcquired === "inherited" ? input.dateAcquired : answers.lateSpouse?.diedOn,
    partOfHome,
  };
  const building: BusinessPropertySaleFactValue = {
    ...shared,
    description: `${input.description} (building)`,
    kind: "section_1250",
    grossSalesPrice: toCents(price - landPrice),
    costOrOtherBasis: buildingCost,
    expenseOfSale: toCents(total(answers.sellingExpenses) - landExpenses),
    depreciationAllowed: basis.depreciation,
    californiaDepreciationAllowed: basis.californiaDepreciation,
  };
  const land: BusinessPropertySaleFactValue = {
    ...shared,
    description: `${input.description} (land)`,
    kind: "land",
    grossSalesPrice: landPrice,
    costOrOtherBasis: basis.landCost,
    expenseOfSale: landExpenses,
  };
  const [buildingKey, landKey] = businessPropertyKeys(saleId);
  const category = BUSINESS_PROPERTY;
  return [
    ...(buildingValue > 0 ? [{ category, key: buildingKey, value: building }] : []),
    ...(landValue > 0 ? [{ category, key: landKey, value: land }] : []),
  ];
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
  const facts = newestFacts(rows);
  const sales = salesOnReturn(facts);
  /* The rows are the newest first, so a sale's last answers come before the ones they replaced. */
  const saleId = saleIdOf(input, sales, salesOnReturn(rows));
  const ofThisSale = sales.filter((sale) => sale.saleId === saleId);
  checkProperty(input, facts);
  const record = saleFacts(input, saleId, formsOf(input, facts));
  const factKeys = record.rows.map(({ key }) => key);
  const replaced = ofThisSale
    .filter(({ key }) => !factKeys.includes(key))
    .map(({ category, key }) => ({ category, key, value: { replacedBy: factKeys[0] } }));
  const isShared = sales.some(
    (sale) => sale.saleId !== saleId && sale.forms.includes(form1099SKey ?? ""),
  );
  return {
    ...record,
    saleId,
    factKeys,
    rows: [...record.rows, ...replaced],
    otherPropertyToRecord: input.formAlsoCovers === "another_property" && !isShared,
  };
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
  const basis = basisOf(answers);
  const { adjustedBasis, note } = basis;
  const totalSellingExpenses = total(answers.sellingExpenses);
  checkGainOrLoss(input, toCents(price - totalSellingExpenses - adjustedBasis));
  return {
    rows: isBusinessUse(answers.use)
      ? businessPropertyRows(input, saleId, answers, basis, price)
      : realEstateRows(input, saleId, answers, basis),
    sourceNote: `${input.sourceNote} (${note})`,
    adjustedBasis,
    totalSellingExpenses,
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
    stillNeeded: z
      .array(z.string())
      .describe(
        "What the return still waits for about its real estate sales: ask the user, then call again with every field",
      ),
    needsCpa: z
      .array(z.string())
      .describe(
        "What the real estate sales make the return unable to figure: tell the user in one sentence, and that a CPA must finish it",
      ),
  }),
  execute: async (input, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const { year } = input;
    /* Cade can record two sales in one turn, and the second must see the first. */
    const { record } = await recordPlannedFacts(scope, async () => {
      const recorded = await listFacts(scope, { taxYear: year, limit: null });
      const { rows, sourceNote, ...record } = realEstateSaleRecord(input, recorded);
      const ctx = { scope, userId, filingId, year, sourceNote };
      /*
       * Repeating the same answers must keep the California allocation already
       * confirmed for this sale (Schedule CA 540NR).
       */
      const changed = rows.filter(({ category, key, value }) => {
        const last = recorded.find((row) => row.key === key);
        return last?.category !== category || JSON.stringify(last.value) !== JSON.stringify(value);
      });
      return { record, facts: changed.map((row) => factRow(ctx, row)) };
    });
    const { otherPropertyToRecord, ...result } = record;
    const inputs = await loadScenarioInputs(scope, { id: filingId, taxYear: year });
    const { stillNeeded, needsCpa } = saleOutcome(inputs);
    const otherProperty = otherPropertyToRecord
      ? [
          `The sale of the other property on the form is not recorded: record it with the same form1099SKey${input.secondForm1099SKey === undefined ? "" : " and secondForm1099SKey"}, no saleId, its own address and sellersPrice, formAlsoCovers another_property and differentProperty true.`,
        ]
      : [];
    return { ...result, stillNeeded: [...stillNeeded, ...otherProperty], needsCpa };
  },
});
