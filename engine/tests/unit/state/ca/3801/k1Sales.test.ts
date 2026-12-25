/*
 * An interest sold this year, on FTB 3801 with California's own gain: "Enter the cost or
 * adjusted basis of the asset for California purposes"
 * (ca-540-sched-d-inst-2025::sec::line-1::b02). An entire disposition at an overall loss
 * is off the form with every loss allowed; at an overall gain, the gain is the activity's
 * income of the year (irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b01).
 * The basis at the sale is 90,000 and this year's box 1. Worked by hand first.
 */

import { describe, expect, it } from "vitest";
import {
  californiaBasisKeyOf,
  makeCaPassiveCarryoverKey,
  makeK1HoldingFactKey,
  makeRentalFactKey,
  makeTradeFactKey,
} from "../../../../../src/facts/index.js";
import { k1OpenQuestions } from "../../../../../src/index.js";
import {
  agis,
  box1,
  CALIFORNIA,
  californiaAgi,
  FEDERAL,
  federalAgi,
  gapOn,
  LINE_3,
  questionsOf,
  row,
  side1,
  withK1s,
  WORKS,
  worksheetRow,
  type K1,
  type Run,
} from "../../../../helpers/californiaK1Return.js";

const BASIS_KEY = californiaBasisKeyOf(makeTradeFactKey("apex", "Sold"));

const basisQuestion = (run: Run) => {
  const { filingInfo, facts, forms } = run.result;
  const { pendingFacts } = run.pending;
  return k1OpenQuestions({ filingInfo, facts, pendingFacts, forms })
    .flatMap(({ questions }) => questions)
    .find(({ factKey }) => factKey === BASIS_KEY)?.question;
};

/* In this example California counted 2,000 more loss when it arose. */
const atLoss = (californiaBasis: number | null, header?: object): K1 => ({
  boxes: box1(-1_000),
  adjustment: 200,
  carried: 10_000,
  holding: { carriedLosses: { passive: 8_000 } },
  header,
  sold: { gain: 6_000, basis: 89_000, californiaBasis },
});

describe.each([
  ["a private partnership", undefined],
  ["a publicly traded one", { publiclyTraded: true }],
])("sold whole at an overall loss: %s", (_, header) => {
  /* Federal: -1,000 - 8,000 + 6,000. California: -800 - 10,000 + 7,800. */
  it("releases California's losses against California's gain", () => {
    const run = withK1s({ Sold: atLoss(87_200, header) });
    expect(worksheetRow(run, 1)).toEqual([-10_800, -9_000]);
    expect(agis(run)).toEqual([FEDERAL - 3_000, CALIFORNIA - 3_000]);
  });

  it("waits for California's basis, and says what this year's papers make of it", () => {
    const run = withK1s({ Sold: atLoss(null, header) });
    expect(run.pending.pendingFacts).toContain(BASIS_KEY);
    expect(run.missingOf("form-3801")).toContain(BASIS_KEY);
    expect(californiaAgi(run)).toBeUndefined();
    /*
     * E17: 89,000 plus 200 this year. Subtract 2,000 only if California
     * actually counted more loss in earlier years (IRC 705(a)(2), 469(b)).
     */
    const question = basisQuestion(run);
    expect(question).toMatch(/\$89,000.*\$87,200/);
    expect(question).toMatch(/\$89,200.*\$87,200 only if California counted \$2,000 more/);
  });
});

/* Nothing of it is passive. Federal: -4,000 + 2,000. California: -5,000 + 3,000. */
it("a business the owner worked in, sold: line 5 has California's loss, Schedule D its gain", () => {
  const run = withK1s({
    Sold: {
      boxes: box1(-4_000),
      adjustment: -1_000,
      carried: null,
      holding: WORKS,
      sold: { gain: 2_000, basis: 86_000, californiaBasis: 85_000 },
    },
  });
  expect(run.files("form-3801")).toBe(false);
  expect(run.value("schedule-ca", "0.line.b5_subtractions")).toBe(1_000);
  expect(agis(run)).toEqual([FEDERAL - 2_000, CALIFORNIA - 2_000]);
});

/*
 * Interest of 1,000 and nothing in boxes 1 to 3: the K-1 does not say what the 20,000 is
 * from. Only California has a passive loss, 10,000 carried from 2024 against 6,000 of
 * income, or a rental that has more depreciation there.
 */
describe("sold at a gain with nothing in boxes 1 to 3, when only California has a passive loss", () => {
  const HOLDING = makeK1HoldingFactKey("Sold");
  const sold = (holding: K1["holding"]): K1 => ({
    boxes: [{ box: "5", amount: 1_000 }],
    holding: { californiaInterestAdjustment: 0, ...holding },
    sold: { gain: 20_000, basis: 91_000, californiaBasis: 91_000 },
  });
  const Income: K1 = { boxes: box1(6_000), carried: 10_000 };

  it("asks what the entity did, for California alone", () => {
    const run = withK1s({ Sold: sold({}), Income });
    expect(questionsOf(run)).toContain(`${HOLDING} soldActivity`);
    expect(run.missingOf("form-3801")).toContain(HOLDING);
    expect(agis(run)).toEqual([FEDERAL + 27_000, undefined]);
  });

  it("frees the loss with the gain of a passive business, and not with that of investments", () => {
    const business = withK1s({ Sold: sold({ soldActivity: "business" }), Income });
    expect(side1(business, LINE_3)).toBe(16_000);
    // 1,000 + 20,000 + 6,000 - 10,000.
    expect(agis(business)).toEqual([FEDERAL + 27_000, CALIFORNIA + 17_000]);
    const investments = withK1s({ Sold: sold({ soldActivity: "investments" }), Income });
    expect(agis(investments)).toEqual([FEDERAL + 27_000, CALIFORNIA + 21_000]);
  });

  it("asks next to a rental's California loss, and nothing without a loss", () => {
    const rental = row("rental", makeRentalFactKey("cabin"), {
      propertyType: "single_family",
      address: { street: "7 Pine Ridge", city: "Oakhurst", state: "CA", zip: "93644" },
      fairRentalDays: 365,
      personalUseDays: 0,
      rentsReceived: 10_000,
      expenses: { repairs: 4_000, depreciationOrDepletion: 5_000 },
      californiaDepreciation: 10_000,
      activeParticipation: false,
      allInvestmentAtRisk: true,
      priorYearUnallowedLoss: 0,
      disposedOfEntirely: false,
      qualifiedBusiness: false,
      specifiedService: false,
    });
    const carried = row("rental", makeCaPassiveCarryoverKey(makeRentalFactKey("cabin")), 0);
    expect(questionsOf(withK1s({ Sold: sold({}) }, [rental, carried]))).toContain(
      `${HOLDING} soldActivity`,
    );
    const none = withK1s({ Sold: sold({}), Income: { ...Income, carried: 0 } });
    expect(questionsOf(none)).not.toContain(`${HOLDING} soldActivity`);
    expect(agis(none)).toEqual([FEDERAL + 27_000, CALIFORNIA + 27_000]);
  });
});

/*
 * 40 of 100 shares sold on June 30: 8,000 of basis on January 1 and 248 of the 1,000 in
 * box 1. The gain or loss is the activity's of the year
 * (irs-8582-inst-2025::sec::disposition-of-less-than-an-entire-interest::b01).
 */
describe("a part of the stock sold", () => {
  const part = (gain: number): K1 => ({
    boxes: box1(1_000),
    sCorporation: true,
    header: { sharesAtEnd: 60 },
    holding: {
      disposedOfEntirely: undefined,
      partialDisposal: { date: "2025-06-30", basisAtStart: 8_000, distributions: 0 },
    },
    sold: { gain, basis: 8_248, californiaBasis: 8_248 },
  });

  it("frees another loss with its gain on both returns", () => {
    const run = withK1s({ Sold: part(30_000), Loss: { boxes: box1(-20_000) } });
    expect(side1(run, LINE_3)).toBe(11_000);
    expect(agis(run)).toEqual([FEDERAL + 11_000, CALIFORNIA + 11_000]);
  });

  it("counts its loss while the passive income covers it, and else is a gap", () => {
    const Income: K1 = { boxes: box1(20_000) };
    const covered = withK1s({ Sold: part(-5_000), Income });
    expect(side1(covered, LINE_3)).toBe(16_000);
    // 1,000 + 20,000 - 5,000: the return's own gains of 37,109 take the whole loss.
    expect(agis(covered)).toEqual([FEDERAL + 16_000, CALIFORNIA + 16_000]);
    const more = withK1s({ Sold: part(-5_000), Income: { ...Income, carried: 30_000 } });
    expect(federalAgi(more)).toBe(FEDERAL + 16_000);
    expect(californiaAgi(more)).toBeUndefined();
    expect(gapOn(more, "form-3801", `0.line.${LINE_3}`)).toMatch(/Sold Fund on FTB 3801.*loss/);
  });
});

describe("sold whole at an overall gain", () => {
  /* The gain, 20,000 or 21,000, and box 1 free the other K-1's 4,000. */
  it("frees another activity's loss with California's gain, and Schedule E keeps its own amounts", () => {
    const run = withK1s({
      Sold: {
        boxes: box1(5_000),
        adjustment: 300,
        sold: { gain: 20_000, basis: 95_000, californiaBasis: 94_000 },
      },
      Loss: { boxes: box1(-4_000) },
    });
    expect(side1(run, "2a_other_passive_net_income")).toBe(26_300);
    expect(side1(run, LINE_3)).toBe(22_300);
    expect([worksheetRow(run, 1), worksheetRow(run, 2)]).toEqual([
      [5_300, 5_000],
      [-4_000, -4_000],
    ]);
    expect(agis(run)).toEqual([FEDERAL + 21_000, CALIFORNIA + 22_300]);
  });

  it("the same amounts on both returns give the same income", () => {
    const run = withK1s({
      Sold: {
        boxes: box1(1_000),
        carried: 3_000,
        holding: { carriedLosses: { passive: 3_000 } },
        sold: { gain: 20_000, basis: 91_000, californiaBasis: 91_000 },
      },
    });
    expect(agis(run)).toEqual([FEDERAL + 18_000, CALIFORNIA + 18_000]);
  });

  /*
   * Federal: -2,000 - 3,000 + 1,000, off the form, and the other loss is held back.
   * California: -500 + 4,000, on it, and 3,000 of that goes to the other loss.
   */
  it("in California alone", () => {
    const run = withK1s({
      Sold: {
        boxes: box1(-2_000),
        adjustment: 1_500,
        holding: { carriedLosses: { passive: 3_000 } },
        sold: { gain: 1_000, basis: 88_000, californiaBasis: 85_000 },
      },
      Loss: { boxes: box1(-3_000) },
    });
    expect(side1(run, LINE_3)).toBe(500);
    expect(agis(run)).toEqual([FEDERAL - 4_000, CALIFORNIA + 500]);
  });

  it("with no loss on either return the form stays off, and only the gain waits", () => {
    const run = withK1s({
      Sold: {
        boxes: box1(5_000),
        adjustment: 300,
        sold: { gain: 20_000, basis: 95_000, californiaBasis: null },
      },
    });
    expect(run.files("form-3801")).toBe(false);
    expect(run.value("schedule-ca", "0.line.b5_additions")).toBe(300);
    expect(run.pending.pendingFacts).toContain(BASIS_KEY);
  });
});
