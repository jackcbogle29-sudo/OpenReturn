/*
 * The main home sales the rules do not cover (law audit schedule-d-F6): each is
 * a named gap on its Form 8949 row, never a guess, and Schedule D line 16 is
 * blank behind it. California's Peace Corps rule and Form 4952's investment
 * property are checked here too.
 */

import { describe, expect, it } from "vitest";
import type { MainHomeExclusion, RealEstateSaleFactValue } from "../../../../src/facts/index.js";
import { notHeldForInvestment, type DispositionsInfo } from "../../../../src/federal/4952/lines.js";
import { saleDocuments } from "../../../../src/federal/schedule-d/saleDocuments.js";
import { scheduleDCaAdjustment } from "../../../../src/state/ca/schedule-ca/capitalGain.js";
import type { ScheduleCaFilingInfo } from "../../../../src/state/ca/schedule-ca/filingInfo.js";
import { daeridScenario } from "../../../scenarios/synthetic/daerid/index.js";
import { LINE_16, ROW, SALE_KEY, homeSale, run } from "./homeSaleHelpers.js";

const GAPS: Array<[string, Partial<MainHomeExclusion>, string]> = [
  [
    "a business or rental part outside the living area",
    { businessOrRentalPartOutsideLivingArea: true },
    "outside the living area",
  ],
  ["a seller-financed sale", { sellerFinanced: true }, "Form 6252"],
  ["vacant land or a remainder interest", { vacantLandOrRemainderInterest: true }, "vacant land"],
  [
    "a home from a like-kind exchange",
    { acquiredInLikeKindExchangeWithinFiveYears: true },
    "like-kind exchange",
  ],
  ["an expatriate", { subjectToExpatriateTax: true }, "expatriate"],
];

describe("schedule-d-F6: the cases the rules do not cover", () => {
  it.each(GAPS)(
    "%s is a gap on columns (f) to (h), and line 16 is behind it",
    (_, answers, words) => {
      const gapped = run({ sale: homeSale(answers) });
      expect(gapped.value("form-8949", ROW.proceeds)).toBe(1520000);
      expect(gapped.gapOf("form-8949", ROW.code)).toContain(words);
      expect(gapped.gapOf("form-8949", ROW.gain)).toContain(words);
      expect(gapped.value("schedule-d", LINE_16)).toBeUndefined();
      expect(gapped.behindGap("schedule-d", LINE_16)).toContain(words);
    },
  );

  it("a gap that changes nothing on a loss is not raised", () => {
    const sale = homeSale({ vacantLandOrRemainderInterest: true }, { basis: 1600000 });
    expect(run({ sale }).value("form-8949", ROW.gain)).toBe(0);
  });
});

const factsWith = (
  answers: Partial<MainHomeExclusion>,
  sale: Partial<RealEstateSaleFactValue> = {},
) =>
  daeridScenario.facts.map((fact) =>
    fact.key === SALE_KEY ? { ...fact, value: homeSale(answers, sale) } : fact,
  );

/* ca-rtc-2025::sec::s17152::a */
describe("schedule-d-F6: California's Peace Corps rule", () => {
  const caInfo = (answers: Partial<MainHomeExclusion>) =>
    ({
      scheduleDSaleDocuments: saleDocuments(factsWith(answers), true),
    }) as unknown as ScheduleCaFilingInfo;

  it("Schedule CA line 7a column B is a gap when a test failed and the seller served", () => {
    const info = caInfo({
      useTestMet: false,
      claimsPartialExclusion: false,
      peaceCorpsServiceWithinFiveYears: true,
    });
    expect(scheduleDCaAdjustment({}, info, "12a", "none")).toMatchObject({
      unsupported: true,
      reason: expect.stringContaining("Peace Corps"),
    });
  });

  it("no gap when the seller meets the federal tests", () => {
    const info = caInfo({ peaceCorpsServiceWithinFiveYears: true });
    expect(scheduleDCaAdjustment({}, info, "12a", "none")).toMatchObject({ assumedNone: true });
  });

  it("no gap when the federal exclusion covers the gain", () => {
    const answers = { spouseUseTestMet: false, peaceCorpsServiceWithinFiveYears: true };
    const facts = factsWith(answers, { basis: 1200000 });
    expect(saleDocuments(facts, true).californiaHomeSaleGaps).toEqual([]);
  });
});

/* irs-4952-form-2025::sec::line-4d::b01: a main home is not property held for investment. */
describe("schedule-d-F6: Form 4952 takes a home's gain out of line 4d", () => {
  it("the taxable home gain is not held for investment", () => {
    const info = {
      scheduleDSaleDocuments: saleDocuments(factsWith({}), true),
    } as unknown as DispositionsInfo;
    expect(notHeldForInvestment(info)).toEqual({ shortTerm: 0, longTerm: 46600 });
  });

  it("a home sale gap is a gap on line 4d", () => {
    const info = {
      scheduleDSaleDocuments: saleDocuments(factsWith({ sellerFinanced: true }), true),
    } as unknown as DispositionsInfo;
    expect(notHeldForInvestment(info)).toMatchObject({ unsupported: true });
  });
});
