/*
 * One Schedule K-1 has one basis limit for California, and every form that reads the K-1
 * takes its own part of what that limit allows: Schedule CA line 5 (with FTB 3801 or
 * without it), Schedule D (540) and Schedule D-1. "You must first apply the basis,
 * at-risk, and the passive activity loss limitations before such losses/deductions can be
 * deducted on your California return" (ca-565-sched-k1-inst-2025::sec::schedule-k-1-565::b01).
 * A loss is allowed up to the basis at the start and the year's income, each in
 * proportion. Every amount was worked by hand first.
 */

import { describe, expect, it } from "vitest";
import { SECTION_1231_KEYS, type K1Box } from "../../../../../src/facts/index.js";
import {
  agis,
  box1,
  CALIFORNIA,
  FEDERAL,
  gapOn,
  LINE_3,
  lineFiveGap,
  questionsOf,
  row,
  withK1s,
  WORKS,
  type K1,
  type Run,
} from "../../../../helpers/californiaK1Return.js";

const OWN_BASIS = /Shop Fund.*California's own basis/;
const SEVERAL = /Shop Fund.*more than one activity/;
const NO_EARLIER_LOSS = row("business_property_sale", SECTION_1231_KEYS.nonrecapturedLosses, 0);

const withShop = (shop: K1) => withK1s({ Shop: shop }, [NO_EARLIER_LOSS]);
const and = (boxes: K1Box[], box: string, amount: number, more: Partial<K1Box> = {}) => [
  ...boxes,
  { box, amount, ...more },
];
const formGap = (run: Run) => gapOn(run, "form-3801", `0.line.${LINE_3}`);
const capitalGap = (run: Run) => gapOn(run, "schedule-d-ca", "3.line.11");

describe("without FTB 3801, a K-1 with a passive activity has its limits too", () => {
  /* Federal -21,000 of the 60,000, and 1,000. California -10,000, within the 21,000, and 1,000. */
  it.each([
    ["a rental in box 2, S corporation", true, "2"],
    ["a rental in box 2, partnership", false, "2"],
    ["another rental in box 3", true, "3"],
  ])("a business the owner works in, and %s", (_, sCorporation, box) => {
    const basis = sCorporation ? { stockBasisAtStart: 20_000 } : { partnershipBasisAtStart: 20_000 };
    const run = withShop({
      boxes: and(box1(-60_000), box, 1_000),
      adjustment: 50_000,
      sCorporation,
      holding: { ...WORKS, ...basis },
    });
    expect(run.files("form-3801")).toBe(false);
    expect(agis(run)).toEqual([FEDERAL - 20_000, CALIFORNIA - 9_000]);
  });

  /* Federal 16,000 of the loss (10,000 + 1,000 + 5,000), California all 20,000 (26,000). */
  it("a capital gain that is higher in California covers more of the business's loss", () => {
    const run = withShop({
      boxes: and(and(box1(-20_000), "2", 1_000), "9a", 5_000),
      holding: { ...WORKS, partnershipBasisAtStart: 10_000, californiaCapitalGain: 15_000 },
    });
    expect(agis(run)).toEqual([FEDERAL - 10_000, CALIFORNIA - 4_000]);
  });

  /* 6,000 of the capital loss fits in the federal basis and income; California's income is 4,000 less. */
  it("a capital loss that California's income covers less of is a gap, and line 5 is not", () => {
    const run = withShop({
      boxes: and(box1(5_000), "9a", -20_000),
      adjustment: -4_000,
      holding: { partnershipBasisAtStart: 1_000, californiaCapitalGain: -20_000 },
    });
    expect(run.value("schedule-ca", "0.line.b5_subtractions")).toBe(4_000);
    expect(capitalGap(run)).toMatch(OWN_BASIS);
    expect(agis(run)).toEqual([FEDERAL - 1_000, undefined]);
  });
});

describe("a loss that only California carries, on a K-1 with several activities", () => {
  /* ca-3801-inst-2025::sec::b-who-must-file::b01: "losses (including prior year unallowed losses)". */
  it.each([
    ["all of them passive", { boxes: and(box1(3_000), "2", 500), carried: 5_000 }, 3_500],
    [
      "one of them the owner's own business",
      {
        boxes: and(box1(2_000), "2", 5_500),
        adjustment: 300,
        carried: 1_400,
        sCorporation: true,
        holding: WORKS,
      },
      7_500,
    ],
  ] as Array<[string, K1, number]>)("files the form, which is a gap: %s", (_, shop, income) => {
    const run = withShop(shop);
    expect(run.files("form-3801")).toBe(true);
    expect(formGap(run)).toMatch(SEVERAL);
    expect(agis(run)).toEqual([FEDERAL + income, undefined]);
  });

  /* The federal split is of another total. */
  it("takes the federal split of the same amount alone", () => {
    const carrying = (carried: number) =>
      withShop({
        boxes: and(box1(4_000), "2", 5_000),
        carried,
        holding: {
          carriedLosses: {
            passive: 3_000,
            passiveByItem: { ordinaryBusinessLoss: 1_000, netRentalRealEstateLoss: 2_000 },
          },
        },
      });
    expect(agis(carrying(3_000))).toEqual([FEDERAL + 6_000, CALIFORNIA + 6_000]);
    expect(formGap(carrying(500))).toMatch(SEVERAL);
  });
});

describe("a loss with the same amount on both returns", () => {
  /* Federal: 20,000 of 70,000 in proportion, 17,143 and 2,857. California: 10,000 and 10,000 fit. */
  it.each([
    ["capital", "8a", "californiaCapitalGain"],
    ["section 1231", "9", "californiaSection1231Gain"],
  ])("a %s loss takes California's part of the one limit", (_, box, field) => {
    const run = withShop({
      boxes: and(box1(-60_000), box, -10_000),
      adjustment: 50_000,
      carried: null,
      sCorporation: true,
      holding: { ...WORKS, stockBasisAtStart: 20_000, [field]: -10_000 },
    });
    expect(agis(run)).toEqual([FEDERAL - 20_000, CALIFORNIA - 20_000]);
  });
});

describe("a section 1231 gain that only California has", () => {
  const shop = (business: number, rental: number, holding: K1["holding"]): K1 => ({
    boxes: and(box1(business), "2", rental),
    holding: { ...holding, californiaSection1231Gain: 5_000 },
  });

  it("counts whichever activity it is from while no loss is held back", () => {
    const run = withShop(shop(20_000, 1_000, WORKS));
    expect(run.files("form-3801")).toBe(false);
    expect(run.pending.pendingFacts).toEqual([]);
    expect(agis(run)).toEqual([FEDERAL + 21_000, CALIFORNIA + 26_000]);
  });

  it("is a gap when its activity decides, and never waits for the federal K-1", () => {
    for (const run of [
      // From the rental it would free the rental's loss, from the business it would not.
      withShop(shop(20_000, -1_000, WORKS)),
      withShop(shop(-3_000, 1_000, {})),
    ]) {
      expect(formGap(run)).toMatch(SEVERAL);
      expect(run.pending.pendingFacts).toEqual([]);
      expect(questionsOf(run).filter((question) => question.includes("kind"))).toEqual([]);
    }
  });
});

describe("a loss that the basis held back in an earlier year, beside other California amounts", () => {
  const shop = (federal: number, california: number, basis: number, earlier: number): K1 => ({
    boxes: [{ box: "9a", amount: federal }],
    carried: null,
    holding: {
      ...WORKS,
      partnershipBasisAtStart: basis,
      californiaCapitalGain: california,
      carriedLosses: { basis: { ordinaryBusinessLoss: earlier } },
      carriedQualifiedBusinessLoss: 0,
      businessCapitalGain: 0,
    },
  });

  /* 3,000 and 1,000 on a basis of 2,500. */
  it("a capital loss is a gap", () => {
    const run = withShop(shop(-1_000, -3_000, 2_500, 1_000));
    expect(capitalGap(run)).toMatch(OWN_BASIS);
    expect(agis(run)).toEqual([FEDERAL - 2_000, undefined]);
  });

  /* The gain lets 1,500 of the 5,000 in on the federal return, and more in California. */
  it("the earlier loss itself is a gap on line 5, with nothing else on Schedule E", () => {
    const run = withShop(shop(1_000, 3_000, 500, 5_000));
    expect(lineFiveGap(run)).toMatch(OWN_BASIS);
    expect(agis(run)).toEqual([FEDERAL - 500, undefined]);
    expect(agis(withShop(shop(1_000, 1_000, 500, 5_000)))).toEqual([
      FEDERAL - 500,
      CALIFORNIA - 500,
    ]);
  });
});

/* 1,000 at the start, 100,000 of income, 100,500 drawn out; California's income is 2,000 less. */
describe("an owner who draws out what the business earns", () => {
  const draws = (more: Partial<K1>, boxes: K1Box[] = []): K1 => {
    const [box, code] = more.sCorporation ? ["16", "D"] : ["19", "A"];
    return {
      boxes: [...box1(100_000), { box, code, amount: 100_500 }, ...boxes],
      adjustment: -2_000,
      ...more,
      holding: { partnershipBasisAtStart: 1_000, stockBasisAtStart: 1_000, ...more.holding },
    };
  };

  it.each([
    ["an investor", {}],
    ["one who works in the partnership", { holding: WORKS, carried: null }],
    ["one who works in the S corporation", { holding: WORKS, carried: null, sCorporation: true }],
  ] as Array<[string, Partial<K1>]>)("has California's income: %s", (_, more) => {
    expect(agis(withShop(draws(more)))).toEqual([FEDERAL + 100_000, CALIFORNIA + 98_000]);
  });

  it("with a loss beside it, the gap is California's basis and not the distribution", () => {
    const loss = [{ box: "9a", amount: -500 }];
    const run = withShop(draws({ holding: { ...WORKS, californiaCapitalGain: -500 } }, loss));
    expect(capitalGap(run)).toMatch(OWN_BASIS);
    expect(capitalGap(run)).not.toMatch(/distributions/);
    expect(agis(run)).toEqual([FEDERAL + 99_500, undefined]);
  });
});

/* Stock basis 1,000, a loan of 20,000: 3,000 more of earlier California losses do not come off one amount. */
it("a shareholder's lower California basis with loans beside it is a gap next to a loss", () => {
  const run = withShop({
    boxes: box1(-2_000),
    adjustment: -500,
    carried: 4_000,
    sCorporation: true,
    holding: {
      stockBasisAtStart: 1_000,
      carriedLosses: { passive: 1_000 },
      loanBalanceAtStart: 20_000,
      debtBasisAtStart: 20_000,
      newLoans: 0,
    },
  });
  expect(formGap(run)).toMatch(OWN_BASIS);
});
