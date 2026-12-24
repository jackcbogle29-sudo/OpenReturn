/*
 * The least that Form 8582 line 6 can be, from the facts (8582/magiFloor.ts):
 * wages less 3,000 (a net capital loss), 20 (rounding) and every loss,
 * deduction and adjustment on file.
 */

import { describe, expect, it } from "vitest";
import {
  isK1FactKey,
  isK1HoldingFactKey,
  makeBusinessPropertySaleFactKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeRealEstateSaleFactKey,
  makeRentalFactKey,
  RENTAL_KEYS,
  SECTION_1231_KEYS,
  type BusinessPropertySaleFactValue,
  type K1Box,
  type K1HoldingFactValue,
  type RentalFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { limitContextOf } from "../../../../src/federal/passThrough/receipts.js";
import { makeResolverInputs } from "../../../../src/resolverInputs.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { cadsuaneScenario as base } from "../../../scenarios/synthetic/cadsuane/index.js";

const { row } = scenarioHarness(base);

/* Single, wages of 180,000. */
const own = base.facts.filter(({ key }) => !isK1FactKey(key) && !isK1HoldingFactKey(key));
const START = 180000 - 3000 - 20;

const floorOf = (...facts: TaxFactRow[][]) =>
  limitContextOf(
    makeResolverInputs({ facts: [...own, ...facts.flat()], decisions: base.decisions }),
  ).modifiedAgiFloor;

const k1 = (boxes: K1Box[], answers: K1HoldingFactValue) => [
  row("k1", makePartnershipK1FactKey("teal"), {
    form: "1065",
    entityName: "Teal Harbor LP",
    entityEin: "00-0008206",
    partnerType: "limited",
    boxes,
  }),
  row("k1", makeK1HoldingFactKey("teal"), { owner: "taxpayer", ...answers }),
];

const rental = (more: Partial<RentalFactValue>) => [
  row("rental", makeRentalFactKey("elm-street"), {
    propertyType: "single_family",
    address: { street: "9 Elm Street", city: "Tampa", state: "FL", zip: "33602" },
    fairRentalDays: 365,
    personalUseDays: 0,
    rentsReceived: 10000,
    expenses: { repairs: 25000 },
    activeParticipation: true,
    allInvestmentAtRisk: true,
    priorYearUnallowedLoss: 4000,
    disposedOfEntirely: false,
    qualifiedBusiness: false,
    specifiedService: false,
    ...more,
  }),
];
const professional = (answer: boolean) => [
  row("rental", RENTAL_KEYS.realEstateProfessional, answer),
];

describe("magiFloor", () => {
  it("counts no other income, and takes off an adjustment and a nonpassive K-1 loss", () => {
    expect(floorOf()).toBe(START);
    const works = { materiallyParticipated: true };
    expect(floorOf(k1([{ box: "1", amount: 90000 }], works))).toBe(START);
    expect(floorOf(k1([{ box: "1", amount: -20000 }], works))).toBe(START - 20000);
    expect(floorOf([row("other", "adjustments.student_loan_interest", 2500)])).toBe(START - 2500);
    // A home or land sold: at a loss it is in the 3,000 of a net capital loss, or takes nothing off.
    const home = { costOrOtherBasis: 500000, grossSalesPrice: 450000 };
    expect(floorOf([row("capital_gains", makeRealEstateSaleFactKey("home"), home)])).toBe(START);
  });

  it("leaves a passive loss out, unless the interest is sold and the loss is released", () => {
    const passive = { materiallyParticipated: false, carriedLosses: { passive: 7000 } };
    const loss = [{ box: "1", amount: -20000 }];
    expect(floorOf(k1(loss, passive))).toBe(START);
    const sold = { ...passive, disposedOfEntirely: true, gainOnDisposition: 0 };
    expect(floorOf(k1(loss, sold))).toBe(START - 27000);
  });

  it("does the same for a rental property", () => {
    expect(floorOf(rental({}), professional(false))).toBe(START);
    expect(floorOf(rental({ disposedOfEntirely: true }), professional(false))).toBe(START - 19000);
    const works = { materiallyParticipated: true };
    expect(floorOf(rental(works), professional(true))).toBe(START - 19000);
  });

  it("takes off a business property sale's loss, and none of its price", () => {
    const sold = (more: Partial<BusinessPropertySaleFactValue>) =>
      floorOf([
        row("other", makeBusinessPropertySaleFactKey("elm-land"), {
          description: "9 Elm Street (land)",
          kind: "land",
          dateAcquired: "2014-02-10",
          dateSold: "2025-08-08",
          grossSalesPrice: 200000,
          costOrOtherBasis: 80000,
          expenseOfSale: 12000,
          ...more,
        }),
        row("other", SECTION_1231_KEYS.nonrecapturedLosses, 5000),
      ]);
    expect(sold({})).toBe(START);
    // 80,000 + 12,000 - 62,000.
    expect(sold({ grossSalesPrice: 62000 })).toBe(START - 30000);
    // No price, so no amount.
    expect(sold({ grossSalesPrice: undefined })).toBeUndefined();
  });

  it("is unknown with an exclusion of wages whose amount no fact states", () => {
    expect(floorOf([row("foreign", "foreign_earned_income.taxpayer", {})])).toBeUndefined();
    expect(floorOf([row("other", "community_property.item.wages", {})])).toBeUndefined();
    expect(floorOf([row("foreign", "foreign_tax.fund", { tax: 900 })])).toBe(START);
  });
});
