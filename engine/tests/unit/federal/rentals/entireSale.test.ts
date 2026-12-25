/*
 * A rental and its sale ask for each other (rentals/entireSale.ts): a building
 * sold asks whether all of the rental was, and a rental sold whole asks for the
 * sale, so its losses are never released with no gain.
 */

import { describe, expect, it } from "vitest";
import {
  makeBusinessPropertySaleFactKey,
  makeInstallmentSaleFactKey,
  makeLikeKindExchangeFactKey,
  makeRealEstateSaleFactKey,
  makeRentalFactKey,
  type BusinessPropertySaleFactValue,
  type RentalFactValue,
} from "../../../../src/facts/index.js";
import { resolve4797Info } from "../../../../src/federal/4797/resolveInfo.js";
import { resolveScheduleEInfo } from "../../../../src/federal/schedule-e/resolveInfo.js";
import { makeResolverInputs } from "../../../../src/resolverInputs.js";

type Fact = { category: string; key: string; value: unknown };
const BIRCH = makeRentalFactKey("birch");
const ASKED_SALE = makeBusinessPropertySaleFactKey("birch");

const rental = (disposedOfEntirely?: boolean, change: Partial<RentalFactValue> = {}): Fact => ({
  category: "rental",
  key: BIRCH,
  value: { propertyType: "single_family", disposedOfEntirely, ...change },
});
const building = (change: Partial<BusinessPropertySaleFactValue> = {}): Fact => ({
  category: "other",
  key: makeBusinessPropertySaleFactKey("birch-building"),
  value: {
    description: "9 Birch Ln",
    kind: "section_1250",
    dateAcquired: "2012-03-10",
    dateSold: "2025-06-30",
    grossSalesPrice: 400000,
    costOrOtherBasis: 240000,
    rentalId: "birch",
    ...change,
  },
});

const inputs = (facts: Fact[]) => makeResolverInputs({ facts, decisions: [] });
const form4797Asks = (facts: Fact[]) =>
  resolve4797Info(inputs(facts)).missingInputs?.["form-4797"] ?? [];
const scheduleEAsks = (facts: Fact[]) =>
  resolveScheduleEInfo(inputs(facts)).missingInputs?.["schedule-e"] ?? [];

describe("a rental's building or land is sold", () => {
  it("Form 4797 asks whether all of the rental was sold", () => {
    expect(form4797Asks([rental(), building()])).toContain(BIRCH);
    expect(form4797Asks([rental(), building({ kind: "land" })])).toContain(BIRCH);
    expect(form4797Asks([rental(true), building()])).not.toContain(BIRCH);
    expect(form4797Asks([rental(false), building()])).not.toContain(BIRCH);
  });

  it("furniture sold asks nothing about the rental", () => {
    expect(form4797Asks([rental(), building({ kind: "section_1245" })])).not.toContain(BIRCH);
  });
});

describe("a rental sold whole with no sale", () => {
  it("Schedule E asks for the sale, and a sale that names the rental answers it", () => {
    expect(scheduleEAsks([rental(true)])).toContain(ASKED_SALE);
    expect(scheduleEAsks([rental(true), building()])).not.toContain(ASKED_SALE);
    expect(scheduleEAsks([rental(true), building({ rentalId: "oak" })])).toContain(ASKED_SALE);
    expect(scheduleEAsks([rental()])).not.toContain(ASKED_SALE);
  });

  it("an exchange, a sale the engine cannot figure and an installment sale answer it too", () => {
    const others: Fact[] = [
      {
        category: "other",
        key: makeLikeKindExchangeFactKey("birch"),
        value: {
          givenUp: {
            description: "9 Birch Ln",
            dateAcquired: "2012-03-10",
            dateTransferred: "2025-06-30",
            use: "business_or_rental",
            adjustedBasis: 200000,
            rentalId: "birch",
          },
          received: {
            description: "44 Oak Rd",
            dateIdentified: "2025-07-20",
            dateReceived: "2025-09-15",
            fairMarketValue: 580000,
          },
        },
      },
      {
        category: "capital_gains",
        key: makeRealEstateSaleFactKey("birch"),
        value: {
          description: "9 Birch Ln",
          dateSold: "06/30/2025",
          rentalId: "birch",
          notSupported: "foreclosure_or_short_sale",
        },
      },
      {
        category: "capital_gains",
        key: makeInstallmentSaleFactKey("birch"),
        value: {
          description: "9 Birch Ln",
          propertyCode: 4,
          dateAcquired: "2012-03-10",
          dateSold: "2025-06-30",
          use: "business",
          sellingPriceDeterminable: true,
          sellingPrice: 500000,
          costOrOtherBasis: 200000,
          expensesOfSale: 20000,
          paymentsThisYear: 100000,
        },
      },
    ];
    for (const other of others) {
      expect(scheduleEAsks([rental(true), other]), other.key).not.toContain(ASKED_SALE);
    }
  });

  it("an installment sale of an earlier year does not answer it", () => {
    const earlier: Fact = {
      category: "capital_gains",
      key: makeInstallmentSaleFactKey("oak"),
      value: {
        description: "2 Oak Ct",
        propertyCode: 4,
        dateAcquired: "2005-03-10",
        dateSold: "2021-06-30",
        use: "business",
        sellingPriceDeterminable: true,
        sellingPrice: 500000,
        costOrOtherBasis: 200000,
        paymentsThisYear: 50000,
      },
    };
    expect(scheduleEAsks([rental(true), earlier])).toContain(ASKED_SALE);
  });

  it("a royalty interest is not asked about", () => {
    expect(scheduleEAsks([rental(true, { propertyType: "royalties" })])).not.toContain(ASKED_SALE);
  });
});
