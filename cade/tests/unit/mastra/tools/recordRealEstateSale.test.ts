import {
  NO_BUSINESS,
  getRealEstateSaleFacts,
  readBusinessPropertySaleFacts,
} from "@openreturn/engine/facts";
import { loadScenario } from "@openreturn/engine/scenarios";
import { describe, expect, it } from "vitest";
import { saleIdOfForm } from "../../../../src/mastra/tools/entities/realEstateSaleIdentity";
import type { RealEstateSaleInput } from "../../../../src/mastra/tools/entities/realEstateSaleSchema";
import {
  realEstateSaleRecord,
  type SaleRecord,
} from "../../../../src/mastra/tools/entities/recordRealEstateSale";
import {
  BUILDING_KEY,
  FORM_KEY,
  HOME,
  LAND,
  LAND_KEY,
  RENTAL,
  RENTAL_ID,
  SALE_KEY,
  SPOUSE_FORM_KEY,
  after,
  form,
  rentalFact,
} from "./realEstateSaleFixtures";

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
    const record = realEstateSaleRecord(
      { ...HOME, depreciation: 18_000, rentalLossesNotAllowed: false },
      [form()],
    );
    expect(valueOf(record, SALE_KEY)).toMatchObject({
      basis: 240_295.3,
      mainHome: { depreciationAfterMay1997: 18_000 },
    });
    expect(valueOf(record, SALE_KEY)).not.toHaveProperty("depreciation");
  });

  it("takes the depreciation from before May 7, 1997 off a home's basis too", () => {
    const mainHome = {
      ...HOME.mainHome!,
      depreciationBeforeMay1997: 5000,
      ownedFrom: "2019-06-01",
    };
    const gift = { ...HOME, howAcquired: "gift" as const, mainHome };
    const record = realEstateSaleRecord(gift, [form()]);
    expect(record.adjustedBasis).toBe(253_295.3);
    expect(valueOf(record, SALE_KEY)).toMatchObject({
      basis: 253_295.3,
      mainHome: {
        depreciationAfterMay1997: 0,
        depreciationBeforeMay1997: 5000,
        gift: true,
        ownedFrom: "2019-06-01",
      },
    });
  });

  it("writes no holding date for an inherited property", () => {
    const { dateAcquired: _, ...inherited } = { ...LAND, howAcquired: "inherited" as const };
    expect(valueOf(realEstateSaleRecord(inherited, [form()]), SALE_KEY)).toMatchObject({
      dateAcquired: "INHERITED",
    });
  });

  it("records the stated price and the buyer's tax of a part owner", () => {
    const input: RealEstateSaleInput = {
      ...LAND,
      sellersPrice: 300_000,
      formAlsoCovers: "another_owner",
      buyersPartOfTax: 412.5,
    };
    expect(valueOf(realEstateSaleRecord(input, [form()]), SALE_KEY)).toMatchObject({
      grossProceeds: 300_000,
      otherOwner: true,
      buyersTax: 412.5,
    });
  });

  it("says when the form's other property is not recorded yet", () => {
    const first: RealEstateSaleInput = {
      ...LAND,
      sellersPrice: 300_000,
      formAlsoCovers: "another_property",
    };
    const land = realEstateSaleRecord(first, [form()]);
    expect(land.otherPropertyToRecord).toBe(true);
    expect(valueOf(land, SALE_KEY)).toMatchObject({ otherOwner: false });
    const second = { ...first, sellersPrice: 300_000.5, saleId: "lot-2", differentProperty: true };
    const lot = realEstateSaleRecord(second, after(land, [form()]));
    expect(lot.otherPropertyToRecord).toBe(false);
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
    const record = realEstateSaleRecord(RENTAL, [form(), rentalFact()]);
    expect(record.factKeys).toEqual([BUILDING_KEY, LAND_KEY]);
    expect(record.adjustedBasis).toBe(198_295.3);
    const { sales, malformedKeys } = readBusinessPropertySaleFacts(after(record, [form()]));
    expect(malformedKeys).toEqual([]);
    expect(sales.map(({ value }) => value)).toMatchObject([
      {
        kind: "section_1250",
        rentalId: RENTAL_ID,
        form1099SKey: FORM_KEY,
        dateAcquired: "2015-03-01",
        grossSalesPrice: 400_000.33,
        costOrOtherBasis: 200_000,
        expenseOfSale: 21_000.5,
        depreciationAllowed: 60_000,
      },
      {
        kind: "land",
        rentalId: RENTAL_ID,
        form1099SKey: FORM_KEY,
        grossSalesPrice: 200_000.17,
        costOrOtherBasis: 58_295.3,
        expenseOfSale: 10_500.25,
      },
    ]);
  });

  it("writes one fact for a property with no land", () => {
    const rentalOrBusiness = { landCost: 0, landValue: 0, buildingValue: 1 };
    const record = realEstateSaleRecord({ ...RENTAL, rentalOrBusiness }, [form(), rentalFact()]);
    expect(record.factKeys).toEqual([BUILDING_KEY]);
    expect(valueOf(record, BUILDING_KEY)).toMatchObject({ grossSalesPrice: 600_000.5 });
  });

  it("keeps California's depreciation, and whether a business's property was part of the home", () => {
    const { rentalId: _id, ...property } = RENTAL;
    const parts = RENTAL.rentalOrBusiness!;
    const input: RealEstateSaleInput = {
      ...property,
      use: "business",
      businessId: NO_BUSINESS,
      rentalOrBusiness: { ...parts, californiaDepreciation: 55_000, partOfHome: true },
    };
    const record = realEstateSaleRecord(input, [form()]);
    const itsBusiness = { businessId: NO_BUSINESS, partOfHome: true };
    expect(valueOf(record, BUILDING_KEY)).toMatchObject({
      ...itsBusiness,
      depreciationAllowed: 60_000,
      californiaDepreciationAllowed: 55_000,
    });
    expect(valueOf(record, LAND_KEY)).toMatchObject(itsBusiness);
  });

  it("adds the two forms of a couple", () => {
    const facts = [form(), form(SPOUSE_FORM_KEY, { box2: 300_000, owner: "spouse" }), rentalFact()];
    const input = { ...RENTAL, secondForm1099SKey: SPOUSE_FORM_KEY };
    const { sales } = readBusinessPropertySaleFacts(
      after(realEstateSaleRecord(input, facts), facts),
    );
    expect(sales.map(({ value }) => value.grossSalesPrice)).toEqual([600_000.33, 300_000.17]);
  });
});

it("corrects a sale on its own keys, and takes back the facts of another use", () => {
  const before = [form(), rentalFact()];
  const saleId = saleIdOfForm(FORM_KEY);
  const land = after(realEstateSaleRecord(LAND, before), before);
  const asRental = realEstateSaleRecord({ ...RENTAL, saleId }, land);
  expect(asRental.factKeys).toEqual([BUILDING_KEY, LAND_KEY]);
  expect(valueOf(asRental, SALE_KEY)).toEqual({ replacedBy: BUILDING_KEY });

  const rental = after(asRental, land);
  const again = realEstateSaleRecord({ ...LAND, saleId, startingBasis: 1 }, rental);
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
      rentalId: RENTAL_ID,
    },
    [form(), rentalFact()],
  );
  expect(record.rows).toMatchObject([
    { key: SALE_KEY, value: { notSupported: "exchange", rentalId: RENTAL_ID } },
  ]);
  expect(record).not.toHaveProperty("adjustedBasis");
});
