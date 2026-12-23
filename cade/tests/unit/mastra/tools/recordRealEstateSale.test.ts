import {
  getRealEstateSaleFacts,
  makeBusinessPropertySaleFactKey,
  makeForm1099SFactKey,
  makeRealEstateSaleFactKey,
  readBusinessPropertySaleFacts,
  type Form1099SFactValue,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { loadScenario } from "@openreturn/engine/scenarios";
import { describe, expect, it } from "vitest";
import type { RealEstateSaleInput } from "../../../../src/mastra/tools/entities/realEstateSaleSchema";
import {
  realEstateSaleRecord,
  type SaleRecord,
} from "../../../../src/mastra/tools/entities/recordRealEstateSale";
import { saleIdOfForm } from "../../../../src/mastra/tools/ingest/ingest1099S";

const FORM_KEY = makeForm1099SFactKey("juniper-title-co", "2025-05-14-88-alder-ct");
const SPOUSE_FORM_KEY = makeForm1099SFactKey("juniper-title-co", "2025-05-14-88-alder-ct-spouse");

const row = (category: string, key: string, value: unknown): TaxFactRow => ({
  id: key,
  userId: "someone",
  taxYear: 2025,
  category,
  key,
  value,
  sourceNote: "",
  createdAt: "2026-02-01T00:00:00Z",
});
const FORM: Form1099SFactValue = {
  filerName: "Juniper Title Co",
  box1: "2025-05-14",
  box2: 600_000.5,
};
const form = (key = FORM_KEY, value: Partial<Form1099SFactValue> = {}) =>
  row("other", key, { ...FORM, ...value });

const LAND: RealEstateSaleInput = {
  year: 2025,
  form1099SKey: FORM_KEY,
  description: "88 Alder Ct, Fresno, CA",
  use: "investment",
  dateAcquired: "2015-03-01",
  dateSold: "2025-05-14",
  startingBasis: 250_000,
  buyingCosts: [
    { what: "title insurance", amount: 1200.1 },
    { what: "recording", amount: 95.2 },
  ],
  improvements: [{ what: "fence", amount: 8000 }],
  basisReductions: [{ what: "insurance payment", amount: 1000 }],
  sellingExpenses: [
    { what: "commission", amount: 30_000 },
    { what: "escrow", amount: 1500.75 },
  ],
  depreciation: 0,
  sourceNote: "Stated by the user",
};
const HOME: RealEstateSaleInput = {
  ...LAND,
  use: "main_home",
  mainHome: {
    ownershipTestMet: true,
    useTestMet: true,
    excludedGainOnAnotherHomeWithinTwoYears: false,
    nonqualifiedUseAfter2008: false,
  },
};
const RENTAL: RealEstateSaleInput = {
  ...LAND,
  use: "rental",
  depreciation: 60_000,
  rentalId: "88-alder-ct",
  rentalOrBusiness: { landCost: 58_295.3, landValue: 100_000, buildingValue: 200_000 },
};

const SALE_KEY = makeRealEstateSaleFactKey(saleIdOfForm(FORM_KEY));
const BUILDING_KEY = makeBusinessPropertySaleFactKey(`${saleIdOfForm(FORM_KEY)}-building`);
const LAND_KEY = makeBusinessPropertySaleFactKey(`${saleIdOfForm(FORM_KEY)}-land`);

/* The facts after a call: its rows are newer than the ones before. */
const after = (record: SaleRecord, before: TaxFactRow[]) => [
  ...record.rows.map(({ category, key, value }) => row(category, key, value)),
  ...before,
];
const valueOf = (record: SaleRecord, key: string) =>
  record.rows.find((each) => each.key === key)?.value;

describe("a home, a second home or land", () => {
  it("adds up the costs to the cent and keeps each one in the note", () => {
    const record = realEstateSaleRecord(LAND, [form()]);
    expect(record).toMatchObject({
      saleId: saleIdOfForm(FORM_KEY),
      factKeys: [SALE_KEY],
      adjustedBasis: 258_295.3,
      totalSellingExpenses: 31_500.75,
    });
    expect(record.rows).toHaveLength(1);
    expect(valueOf(record, SALE_KEY)).toMatchObject({
      dateAcquired: "03/01/2015",
      dateSold: "05/14/2025",
      form1099SKey: FORM_KEY,
      basis: 258_295.3,
      sellingExpenses: 31_500.75,
      use: "investment",
      depreciation: 0,
    });
    expect(record.sourceNote).toContain("title insurance 1200.1, recording 95.2");
    expect(getRealEstateSaleFacts(after(record, [form()]))).toHaveLength(1);
  });

  it("takes depreciation off the basis, and gives a main home's to the exclusion", () => {
    const record = realEstateSaleRecord({ ...HOME, depreciation: 18_000 }, [form()]);
    expect(valueOf(record, SALE_KEY)).toMatchObject({
      basis: 240_295.3,
      mainHome: { depreciationAfterMay1997: 18_000 },
    });
    expect(valueOf(record, SALE_KEY)).not.toHaveProperty("depreciation");
  });

  it("writes no holding date for an inherited property", () => {
    const { dateAcquired: _, ...inherited } = { ...LAND, inherited: true };
    expect(valueOf(realEstateSaleRecord(inherited, [form()]), SALE_KEY)).toMatchObject({
      dateAcquired: "INHERITED",
    });
  });

  it("records the stated price and the buyer's tax of a part owner", () => {
    const input = { ...LAND, sellersPrice: 300_000, buyersPartOfTax: 412.5 };
    expect(valueOf(realEstateSaleRecord(input, [form()]), SALE_KEY)).toMatchObject({
      grossProceeds: 300_000,
      buyersTax: 412.5,
    });
  });

  it("records what daerid's facts.ts holds for the home", async () => {
    const { facts } = await loadScenario("daerid");
    const sale = facts.find((fact) => fact.key.startsWith("real_estate_sale."));
    const formKey = facts.find((fact) => fact.key.startsWith("payer.lakeshore"))?.key;
    const record = realEstateSaleRecord(
      {
        ...HOME,
        form1099SKey: formKey,
        description: "4417 Fremont Ave N, Seattle, WA",
        dateAcquired: "2014-06-16",
        dateSold: "2025-07-18",
        startingBasis: 780_000,
        buyingCosts: [],
        improvements: [{ what: "roof and kitchen", amount: 95_000 }],
        basisReductions: [],
        sellingExpenses: [{ what: "commissions, excise tax and escrow", amount: 98_400 }],
        mainHome: {
          ...HOME.mainHome!,
          spouseUseTestMet: true,
          spouseExcludedGainOnAnotherHomeWithinTwoYears: false,
        },
      },
      facts.filter((fact) => fact.key !== sale?.key),
    );
    expect(record.factKeys).toEqual([sale?.key]);
    expect(record.rows[0]).toMatchObject({ category: sale?.category, value: sale?.value });
  });
});

describe("a rental or a business property", () => {
  it("splits the price, the cost and the expenses into the building and the land", () => {
    const record = realEstateSaleRecord(RENTAL, [form()]);
    expect(record.factKeys).toEqual([BUILDING_KEY, LAND_KEY]);
    expect(record.adjustedBasis).toBe(198_295.3);
    const { sales, malformedKeys } = readBusinessPropertySaleFacts(after(record, [form()]));
    expect(malformedKeys).toEqual([]);
    expect(sales.map(({ value }) => value)).toMatchObject([
      {
        kind: "section_1250",
        rentalId: "88-alder-ct",
        form1099SKey: FORM_KEY,
        dateAcquired: "2015-03-01",
        grossSalesPrice: 400_000.33,
        costOrOtherBasis: 200_000,
        expenseOfSale: 21_000.5,
        depreciationAllowed: 60_000,
      },
      {
        kind: "land",
        rentalId: "88-alder-ct",
        form1099SKey: FORM_KEY,
        grossSalesPrice: 200_000.17,
        costOrOtherBasis: 58_295.3,
        expenseOfSale: 10_500.25,
      },
    ]);
  });

  it("writes one fact for a property with no land", () => {
    const rentalOrBusiness = { landCost: 0, landValue: 0, buildingValue: 1 };
    const record = realEstateSaleRecord({ ...RENTAL, rentalOrBusiness }, [form()]);
    expect(record.factKeys).toEqual([BUILDING_KEY]);
    expect(valueOf(record, BUILDING_KEY)).toMatchObject({ grossSalesPrice: 600_000.5 });
  });

  it("adds the two forms of a couple", () => {
    const forms = [form(), form(SPOUSE_FORM_KEY)];
    const input = { ...RENTAL, secondForm1099SKey: SPOUSE_FORM_KEY };
    const { sales } = readBusinessPropertySaleFacts(
      after(realEstateSaleRecord(input, forms), forms),
    );
    expect(sales.map(({ value }) => value.grossSalesPrice)).toEqual([800_000.67, 400_000.33]);
  });
});

it("corrects a sale on its own keys, and takes back the facts of another use", () => {
  const land = after(realEstateSaleRecord(LAND, [form()]), [form()]);
  const asRental = realEstateSaleRecord(RENTAL, land);
  expect(asRental.factKeys).toEqual([BUILDING_KEY, LAND_KEY]);
  expect(valueOf(asRental, SALE_KEY)).toEqual({ replacedBy: BUILDING_KEY });

  const rental = after(asRental, land);
  const again = realEstateSaleRecord({ ...LAND, startingBasis: 1 }, rental);
  expect(again.factKeys).toEqual([SALE_KEY]);
  expect(valueOf(again, BUILDING_KEY)).toEqual({ replacedBy: SALE_KEY });
  expect(valueOf(again, LAND_KEY)).toEqual({ replacedBy: SALE_KEY });
});

it("records a sale it cannot figure with its reason and its rental", () => {
  const { year, form1099SKey, description, dateSold, sourceNote } = LAND;
  const record = realEstateSaleRecord(
    {
      year,
      form1099SKey,
      description,
      dateSold,
      sourceNote,
      notSupported: "exchange",
      rentalId: "88-alder-ct",
    },
    [form()],
  );
  expect(record.rows).toMatchObject([
    { key: SALE_KEY, value: { notSupported: "exchange", rentalId: "88-alder-ct" } },
  ]);
  expect(record).not.toHaveProperty("adjustedBasis");
});

describe("it records nothing", () => {
  const { form1099SKey: _form, ...noForm } = LAND;
  const { startingBasis: _basis, dateAcquired: _date, ...incomplete } = LAND;
  const { mainHome: _home, ...noAnswers } = HOME;
  it.each<[string, RealEstateSaleInput, Partial<Form1099SFactValue>, RegExp]>([
    ["closed in another year", { ...LAND, dateSold: "2024-12-30" }, {}, /not on the 2025 return/],
    ["an answer is missing", incomplete, {}, /needs: startingBasis, dateAcquired\./],
    ["a home has no exclusion answers", noAnswers, {}, /needs: mainHome\./],
    ["there is no price", noForm, {}, /sellersPrice/],
    ["part of the price is property", LAND, { box4: true }, /property or services/],
    ["the form is not recorded", { ...LAND, form1099SKey: SPOUSE_FORM_KEY }, {}, /ingest it first/],
    ["the depreciation is over the cost", { ...LAND, depreciation: 300_000 }, {}, /more than/],
    ["a rental has no rentalId", { ...RENTAL, rentalId: undefined }, {}, /its rentalId/],
    ["a rental names a business", { ...RENTAL, businessId: "none" }, {}, /its rentalId/],
    ["a business has no businessId", { ...RENTAL, use: "business" }, {}, /its businessId/],
    [
      "the land has a value and no cost",
      { ...RENTAL, rentalOrBusiness: { landCost: 0, landValue: 1, buildingValue: 1 } },
      {},
      /go together/,
    ],
    [
      "the land cost more than the property",
      { ...RENTAL, rentalOrBusiness: { landCost: 250_000, landValue: 1, buildingValue: 1 } },
      {},
      /does not fit/,
    ],
    [
      "nonqualified use has no dates",
      { ...HOME, mainHome: { ...HOME.mainHome!, nonqualifiedUse: [] } },
      {},
      /nonqualifiedUse/,
    ],
  ])("when %s", (_, input, printed, reason) => {
    expect(() => realEstateSaleRecord(input, [form(FORM_KEY, printed)])).toThrow(reason);
  });

  it("when another sale closed the same day, until the user says it is another property", () => {
    const facts = after(realEstateSaleRecord(LAND, [form()]), [form()]);
    const second = { ...noForm, description: "90 Alder Ct", sellersPrice: 300_000 };
    expect(() => realEstateSaleRecord(second, facts)).toThrow(`saleId ${saleIdOfForm(FORM_KEY)}`);
    const { saleId } = realEstateSaleRecord({ ...second, differentProperty: true }, facts);
    expect(saleId).toBe("90-alder-ct");
    // The form that came after a sale was recorded without one.
    const later = realEstateSaleRecord({ ...LAND, saleId }, [form()]);
    expect(later.factKeys).toEqual([makeRealEstateSaleFactKey("90-alder-ct")]);
  });
});
