/*
 * Business property sales with an answer that cannot be right (4797/saleAmount.ts):
 * Form 4797 is a gap with the reason, and it asks for the sale again.
 */

import { describe, expect, it } from "vitest";
import {
  makeBusinessPropertySaleFactKey,
  makeForm1099SFactKey,
  makeInstallmentSaleFactKey,
  makeRealEstateSaleFactKey,
  makeRentalFactKey,
  type BusinessPropertySaleFactValue,
} from "../../../../src/facts/index.js";
import { resolve4797Info } from "../../../../src/federal/4797/resolveInfo.js";
import { realEstateSaleWaits } from "../../../../src/federal/schedule-d/realEstateWaits.js";
import { makeResolverInputs } from "../../../../src/resolverInputs.js";

type Fact = { category: string; key: string; value: unknown };
type Change = Partial<BusinessPropertySaleFactValue>;

const FORM = makeForm1099SFactKey("lakeshore", "birch");
const BUILDING = makeBusinessPropertySaleFactKey("birch-building");
const LAND = makeBusinessPropertySaleFactKey("birch-land");

const rental: Fact = {
  category: "rental",
  key: makeRentalFactKey("birch"),
  value: { propertyType: "single_family", disposedOfEntirely: true },
};
const form = (box2: number): Fact => ({
  category: "other",
  key: FORM,
  value: { filerName: "Lakeshore Escrow", box1: "2025-06-30", box2 },
});
const sale = (key: string, kind: "section_1250" | "land", change: Change = {}): Fact => ({
  category: "other",
  key,
  value: {
    description: key === LAND ? "9 Birch Ln (land)" : "9 Birch Ln (building)",
    kind,
    dateAcquired: "2012-03-10",
    dateSold: "2025-06-30",
    costOrOtherBasis: 240000,
    rentalId: "birch",
    form1099SKey: FORM,
    ...change,
  } satisfies BusinessPropertySaleFactValue,
});
const building = (change: Change) => sale(BUILDING, "section_1250", change);
const land = (change: Change) => sale(LAND, "land", change);

function form4797(facts: Fact[]) {
  const info = resolve4797Info(makeResolverInputs({ facts, decisions: [] }));
  return { asks: info.missingInputs?.["form-4797"] ?? [], gap: info.form4797Gap };
}

describe("a sale's dates", () => {
  it.each([
    ["which is not in 2025", { dateSold: "2024-08-08" }],
    ["is after the date of the sale", { dateAcquired: "2025-07-01" }],
  ])("a sale %s is a gap that asks for the sale", (words, dates) => {
    const facts = [rental, form(400000), building(dates)];
    expect(form4797(facts).gap).toContain(words);
    expect(form4797(facts).asks).toContain(BUILDING);
    expect(realEstateSaleWaits(facts, false)).toEqual([
      { key: BUILDING, reason: expect.stringContaining(words) },
    ]);
  });

  it("a sale on the day it was acquired is no wrong date", () => {
    const facts = [rental, form(400000), building({ dateAcquired: "2025-06-30" })];
    expect(form4797(facts).gap).toBeUndefined();
    expect(form4797(facts).asks).not.toContain(BUILDING);
  });
});

/* irs-4797-inst-2025::sec::depreciable-property-and-other-property::b01: the amount realized is split between the properties. */
describe("a Form 1099-S that several sales share", () => {
  const parts = [building({ grossSalesPrice: 325000 }), land({ grossSalesPrice: 175000 })];

  it("prices that add to less than box 2: the later sale is asked again", () => {
    const { asks, gap } = form4797([rental, form(700000), ...parts]);
    expect(gap).toContain("$200,000 less than its box 2");
    expect(asks).toEqual([LAND]);
    expect(form4797([rental, form(500000), ...parts]).gap).toBeUndefined();
  });

  it("the building is asked again when the rest of the form is an installment sale", () => {
    const lot: Fact = {
      category: "capital_gains",
      key: makeInstallmentSaleFactKey("lot"),
      value: { description: "Lot 2", sellingPrice: 175000, form1099SKey: FORM },
    };
    expect(form4797([rental, form(700000), parts[0], lot]).asks).toContain(BUILDING);
  });

  it("another owner has the rest", () => {
    const owned = [building({ grossSalesPrice: 325000, otherOwner: true }), parts[1]];
    const { asks, gap } = form4797([rental, form(700000), ...owned]);
    expect(gap).toBeUndefined();
    expect(asks).not.toContain(LAND);
  });

  it("a home on the form takes its price, so the building needs its own", () => {
    const home: Fact = {
      category: "capital_gains",
      key: makeRealEstateSaleFactKey("home"),
      value: {
        description: "9 Birch Ln",
        dateAcquired: "03/10/2012",
        dateSold: "06/30/2025",
        form1099SKey: FORM,
        grossProceeds: 600000,
        basis: 300000,
        use: "personal",
      },
    };
    expect(form4797([rental, form(900000), home, building({})]).gap).toContain(
      "states no price of its own",
    );
  });
});

describe("why a business property sale waits", () => {
  it("names a rental or a business that is not on the return, or lacks an answer", () => {
    const reasonOf = (change: Change) =>
      realEstateSaleWaits([rental, form(400000), building(change)], false).map(
        ({ reason }) => reason,
      );
    expect(reasonOf({})).toEqual([]);
    expect(reasonOf({ rentalId: "oak" })).toEqual([
      "The sale names the rental oak, which is not on the return.",
    ]);
    expect(reasonOf({ rentalId: undefined, businessId: "bakery" })).toEqual([
      "The sale names the business bakery, which is not on the return.",
    ]);
    expect(reasonOf({ costOrOtherBasis: undefined })).toEqual([
      "An answer of the sale is missing or is wrong.",
    ]);
  });
});
