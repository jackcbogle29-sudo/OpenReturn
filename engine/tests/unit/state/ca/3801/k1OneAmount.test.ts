/*
 * Column (c) of a California Schedule K-1 is stated in one amount, and FTB 3801 needs
 * each passive activity's: where it goes with several activities, with none on the
 * federal K-1, and in a publicly traded partnership, which is one pool. Worked by hand.
 */

import { describe, expect, it } from "vitest";
import {
  INVESTMENT_INTEREST_KEYS,
  makeK1HoldingFactKey,
  makeTrustK1FactKey,
  SECTION_1231_KEYS,
} from "../../../../../src/facts/index.js";
import {
  agis,
  box1,
  CALIFORNIA,
  FEDERAL,
  federalAgi,
  gapOn,
  LINE_3,
  lineFiveGap,
  row,
  side1,
  withK1s,
  WORKS,
  worksheetRow,
  type K1,
} from "../../../../helpers/californiaK1Return.js";

const TWO = [
  { box: "1", amount: 3_000 },
  { box: "2", amount: 500 },
];
const formGap = (run: ReturnType<typeof withK1s>) => gapOn(run, "form-3801", `0.line.${LINE_3}`);

describe("two activities with one adjustment", () => {
  /* "If line 3 shows income, all of your losses are allowed" (ca-3801-inst-2025::sec::part-i::b01). */
  it("files nothing while the K-1 has income whichever activity it is", () => {
    const run = withK1s({ Both: { boxes: TWO, adjustment: -1_000 } });
    expect(run.files("form-3801")).toBe(false);
    expect(agis(run)).toEqual([FEDERAL + 3_500, CALIFORNIA + 2_500]);
  });

  it("is a gap when California has a loss, or can have one beside a business the owner works in", () => {
    expect(formGap(withK1s({ Both: { boxes: TWO, adjustment: -4_000 } }))).toMatch(
      /Both Fund.*more than one activity/,
    );
    // The rental can have lost up to 2,000, and the business's income does not free it.
    const worked = withK1s({
      Both: {
        boxes: [...box1(20_000), { box: "2", amount: 1_000 }],
        adjustment: -3_000,
        holding: WORKS,
      },
    });
    expect(formGap(worked)).toMatch(/Both Fund.*more than one activity/);
  });
});

describe("a publicly traded partnership with two activities is one pool", () => {
  const units = (more: Partial<K1>): K1 => ({
    boxes: TWO,
    header: { publiclyTraded: true },
    ...more,
  });

  it("takes the adjustment and the carried loss whole", () => {
    const run = withK1s({ Units: units({ adjustment: -1_000 }) });
    expect(run.files("form-3801")).toBe(false);
    expect(agis(run)).toEqual([FEDERAL + 3_500, CALIFORNIA + 2_500]);
    const carried = withK1s({ Units: units({ adjustment: -1_000, carried: 1_000 }) });
    expect(worksheetRow(carried, 1)).toEqual([1_500, 3_500]);
    expect(agis(carried)).toEqual([FEDERAL + 3_500, CALIFORNIA + 1_500]);
    // 3,500 - 1,000 - 4,000: 1,500 of the carried loss waits for 2026.
    const more = withK1s({ Units: units({ adjustment: -1_000, carried: 4_000 }) });
    expect(agis(more)).toEqual([FEDERAL + 3_500, CALIFORNIA]);
  });

  it("gives FTB 3526 line 4a its net income", () => {
    const run = withK1s({ Units: units({ adjustment: 200 }) }, [
      row("investment_income", INVESTMENT_INTEREST_KEYS.expensePaid, 2_000),
      row("investment_income", INVESTMENT_INTEREST_KEYS.disallowedCarryover, 0),
      row("investment_income", INVESTMENT_INTEREST_KEYS.caDisallowedCarryover, 0),
    ]);
    const lineOf = (form: string) => Number(run.value(form, "0.line.4a_gross_investment_income"));
    expect(lineOf("form-3526") - lineOf("form-4952")).toBe(200);
  });
});

describe("a California amount where the federal K-1 has none", () => {
  const loss = { boxes: box1(-4_000) };

  it("is a passive loss of an owner who does not work in the business", () => {
    const alone = withK1s({ Quiet: { boxes: [], adjustment: -3_000 } });
    expect(alone.files("form-3801")).toBe(true);
    expect(agis(alone)).toEqual([FEDERAL, CALIFORNIA]);
    const beside = withK1s({ Quiet: { boxes: box1(0), adjustment: -3_000 }, Loss: loss });
    expect(side1(beside, LINE_3)).toBe(-7_000);
    expect(agis(beside)).toEqual([FEDERAL, CALIFORNIA]);
  });

  it("is passive income that frees another loss", () => {
    const run = withK1s({ Quiet: { boxes: box1(0), adjustment: 2_000 }, Loss: loss });
    expect([worksheetRow(run, 1), worksheetRow(run, 2)]).toEqual([
      [2_000, 0],
      [-2_000, 0],
    ]);
    expect(agis(run)).toEqual([FEDERAL, CALIFORNIA]);
  });

  it("a loss carried from 2024 counts with nothing in boxes 1 to 3 this year", () => {
    const income = { boxes: box1(6_000) };
    const californiaAlone = withK1s({ Quiet: { boxes: box1(0), carried: 5_000 }, Income: income });
    expect(agis(californiaAlone)).toEqual([FEDERAL + 6_000, CALIFORNIA + 1_000]);
    const both = withK1s({
      Quiet: {
        boxes: [],
        carried: 2_000,
        holding: {
          carriedLosses: { passive: 7_000, passiveByItem: { ordinaryBusinessLoss: 7_000 } },
        },
      },
      Income: income,
    });
    expect(agis(both)).toEqual([FEDERAL, CALIFORNIA + 4_000]);
  });

  /* 1,000 and 5,000 against the 4,000: Schedule D-1 has the 5,000. */
  it("a section 1231 gain of California alone frees a loss too", () => {
    const run = withK1s(
      { Gain: { boxes: box1(1_000), holding: { californiaSection1231Gain: 5_000 } }, Loss: loss },
      [row("business_property_sale", SECTION_1231_KEYS.nonrecapturedLosses, 0)],
    );
    expect(side1(run, LINE_3)).toBe(2_000);
    expect(agis(run)).toEqual([FEDERAL, CALIFORNIA + 2_000]);
  });

  it("for an owner who works in the business, is the business's when box 1 prints 0, and else a gap", () => {
    const printed = withK1s({ Works: { boxes: box1(0), adjustment: -3_000, holding: WORKS } });
    expect(agis(printed)).toEqual([FEDERAL, CALIFORNIA - 3_000]);
    const run = withK1s({ Works: { boxes: [], adjustment: -3_000, holding: WORKS } });
    expect(lineFiveGap(run)).toMatch(/Works Fund.*from the business you work in or from a rental/);
  });

  /* irs-1041k1-inst-2025::sec::box-5-other-portfolio-and-nonbusiness-income::b01: no rules for a beneficiary's loss. */
  it("a trust's loss where the federal K-1 has income is a gap", () => {
    const trust = (adjustment: number) =>
      withK1s({}, [
        row("k1", makeTrustK1FactKey("elm"), {
          form: "1041",
          entityName: "Elm Trust",
          entityEin: "00-0017999",
          isEstate: false,
          boxes: [{ box: "7", amount: 1_000 }],
        }),
        row("k1", makeK1HoldingFactKey("elm"), {
          owner: "taxpayer",
          californiaScheduleEAdjustment: adjustment,
        }),
      ]);
    const lost = trust(-3_000);
    expect(federalAgi(lost)).toBe(FEDERAL + 1_000);
    expect(lineFiveGap(lost)).toMatch(/Elm Trust.*beneficiary/);
    expect(agis(trust(-400))).toEqual([FEDERAL + 1_000, CALIFORNIA + 600]);
  });
});
