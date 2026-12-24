/*
 * California's own loss limits on a Schedule K-1: "you must first apply the basis,
 * at-risk, and the passive activity loss limitations before such losses/deductions can
 * be deducted on your California return"
 * (ca-565-sched-k1-inst-2025::sec::schedule-k-1-565::b01). California's basis is not
 * asked for: the federal one serves while it holds nothing back, and with the same
 * amounts on both returns ("California tax law conforms to federal tax law concerning
 * basis limitations", ::basis-rules::b01). Every amount was worked by hand first.
 */

import { describe, expect, it } from "vitest";
import { makeK1HoldingFactKey, SECTION_1231_KEYS } from "../../../../../src/facts/index.js";
import {
  agis,
  box1,
  CALIFORNIA,
  californiaAgi,
  FEDERAL,
  federalAgi,
  gapOn,
  LINE_3,
  lineFiveGap,
  questionsOf,
  row,
  side1,
  withK1s,
  WORKS,
  worksheetRow,
  type K1,
} from "../../../../helpers/californiaK1Return.js";

const OWN_BASIS = /Shop Fund.*California's own basis/;
const LINE_7 = "0.line.7_net_section_1231_gain_loss";
const NO_EARLIER_LOSS = row("business_property_sale", SECTION_1231_KEYS.nonrecapturedLosses, 0);

describe("a business the owner works in", () => {
  /* No bonus depreciation in California: 60,000 less 50,000. The basis of 20,000 cuts the federal loss alone. */
  const shop: K1 = {
    boxes: box1(-60_000),
    adjustment: 50_000,
    carried: null,
    sCorporation: true,
    holding: { ...WORKS, stockBasisAtStart: 20_000 },
  };

  it("deducts California's loss, not column (c) on top of the limited federal one", () => {
    const run = withK1s({ Shop: shop });
    expect(run.files("form-3801")).toBe(false);
    expect(run.value("schedule-ca", "0.line.b5_additions")).toBe(10_000);
    expect(agis(run)).toEqual([FEDERAL - 20_000, CALIFORNIA - 10_000]);
  });

  it("the same on FTB 3801, next to a passive loss", () => {
    const run = withK1s({ Shop: shop, Fund: { boxes: box1(-3_000) } });
    expect(side1(run, LINE_3)).toBe(-3_000);
    expect(worksheetRow(run, 1)).toEqual([-10_000, -20_000]);
    expect(agis(run)).toEqual([FEDERAL - 20_000, CALIFORNIA - 10_000]);
  });

  const works = (amount: number, adjustment: number, basis: number): K1 => ({
    boxes: box1(amount),
    adjustment,
    carried: null,
    holding: { ...WORKS, partnershipBasisAtStart: basis },
  });

  it("a California loss above the basis is a gap, on line 5 and on FTB 3801", () => {
    const alone = withK1s({ Shop: works(-20_000, -5_000, 22_000) });
    expect(alone.files("form-3801")).toBe(false);
    expect(lineFiveGap(alone)).toMatch(OWN_BASIS);
    expect(federalAgi(alone)).toBe(FEDERAL - 20_000);
    expect(californiaAgi(alone)).toBeUndefined();
    const beside = withK1s({ Shop: works(-20_000, -5_000, 22_000), Fund: { boxes: box1(-3_000) } });
    expect(side1(beside, LINE_3)).toBe(-3_000);
    expect(lineFiveGap(beside)).toMatch(OWN_BASIS);
  });

  it("a loss of an earlier year that the basis held back is a gap when column (c) is not 0", () => {
    const carried = (adjustment: number) =>
      withK1s({
        Shop: {
          ...works(30_000, adjustment, 0),
          holding: {
            ...WORKS,
            partnershipBasisAtStart: 0,
            carriedLosses: { basis: { ordinaryBusinessLoss: 15_000 } },
            carriedQualifiedBusinessLoss: 0,
          },
        },
      });
    expect(lineFiveGap(carried(400))).toMatch(OWN_BASIS);
    expect(agis(carried(0))).toEqual([FEDERAL + 15_000, CALIFORNIA + 15_000]);
  });

  it("the same amounts take what the federal limit allows, and a limit that cuts nothing changes nothing", () => {
    expect(agis(withK1s({ Shop: works(-20_000, 0, 5_000) }))).toEqual([
      FEDERAL - 5_000,
      CALIFORNIA - 5_000,
    ]);
    expect(agis(withK1s({ Shop: works(-20_000, -5_000, 90_000) }))).toEqual([
      FEDERAL - 20_000,
      CALIFORNIA - 25_000,
    ]);
  });

  /* A gain that California counts differently moves the basis, so the loss it allows too. */
  it("a capital gain that differs is a difference too, once the basis holds back a loss", () => {
    const withGain = (californiaCapitalGain: number) =>
      withK1s({
        Shop: {
          ...works(-10_000, 0, 0),
          boxes: [...box1(-10_000), { box: "9a", amount: 5_000 }],
          holding: { ...WORKS, partnershipBasisAtStart: 0, californiaCapitalGain },
        },
      });
    expect(lineFiveGap(withGain(6_000))).toMatch(OWN_BASIS);
    expect(lineFiveGap(withGain(5_000))).toBeUndefined();
  });

  /* Schedule D (540) and Schedule D-1 take California's whole amount, 3,000 for a federal 1,000. */
  it.each([
    ["capital", "9a", "californiaCapitalGain", "schedule-d-ca", "3.line.11"],
    ["section 1231", "10", "californiaSection1231Gain", "schedule-d-1", LINE_7],
  ])(
    "a %s loss that only California's K-1 has above the basis is a gap",
    (...[, box, field, form, id]) => {
      const withBasis = (partnershipBasisAtStart: number) =>
        withK1s(
          {
            Shop: {
              boxes: [{ box, amount: -1_000, kind: "business" }],
              carried: null,
              holding: { ...WORKS, partnershipBasisAtStart, [field]: -3_000 },
            },
          },
          [NO_EARLIER_LOSS],
        );
      const short = withBasis(1_500);
      expect(gapOn(short, form, id)).toMatch(/Shop Fund.*California's own limit/);
      expect(agis(short)).toEqual([FEDERAL - 1_000, undefined]);
      expect(agis(withBasis(5_000))).toEqual([FEDERAL - 1_000, CALIFORNIA - 3_000]);
    },
  );

  it("asks for the basis when only California has a loss", () => {
    const run = withK1s({
      Shop: {
        ...works(1_000, -5_000, 0),
        holding: { ...WORKS, partnershipBasisAtStart: undefined },
      },
    });
    expect(questionsOf(run)).toContain(`${makeK1HoldingFactKey("Shop")} partnershipBasisAtStart`);
    expect(federalAgi(run)).toBe(FEDERAL + 1_000);
    expect(californiaAgi(run)).toBeUndefined();
  });
});

describe("a passive K-1 with the same amounts on both returns", () => {
  const limited: K1 = { boxes: box1(-8_000), holding: { partnershipBasisAtStart: 5_000 } };

  it("a loss above the basis: what the federal limit allowed", () => {
    expect(agis(withK1s({ Shop: limited }))).toEqual([FEDERAL, CALIFORNIA]);
    const run = withK1s({ Shop: limited, Income: { boxes: box1(20_000) } });
    expect(side1(run, "2b_other_passive_net_loss")).toBe(5_000);
    expect(agis(run)).toEqual([FEDERAL + 15_000, CALIFORNIA + 15_000]);
  });

  it("a loss that the basis held back in an earlier year", () => {
    const run = withK1s({
      Shop: {
        boxes: box1(-1_000),
        holding: { carriedLosses: { basis: { ordinaryBusinessLoss: 2_000 } } },
      },
      Income: { boxes: box1(20_000) },
    });
    expect(agis(run)).toEqual([FEDERAL + 17_000, CALIFORNIA + 17_000]);
  });
});

/* 5,000 of income uses 2,000 of an earlier year's loss on the federal return, and California's is not known. */
it("passive income next to a loss that the basis held back earlier: line 5 is a gap when an amount differs", () => {
  const shop = (adjustment: number) =>
    withK1s({
      Shop: {
        boxes: box1(5_000),
        adjustment,
        holding: { carriedLosses: { basis: { ordinaryBusinessLoss: 2_000 } } },
      },
    });
  expect(lineFiveGap(shop(300))).toMatch(OWN_BASIS);
  expect(agis(shop(0))).toEqual([FEDERAL + 3_000, CALIFORNIA + 3_000]);
});

describe("California's carried loss above the federal one", () => {
  /* Earlier California losses may have used up more basis: 10,000 less 5,000 does not cover this year's 9,000. */
  const shop = (basis: number): K1 => ({
    boxes: box1(-4_000),
    adjustment: -5_000,
    carried: 6_000,
    holding: { carriedLosses: { passive: 1_000 }, partnershipBasisAtStart: basis },
  });
  const income = { boxes: box1(20_000) };

  it("lowers the basis that California's loss of this year needs", () => {
    const short = withK1s({ Shop: shop(10_000), Income: income });
    expect(gapOn(short, "form-3801", `0.line.${LINE_3}`)).toMatch(OWN_BASIS);
    // 20,000 less 9,000 and 6,000.
    const covered = withK1s({ Shop: shop(14_000), Income: income });
    expect(agis(covered)).toEqual([FEDERAL + 15_000, CALIFORNIA + 5_000]);
  });
});

describe("a section 1231 loss of a publicly traded partnership", () => {
  const pipeline = (adjustment: number, ordinary = 3_000): K1 => ({
    boxes: [
      { box: "1", amount: ordinary },
      { box: "10", amount: -50 },
    ],
    adjustment,
    header: { publiclyTraded: true },
    holding: { californiaSection1231Gain: -50 },
  });

  it("counts in full with an overall gain, on Schedule D-1 as on Form 4797", () => {
    const same = withK1s({ Pipe: pipeline(0) }, [NO_EARLIER_LOSS]);
    expect(agis(same)).toEqual([FEDERAL + 2_950, CALIFORNIA + 2_950]);
    const differs = withK1s({ Pipe: pipeline(400) }, [NO_EARLIER_LOSS]);
    expect(agis(differs)).toEqual([FEDERAL + 2_950, CALIFORNIA + 3_350]);
  });

  /* 20 of income against 50: the federal pool holds back 30, California's (income of 0) all of it. */
  it("is a gap when California holds back another part of it", () => {
    const run = withK1s({ Pipe: pipeline(-20, 20) }, [NO_EARLIER_LOSS]);
    expect(gapOn(run, "form-3801", `0.line.${LINE_3}`)).toMatch(/Pipe Fund.*section 1231/);
  });
});
