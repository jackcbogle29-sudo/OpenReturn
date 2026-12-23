/*
 * A main home's exclusion past the simple rule (homeExclusion.ts): a partial
 * exclusion, a surviving spouse and nonqualified use (Pub. 523 Worksheets 1 and
 * 3), and the depreciation that Schedule D line 19 takes.
 */

import { describe, expect, it } from "vitest";
import type {
  MainHomeExclusion,
  RealEstateSaleFactValue,
  TradeFactValue,
} from "../../../../src/facts/index.js";
import { homeExclusion, type HomeHeld } from "../../../../src/federal/schedule-d/homeExclusion.js";
import { realEstateSales } from "../../../../src/federal/schedule-d/realEstateSales.js";
import { saleDocuments } from "../../../../src/federal/schedule-d/saleDocuments.js";
import { roundDollars } from "../../../../src/money.js";
import {
  BASE_FORM,
  FORM_KEY,
  LINE_16,
  ROW,
  SALE_KEY,
  factRow,
  homeSale,
  run,
} from "./homeSaleHelpers.js";

const HELD = { acquired: "2020-01-01", sold: "2025-01-01" };
const TESTS_MET: MainHomeExclusion = {
  ownershipTestMet: true,
  useTestMet: true,
  excludedGainOnAnotherHomeWithinTwoYears: false,
  spouseUseTestMet: true,
  spouseExcludedGainOnAnotherHomeWithinTwoYears: false,
  depreciationAfterMay1997: 0,
  nonqualifiedUseAfter2008: false,
};
const single = (answers: Partial<MainHomeExclusion>, gain: number, held = HELD) =>
  homeExclusion({ ...TESTS_MET, ...answers }, gain, false, held);
const joint = (answers: Partial<MainHomeExclusion>, gain: number) =>
  homeExclusion({ ...TESTS_MET, ...answers }, gain, true, HELD);
const excluded = (amount: number) => ({ kind: "excluded", amount });
const waits = (words: string) => ({ kind: "waits", reason: expect.stringContaining(words) });

/* cfr-26-2025::sec::s1.121-3::g-2-ex1, ::g-2-ex2 */
describe("a partial exclusion", () => {
  const move = { ownershipTestMet: false, useTestMet: false, claimsPartialExclusion: true };
  const taxpayer = { monthsOwned: 12, monthsLived: 12 };

  it("Example 1: 12 of 24 months exclude up to $125,000", () => {
    expect(single({ ...move, partialExclusion: { taxpayer } }, 200000)).toEqual(excluded(125000));
    expect(single({ ...move, partialExclusion: { taxpayer } }, 90000)).toEqual(excluded(90000));
  });

  /* H owns the house alone: W lived there 12 months and owned nothing. */
  it("Example 2: one spouse's $250,000 plus the other's $125,000", () => {
    const answers = {
      spouseUseTestMet: false,
      claimsPartialExclusion: true,
      partialExclusion: { spouse: { monthsOwned: 0, monthsLived: 12 } },
    };
    expect(joint(answers, 600000)).toEqual(excluded(375000));
  });

  /* usc-26-2025::sec::s121::b-2: each spouse owns the home while either does. */
  it("no spouse owned it 24 months: the owner's months count for both, on a joint return", () => {
    const answers = {
      ...move,
      spouseUseTestMet: false,
      partialExclusion: {
        taxpayer: { monthsOwned: 0, monthsLived: 18 },
        spouse: { monthsOwned: 18, monthsLived: 20 },
      },
    };
    expect(joint(answers, 600000)).toEqual(excluded(375000));
    expect(single(answers, 600000)).toEqual(excluded(0));
  });

  it("the shortest period counts, the time since the last excluded sale included", () => {
    const answers = {
      excludedGainOnAnotherHomeWithinTwoYears: true,
      claimsPartialExclusion: true,
      partialExclusion: {
        taxpayer: { monthsOwned: 40, monthsLived: 30, monthsSinceLastExcludedSale: 18 },
      },
    };
    expect(single(answers, 600000)).toEqual(excluded(187500));
  });

  it("waits for a period that is missing, or for periods that would meet every test", () => {
    expect(single(move, 200000)).toEqual(waits("months the taxpayer owned the home"));
    const lookBack = {
      excludedGainOnAnotherHomeWithinTwoYears: true,
      claimsPartialExclusion: true,
      partialExclusion: { taxpayer: { monthsOwned: 40, monthsLived: 30 } },
    };
    expect(single(lookBack, 200000)).toEqual(waits("months since that sale"));
    const whole = { taxpayer: { monthsOwned: 24, monthsLived: 24 } };
    expect(single({ ...move, partialExclusion: whole }, 200000)).toEqual(
      waits("24 months or more"),
    );
  });
});

/* usc-26-2025::sec::s121::b-4 */
describe("a surviving spouse who sold within 2 years", () => {
  const survivor = { survivingSpouseWithinTwoYears: true };

  it("excludes $500,000 when the couple met the tests before the death, else $250,000", () => {
    expect(single({ ...survivor, lateSpouseMetTests: true }, 600000)).toEqual(excluded(500000));
    expect(single({ ...survivor, lateSpouseMetTests: false }, 600000)).toEqual(excluded(250000));
  });

  it("is asked only with more than $250,000 of gain", () => {
    expect(single(survivor, 250001)).toEqual(waits("just before the death"));
    expect(single(survivor, 250000)).toEqual(excluded(250000));
  });
});

/* irs-pub-523-2025::sec::business-or-rental-use-of-home::b02 to b04; decision schedule-d-5. */
describe("nonqualified use", () => {
  const rented = {
    depreciationAfterMay1997: 20000,
    nonqualifiedUseAfter2008: true,
    nonqualifiedUse: [{ from: "2020-01-01", to: "2022-01-01" }],
  };

  it("Finley: 731 of 1,827 days of the $300,000 after depreciation is not eligible", () => {
    const finley = single(rented, 320000);
    expect(finley).toMatchObject({ kind: "excluded" });
    expect((finley as { amount: number }).amount).toBeCloseTo(300000 - (300000 * 731) / 1827, 2);
  });

  it("the limit applies to the gain that is left", () => {
    expect(single(rented, 720000)).toEqual(excluded(250000));
  });

  it("time before 2009, time before the purchase and an overlap do not count", () => {
    const held = { acquired: "2005-01-01", sold: "2025-01-01" };
    const once = [{ from: "2009-01-01", to: "2010-01-01" }];
    const twice = [
      { from: "2009-06-01", to: "2010-01-01" },
      { from: "2001-01-01", to: "2009-07-01" },
    ];
    const gain = (nonqualifiedUse: typeof once) =>
      single({ nonqualifiedUseAfter2008: true, nonqualifiedUse }, 200000, held);
    expect(gain(twice)).toEqual(gain(once));
    expect(gain(once)).toEqual(excluded(200000 * (1 - 365 / 7305)));
  });

  it("waits for the times; no exclusion needs none", () => {
    const open = { nonqualifiedUseAfter2008: true };
    expect(single(open, 200000)).toEqual(waits("dates of that time"));
    const none = { ...open, useTestMet: false, claimsPartialExclusion: false };
    expect(single(none, 200000)).toEqual(excluded(0));
  });

  /*
   * usc-26-2025::sec::s121::b-5-B: over "the period such property was owned by
   * the taxpayer". Bought by a parent in 1995, given on 2019-06-01, rented for
   * 3 years, lived in for 3: 1,096 of 2,192 days, not of 10,958.
   */
  describe("a gift or an inherited home counts the days from the day they owned it", () => {
    const given = {
      nonqualifiedUseAfter2008: true,
      nonqualifiedUse: [{ from: "2019-06-01", to: "2022-06-01" }],
    };
    const gift = { acquired: "1995-06-01", sold: "2025-06-01" };
    const inherited = { acquired: undefined, sold: "2025-06-01" };
    const exclude = (answers: Partial<MainHomeExclusion>, held: HomeHeld) =>
      homeExclusion({ ...TESTS_MET, ...given, ...answers }, 500000, true, held);

    it("half of the gain is not excluded", () => {
      const ownedFrom = "2019-06-01";
      expect(exclude({ gift: true, ownedFrom }, gift)).toEqual(excluded(250000));
      expect(exclude({ ownedFrom }, inherited)).toEqual(excluded(250000));
    });

    it("waits for that day, and for one that fits the dates", () => {
      expect(exclude({ gift: true }, gift)).toEqual(waits("became an owner is missing"));
      expect(exclude({}, inherited)).toEqual(waits("became an owner is missing"));
      for (const ownedFrom of ["1994-01-01", "2025-06-01"]) {
        expect(exclude({ gift: true, ownedFrom }, gift)).toEqual(waits("is not between"));
      }
    });
  });

  /* usc-26-2025::sec::s121::b-5-C: a time after the last day it was the main home does not count. */
  it("waits when the times cover every day it was owned", () => {
    const always = {
      nonqualifiedUseAfter2008: true,
      nonqualifiedUse: [{ from: "2019-01-01", to: "2026-01-01" }],
    };
    expect(single(always, 200000)).toEqual(waits("every day it was owned"));
  });
});

/* irs-1040sd-inst-2025::sec::line-12::b01, b03 */
describe("depreciation on Schedule D line 19", () => {
  const LINE_19 = "1.line.19_unrecaptured_sec1250_gain";
  const lot = (change: Partial<RealEstateSaleFactValue>): RealEstateSaleFactValue => ({
    description: "9 Shore Rd, Ocean Shores, WA",
    dateAcquired: "03/02/2012",
    dateSold: "07/18/2025",
    grossProceeds: 700000,
    basis: 500000,
    use: "personal",
    depreciation: 40000,
    ...change,
  });
  const worksheetLine12 = (sale: RealEstateSaleFactValue) =>
    saleDocuments([factRow("capital_gains", SALE_KEY, sale)]).realEstateUnrecaptured1250;

  it("a home's depreciation is taxed, and line 19 takes it", () => {
    const sale = homeSale({ depreciationAfterMay1997: 20000 }, { basis: 1100000 });
    const home = run({ sale });
    expect(home.value("form-8949", ROW.gain)).toBe(20000);
    expect(home.value("schedule-d", LINE_16)).toBe(20000);
    expect(home.value("schedule-d", LINE_19)).toBe(20000);
  });

  /* W-2 $200,000 would be 48,637 single (the design's X3); here the daerid couple's own return. */
  it("a taxable home gain above the depreciation: line 19 is the depreciation alone", () => {
    const sale = homeSale(
      { depreciationAfterMay1997: 27000 },
      { basis: 633000, sellingExpenses: 57000 },
    );
    const home = run({ sale, form: { ...BASE_FORM, box2: 1250000 } });
    // Gain 560,000; 533,000 without the depreciation, of which 500,000 is excluded.
    expect(home.value("form-8949", ROW.gain)).toBe(60000);
    expect(home.value("schedule-d", LINE_19)).toBe(27000);
  });

  it("depreciation before May 7, 1997 can be excluded; line 19 takes it from the gain that is taxed", () => {
    const answers = { depreciationAfterMay1997: 20000, depreciationBeforeMay1997: 30000 };
    const noExpenses = { form1099SKey: undefined, sellingExpenses: 0 };
    const line12 = (gain: number) =>
      worksheetLine12(homeSale(answers, { ...noExpenses, grossProceeds: gain, basis: 0 }));
    // The joint limit is $500,000: 200,000, 40,000 and 20,000 of gain are taxed.
    expect(line12(700000)).toBe(50000);
    expect(line12(540000)).toBe(40000);
    expect(line12(300000)).toBe(20000);
  });

  it("a vacation home that was once rented: the smaller of the depreciation and the gain", () => {
    expect(worksheetLine12(lot({}))).toBe(40000);
    expect(worksheetLine12(lot({ basis: 675000 }))).toBe(25000);
    expect(worksheetLine12(lot({ basis: 800000 }))).toBe(0);
    expect(worksheetLine12(lot({ use: "investment" }))).toBe(40000);
  });

  it("a property held one year or less adds none", () => {
    expect(worksheetLine12(lot({ dateAcquired: "07/18/2024" }))).toBe(0);
    expect(worksheetLine12(lot({ dateAcquired: "07/17/2024" }))).toBe(40000);
  });

  it("a main home states its depreciation in its own field", () => {
    const sale = { ...homeSale({}), depreciation: 5000 };
    expect(saleDocuments([factRow("capital_gains", SALE_KEY, sale)]).waitingFor).toEqual([
      SALE_KEY,
    ]);
  });
});

/* irs-8949-inst-2025::sec::part-ii::b30: "-0-" in column (h) for a gain excluded in full. */
describe("amounts with cents", () => {
  /* Column (h) as Form 8949 prints it: (d) less (e), plus (g), each in whole dollars. */
  const gainShown = (sale: RealEstateSaleFactValue, box2: number) => {
    const facts = [
      factRow("other", FORM_KEY, { ...BASE_FORM, box2 }),
      factRow("capital_gains", SALE_KEY, sale),
    ];
    const row = realEstateSales(facts, true).rows[0].value as TradeFactValue;
    const [proceeds, basis, adjustment] = [row.proceeds, row.costBasis, row.adjustmentAmount].map(
      (amount) => roundDollars(amount ?? 0),
    );
    return proceeds - basis + adjustment;
  };

  it("column (h) is 0 for a gain excluded in full and for a loss that is not deductible", () => {
    for (const cents of [0.1, 0.3, 0.4, 0.5, 0.6, 0.9]) {
      const costs = { basis: 549999 + cents, sellingExpenses: 1000 + 0.7 * cents };
      expect(gainShown(homeSale({}, costs), 900000.4)).toBe(0);
      expect(gainShown(homeSale({}, costs), 400000.4)).toBe(0);
      expect(gainShown(homeSale({ depreciationAfterMay1997: 20000 }, costs), 900000.4)).toBe(20000);
    }
  });
});
