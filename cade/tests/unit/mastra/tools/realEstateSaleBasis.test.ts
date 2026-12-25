/* The basis of a property owned with a spouse who has died, on the publications' own examples and by hand. */

import { INHERITED, readBusinessPropertySaleFacts } from "@openreturn/engine/facts";
import { describe, expect, it } from "vitest";
import type { RealEstateSaleInput } from "../../../../src/mastra/tools/entities/realEstateSaleSchema";
import { realEstateSaleRecord } from "../../../../src/mastra/tools/entities/recordRealEstateSale";
import { FORM_KEY, HOME, LAND, RENTAL, after, form, rentalFact } from "./realEstateSaleFixtures";

type LateSpouse = NonNullable<RealEstateSaleInput["lateSpouse"]>;

const NO_COSTS = { buyingCosts: [], improvements: [], basisReductions: [], sellingExpenses: [] };
const HALF_EACH: LateSpouse = {
  diedOn: "2019-10-04",
  communityProperty: false,
  valueAtDeath: 100_000,
};
const COMMUNITY: LateSpouse = { ...HALF_EACH, communityProperty: true };
const LATE = { ...NO_COSTS, ownedWithLateSpouse: true, dateAcquired: "1998-06-01" };

const facts = [form(), rentalFact()];
const record = (input: RealEstateSaleInput) => realEstateSaleRecord(input, facts);
const basisOf = (change: Partial<RealEstateSaleInput>) =>
  record({ ...LAND, ...LATE, ...change }).adjustedBasis;

describe("the publications' examples", () => {
  it("half each: half of the old basis and half of the value at the death", () => {
    // irs-pub-523-2025::sec::home-inherited::b02
    expect(basisOf({ startingBasis: 50_000, lateSpouse: HALF_EACH })).toBe(75_000);
  });

  it("community property: the whole value at the death", () => {
    // irs-pub-555-2025::sec::end-of-the-community::b01
    expect(basisOf({ startingBasis: 80_000, lateSpouse: COMMUNITY })).toBe(100_000);
  });

  it("a rental, half each: less half of the depreciation from before the death", () => {
    // irs-pub-559-2025::sec::gifts-insurance-and-inheritances::b13, b14
    const lateSpouse = { ...HALF_EACH, landValueAtDeath: 0, depreciationAfterDeath: 0 };
    const rentalOrBusiness = { landCost: 0, landValue: 0, buildingValue: 1 };
    const rental = { ...RENTAL, ...LATE, startingBasis: 60_000, depreciation: 20_000 };
    expect(record({ ...rental, rentalOrBusiness, lateSpouse }).adjustedBasis).toBe(70_000);
  });
});

/* Paid 200,000 and 4,000 of costs; a 36,000 kitchen and 6,000 of insurance before the death, a 25,000 roof and a 1,000 credit after it. */
const HISTORY = {
  startingBasis: 200_000,
  buyingCosts: [{ what: "title", amount: 4000 }],
  improvements: [
    { what: "kitchen", amount: 36_000, afterDeath: false },
    { what: "roof", amount: 25_000, afterDeath: true },
  ],
  basisReductions: [
    { what: "insurance payment", amount: 6000, afterDeath: false },
    { what: "energy credit", amount: 1000, afterDeath: true },
  ],
};
const VALUE = { valueAtDeath: 500_000 };

describe("what came before the death and what came after it", () => {
  it("a home: the costs and the depreciation after the death count in full", () => {
    const home = { ...HOME, ...LATE, ...HISTORY, depreciation: 18_000 };
    const own = { rentalLossesNotAllowed: false };
    const spouse = { ...VALUE, depreciationAfterDeath: 5000 };
    // 234,000 before the death: 117,000 + 250,000 + 24,000 - (6,500 + 5,000).
    const half = record({ ...home, ...own, lateSpouse: { ...HALF_EACH, ...spouse } });
    expect(half.adjustedBasis).toBe(379_500);
    expect(half.rows[0]?.value).toMatchObject({
      dateAcquired: "06/01/1998",
      basis: 379_500,
      mainHome: { depreciationAfterMay1997: 11_500 },
    });
    // 500,000 + 24,000 - 5,000.
    const all = record({ ...home, ...own, lateSpouse: { ...COMMUNITY, ...spouse } });
    expect(all.rows[0]?.value).toMatchObject({
      basis: 519_000,
      mainHome: { depreciationAfterMay1997: 5000 },
    });
    expect(all.sourceNote).toContain(
      "roof 25000 after the death; taken off the basis: insurance payment 6000, energy credit 1000 after the death; depreciation 18000; owned with a spouse who died 2019-10-04, community property; value at the death 500000; depreciation after the death 5000",
    );
  });

  it("a rental: the land and the building each get their part of the value", () => {
    const parts = { landValueAtDeath: 150_000, depreciationAfterDeath: 20_000 };
    const california = { californiaDepreciationAfterDeath: 22_000 };
    const rental = {
      ...RENTAL,
      ...LATE,
      ...HISTORY,
      rentalOrBusiness: {
        ...RENTAL.rentalOrBusiness!,
        landCost: 40_000,
        californiaDepreciation: 70_000,
      },
    };
    const soldAs = (spouse: LateSpouse) => {
      const lateSpouse = { ...spouse, ...VALUE, ...parts, ...california };
      const sale = record({ ...rental, lateSpouse });
      return readBusinessPropertySaleFacts(after(sale, facts)).sales.map(({ value }) => value);
    };
    // Land 20,000 + 75,000. Building (234,000 - 40,000) / 2 + 175,000 + 24,000; depreciation 40,000 / 2 + 20,000.
    expect(soldAs(HALF_EACH)).toMatchObject([
      {
        costOrOtherBasis: 296_000,
        depreciationAllowed: 40_000,
        californiaDepreciationAllowed: 46_000,
      },
      { costOrOtherBasis: 95_000 },
    ]);
    // Land 150,000. Building 350,000 + 24,000; only the depreciation after the death.
    expect(soldAs(COMMUNITY)).toMatchObject([
      {
        costOrOtherBasis: 374_000,
        depreciationAllowed: 20_000,
        californiaDepreciationAllowed: 22_000,
      },
      { costOrOtherBasis: 150_000 },
    ]);
  });
});

/* The engine decides with it what a death does to the losses of earlier years (rentals/lateOwner.ts). */
describe("a rental's facts hold the day its owner died", () => {
  const soldAs = (answers: Partial<RealEstateSaleInput>, carried = 60_000) => {
    const facts = [form(), rentalFact({ priorYearUnallowedLoss: carried })];
    const sale = realEstateSaleRecord({ ...RENTAL, ...answers }, facts);
    return readBusinessPropertySaleFacts(after(sale, facts)).sales.map(({ value }) => value);
  };
  const lateSpouse = { ...COMMUNITY, landValueAtDeath: 20_000, depreciationAfterDeath: 0 };
  const inherited = { howAcquired: "inherited", dateAcquired: undefined } as const;

  it("a late spouse, or whoever it is inherited from", () => {
    const diedOn = "2025-02-01";
    const owned = soldAs({ ...LATE, lateSpouse: { ...lateSpouse, diedOn } });
    expect(owned.map(({ ownerDiedOn }) => ownerDiedOn)).toEqual([diedOn, diedOn]);
    expect(soldAs({ ...inherited, dateAcquired: diedOn })).toMatchObject([
      { dateAcquired: INHERITED, ownerDiedOn: diedOn },
      { dateAcquired: INHERITED, ownerDiedOn: diedOn },
    ]);
    expect(soldAs({})[0]?.ownerDiedOn).toBeUndefined();
  });

  it("is asked for when it is inherited, whatever losses the rental says it carries", () => {
    expect(() => soldAs(inherited)).toThrow(/needs: dateAcquired\./);
    expect(() => soldAs(inherited, 0)).toThrow(/needs: dateAcquired\./);
    expect(() => soldAs({ ...inherited, dateAcquired: "2025-05-15" })).toThrow(/after the sale/);
    // Told both ways: first how it is told right.
    expect(() => soldAs({ ...LATE, ...inherited, lateSpouse })).toThrow(/how the couple got/);
  });

  it("a death after the sale changes nothing, the losses included", () => {
    const answers = { ...LATE, lateSpouse: { ...lateSpouse, diedOn: "2025-10-01" } };
    expect(() => soldAs(answers)).toThrow(/pass ownedWithLateSpouse false/);
  });
});

describe("it records nothing", () => {
  const { ownedWithLateSpouse: _asked, ...unasked } = LAND;
  const undated = { ...HISTORY, improvements: [{ what: "roof", amount: 25_000 }] };
  const home = { ...HOME, ...LATE };
  const twoYearsAgo = { ...HALF_EACH, diedOn: "2023-05-14" };
  const old = { ...HOME.mainHome!, survivingSpouseWithinTwoYears: true };
  const before1997 = { ...HOME.mainHome!, depreciationBeforeMay1997: 3000 };

  it.each<[string, RealEstateSaleInput, RegExp]>([
    ["no one was asked", unasked, /needs: ownedWithLateSpouse\./],
    ["the death is not told", { ...LAND, ...LATE }, /needs: lateSpouse\./],
    [
      "an improvement has no time",
      { ...LAND, ...LATE, ...undated, lateSpouse: HALF_EACH },
      /needs: afterDeath of each of the improvements\./,
    ],
    [
      "a rental has no land value and no depreciation at the death",
      { ...RENTAL, ...LATE, lateSpouse: HALF_EACH },
      /needs: lateSpouse\.depreciationAfterDeath, lateSpouse\.landValueAtDeath\./,
    ],
    [
      "the $500,000 question is open",
      { ...home, lateSpouse: twoYearsAgo },
      /needs: mainHome\.survivingSpouseWithinTwoYears\./,
    ],
    [
      "the death was more than 2 years ago",
      { ...home, mainHome: old, lateSpouse: { ...twoYearsAgo, diedOn: "2023-05-13" } },
      /survivingSpouseWithinTwoYears false/,
    ],
    [
      "the answers contradict each other",
      { ...LAND, lateSpouse: HALF_EACH },
      /goes with ownedWithLateSpouse true/,
    ],
    [
      "the spouse died after the sale",
      { ...LAND, ...LATE, lateSpouse: { ...HALF_EACH, diedOn: "2025-08-01" } },
      /pass ownedWithLateSpouse false/,
    ],
    [
      "it is told as an inheritance",
      { ...LAND, ...LATE, howAcquired: "inherited", lateSpouse: HALF_EACH },
      /howAcquired is how the couple got the property/,
    ],
    [
      "they got it after the death",
      { ...LAND, ...LATE, dateAcquired: "2020-01-01", lateSpouse: HALF_EACH },
      /is after the death/,
    ],
    [
      "they had it for a year or less",
      {
        ...LAND,
        ...LATE,
        dateAcquired: "2024-05-14",
        lateSpouse: { ...HALF_EACH, diedOn: "2025-01-02" },
      },
      /notSupported "late_spouse_basis"/,
    ],
    [
      "the oldest depreciation can be from after the death",
      {
        ...home,
        dateAcquired: "1985-01-01",
        mainHome: before1997,
        lateSpouse: { ...HALF_EACH, diedOn: "1996-01-01" },
      },
      /notSupported "late_spouse_basis"/,
    ],
    [
      "the land was worth more than the whole",
      {
        ...RENTAL,
        ...LATE,
        lateSpouse: { ...HALF_EACH, landValueAtDeath: 100_001, depreciationAfterDeath: 0 },
      },
      /the land's part of valueAtDeath/,
    ],
    [
      "more depreciation came after the death than in all",
      {
        ...LAND,
        ...LATE,
        depreciation: 10,
        rentalLossesNotAllowed: false,
        lateSpouse: { ...HALF_EACH, depreciationAfterDeath: 11 },
      },
      /more than all of it/,
    ],
  ])("when %s", (_, input, reason) => {
    expect(() => record(input)).toThrow(reason);
  });

  it("but takes a death 2 years before the sale, and depreciation from before 1997", () => {
    const mainHome = { ...old, lateSpouseMetTests: true };
    expect(record({ ...home, mainHome, lateSpouse: twoYearsAgo }).factKeys).toHaveLength(1);
    const long = { ...home, startingBasis: 50_000, mainHome: before1997, lateSpouse: HALF_EACH };
    const sale = record(long);
    expect(sale.adjustedBasis).toBe(73_500);
    expect(sale.rows[0]?.value).toMatchObject({ mainHome: { depreciationBeforeMay1997: 1500 } });
  });

  it("but the reason, when the basis is neither of the two", () => {
    const { year, description, dateSold, sourceNote } = LAND;
    const notSupported = "late_spouse_basis" as const;
    const sale = { year, description, dateSold, sourceNote, form1099SKey: FORM_KEY, notSupported };
    expect(record(sale).rows[0]?.value).toMatchObject({ notSupported });
  });
});
