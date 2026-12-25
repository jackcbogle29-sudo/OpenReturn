/*
 * Schedule A line 5b with a Form 1099-S: the tax paid in 2025 less the buyer's
 * part, box 6 (irs-pub-523-2025::sec::reporting-deductions-related-to-your::b03).
 */

import { describe, expect, it } from "vitest";
import {
  makeBusinessPropertySaleFactKey,
  makeForm1099SFactKey,
  realEstateSaleKeyForForm,
  type RealEstateSaleFactValue,
} from "../../../../src/facts/index.js";
import { resolveScheduleAInfo } from "../../../../src/federal/schedule-a/resolveInfo.js";
import { realEstateSaleWaits } from "../../../../src/federal/schedule-d/realEstateWaits.js";
import { saleDocuments } from "../../../../src/federal/schedule-d/saleDocuments.js";
import { makeResolverInputs } from "../../../../src/resolverInputs.js";

const FORM = makeForm1099SFactKey("quail-bend-title", "elm");
const SALE = realEstateSaleKeyForForm(FORM);
const form = (box2: number, box6?: number, key = FORM) => ({
  category: "other",
  key,
  value: { filerName: "Quail Bend Title Co", box1: "2025-07-18", box2, box6 },
});
const lot: RealEstateSaleFactValue = {
  description: "Lot 4, Elm St",
  dateAcquired: "06/16/2014",
  dateSold: "07/18/2025",
  form1099SKey: FORM,
  basis: 100000,
  use: "investment",
};
const sale = (change: Partial<RealEstateSaleFactValue> = {}) => ({
  category: "capital_gains",
  key: SALE,
  value: { ...lot, ...change },
});
const paid = (value: number) => ({
  category: "state_local_tax",
  key: "state_local_tax.real_estate",
  value,
});

type Fact = { category: string; key: string; value: unknown };
const scheduleA = (facts: Fact[]) =>
  resolveScheduleAInfo(makeResolverInputs({ facts, decisions: [] }));
const line5b = (facts: Fact[]) => scheduleA(facts).realEstateTaxes;

describe("line 5b: the buyer's part of real estate tax", () => {
  it("takes box 6 of a real estate sale off the tax paid", () => {
    expect(line5b([paid(8400), form(400000, 1150), sale()])).toBe(7250);
    expect(line5b([paid(8400), form(400000), sale()])).toBe(8400);
  });

  it("stays blank while the tax is not stated", () => {
    expect(line5b([form(400000, 1150), sale()])).toBeUndefined();
    expect(line5b([paid(1150), form(400000, 1150), sale()])).toBe(0);
  });

  /* irs-1040sa-inst-2025::sec::line-5b::b03: a refund of an earlier year's tax does not reduce the deduction. */
  it("waits for the sale when box 6 is more than the tax paid; 0 says the tax was an earlier year's", () => {
    const facts = [paid(900), form(400000, 1150), sale()];
    expect(line5b(facts)).toBeUndefined();
    expect(scheduleA(facts).missingInputs?.["schedule-a"]).toContain(SALE);
    expect(realEstateSaleWaits(facts, false)).toEqual([
      { key: SALE, reason: expect.stringContaining("$1,150, is more than") },
    ]);
    // The standard deduction reads no real estate tax.
    expect(realEstateSaleWaits(facts, false, false)).toEqual([]);
    const earlier = [paid(900), form(400000, 1150), sale({ buyersTax: 0 })];
    expect(line5b(earlier)).toBe(900);
    expect(realEstateSaleWaits(earlier, false)).toEqual([]);
  });

  it("leaves a rental's box 6 to Schedule E", () => {
    const rental = {
      category: "other",
      key: makeBusinessPropertySaleFactKey("elm-land"),
      value: { form1099SKey: FORM },
    };
    expect(line5b([paid(8400), form(400000, 1150), rental])).toBe(8400);
  });

  it("a co-owner's sale waits for their own part of box 6, then takes it off", () => {
    const half = { grossProceeds: 200000 };
    const facts = [paid(8400), form(400000, 1150), sale(half)];
    expect(saleDocuments(facts).waitingFor).toEqual([SALE]);
    const stated = [paid(8400), form(400000, 1150), sale({ ...half, buyersTax: 575 })];
    expect(saleDocuments(stated).waitingFor).toEqual([]);
    expect(line5b(stated)).toBe(7825);
    expect(saleDocuments([form(400000), sale(half)]).waitingFor).toEqual([]);
  });

  it("a form for each spouse: both boxes 6 come off", () => {
    const second = makeForm1099SFactKey("quail-bend-title", "elm-spouse");
    const forms = [form(200000, 575), form(200000, 575, second)];
    expect(line5b([paid(8400), ...forms, sale({ secondForm1099SKey: second })])).toBe(7250);
  });
});
