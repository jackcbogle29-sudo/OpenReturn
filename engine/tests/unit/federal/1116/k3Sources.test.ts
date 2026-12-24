/*
 * Schedule K-3 as Form 1116 sources, one K-1 at a time (1116/k3Sources.ts).
 * The whole return is in tests/integration/passThroughScheduleK3.test.ts.
 */

import { describe, expect, it } from "vitest";
import {
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeTrustK1FactKey,
  type K1Box,
  type K1FactValue,
  type K1HoldingFactValue,
  type K1ScheduleK3,
} from "../../../../src/facts/index.js";
import {
  k1ForeignTax,
  k1GrossIncome,
  k3InterestGap,
} from "../../../../src/federal/1116/k3Sources.js";
import { passThroughEntitiesOnReturn } from "../../../../src/federal/passThrough/items.js";
import { routeEntities } from "../../../../src/federal/passThrough/routing.js";

const KEYS = {
  "1065": makePartnershipK1FactKey,
  "1120-S": makeSCorporationK1FactKey,
  "1041": makeTrustK1FactKey,
};

interface Entry {
  form?: keyof typeof KEYS;
  partner?: {
    partnerType?: "general" | "limited";
    profitPercent?: number;
    capitalPercent?: number;
  };
  boxes?: K1Box[];
  schedule?: K1ScheduleK3;
  attached?: boolean;
  holding?: K1HoldingFactValue;
}

/* The K-1s after the limits and the routes, named K-1 0, K-1 1, ...: owners with basis who do not work in them. */
function routed(...entries: Entry[]) {
  const facts = entries.flatMap((entry, index) => {
    const { form = "1065", partner, boxes, schedule, attached, holding } = entry;
    const value = {
      partnerType: "limited",
      profitPercent: 2,
      capitalPercent: 2,
      ...partner,
      form,
      entityName: `K-1 ${index}`,
      entityEin: "00-0001066",
      boxes: boxes ?? [{ box: form === "1120-S" ? "4" : "5", amount: 10000 }],
      scheduleK3: schedule,
      scheduleK3Attached: attached ?? schedule !== undefined,
    } as K1FactValue;
    const answers: K1HoldingFactValue = {
      materiallyParticipated: false,
      netIncomeSource: "none",
      allInvestmentAtRisk: true,
      partnershipBasisAtStart: 50000,
      stockBasisAtStart: 50000,
      ...holding,
    };
    return [
      { key: KEYS[form](String(index)), category: "k1", value },
      { key: makeK1HoldingFactKey(String(index)), category: "k1", value: answers },
    ];
  });
  return routeEntities(passThroughEntitiesOnReturn(facts, false).entities, {});
}

const k3 = (foreignIncome: K1ScheduleK3["foreignIncome"], more: Partial<K1ScheduleK3> = {}) => ({
  foreignIncome,
  otherParts: false,
  ...more,
});
const ITALY = { country: "Italy", interest: 600, foreignTax: 60 };

describe("the sources of one Schedule K-3", () => {
  it("a country with interest and dividends is one source, its tax in the other column", () => {
    const row = {
      country: "Italy",
      interest: 600,
      ordinaryDividends: 100,
      qualifiedDividends: 300,
    };
    const { sources, waiting, gap } = k1ForeignTax(
      routed({ schedule: k3([{ ...row, foreignTax: 90 }]) }),
    );
    expect([waiting, gap]).toEqual([false, undefined]);
    expect(sources).toMatchObject([
      {
        factKey: makePartnershipK1FactKey("0"),
        payer: "K-1 0",
        country: "Italy",
        category: "passive",
        incomeKind: "other",
        incomeTypes: ["Dividends", "Interest"],
        grossIncome: 1000,
        qualifiedDividends: 300,
        foreignTaxPaid: 90,
        onPayeeStatement: true,
      },
    ]);
  });

  it("splits the deductions by gross income to the dollar, and leaves out an empty row", () => {
    const rows = [ITALY, { country: "Malta" }, { country: "Spain", interest: 300 }];
    const { sources } = k1ForeignTax(routed({ schedule: k3(rows, { relatedDeductions: 100 }) }));
    // 100 × 600/900 = 67, and the rest.
    expect(sources.map((each) => [each.country, each.definitelyRelatedExpenses])).toEqual([
      ["Italy", 67],
      ["Spain", 33],
    ]);
  });

  it("keeps deductions that have no income row, with no country", () => {
    const { sources } = k1ForeignTax(routed({ schedule: k3([], { relatedDeductions: 100 }) }));
    expect(sources).toMatchObject([
      { country: undefined, grossIncome: 0, foreignTaxPaid: 0, definitelyRelatedExpenses: 100 },
    ]);
  });

  it("puts a section 901(j) country in its own category, so the election does not apply", () => {
    const { sources } = k1ForeignTax(routed({ schedule: k3([{ ...ITALY, country: "Syria" }]) }));
    expect(sources[0].category).toBe("section_901j");
  });

  it("adds an S corporation's rows and a trust's own taxes", () => {
    const { sources } = k1ForeignTax(
      routed(
        { form: "1120-S", schedule: k3([ITALY]) },
        { form: "1041", boxes: [{ box: "14", code: "B", amount: 40 }] },
      ),
    );
    expect(sources.map((each) => [each.payer, each.foreignTaxPaid])).toEqual([
      ["K-1 1", 40],
      ["K-1 0", 60],
    ]);
  });
});

describe("the taxes are not known", () => {
  const TAX = { box: "21", amount: 60 };
  const interest = { box: "5", amount: 10000 };

  it("waits for a schedule: attached, or a foreign tax on the K-1", () => {
    const waitsOn = (entry: Entry) => k1ForeignTax(routed(entry)).waitsOn;
    expect(waitsOn({ attached: true })).toEqual([makePartnershipK1FactKey("0")]);
    expect(waitsOn({ boxes: [interest, TAX] })).toEqual([makePartnershipK1FactKey("0")]);
    expect(waitsOn({})).toEqual([]);
  });

  it("waits for the basis answer that a foreign tax needs", () => {
    // The year's income does not cover the tax, so the basis at the start decides.
    const holding = { partnershipBasisAtStart: undefined };
    const boxes = [{ box: "5", amount: 50 }, TAX];
    const { sources, waitsOn } = k1ForeignTax(routed({ boxes, holding, schedule: k3([ITALY]) }));
    expect([sources, waitsOn]).toEqual([[], [makeK1HoldingFactKey("0")]]);
  });

  it("is a gap when a tax carried from an earlier year is allowed now", () => {
    const holding = { carriedLosses: { basis: { foreignTaxes: 25 } } };
    const { sources, gap } = k1ForeignTax(routed({ holding }));
    expect(sources).toEqual([]);
    expect(gap).toContain("the basis limit changes the foreign taxes allowed this year");
  });
});

describe("line 3e and line 4b from the K-1s", () => {
  const business = [
    { box: "1", amount: -4000 },
    { box: "5", amount: 3000 },
    { box: "8", amount: -1500 },
    { box: "9a", amount: 5000 },
  ];

  it("counts the schedule's total less the interest, dividends and gains on their own lines", () => {
    const schedule = k3([], { totalGrossIncome: 20000 });
    // 20,000 − 3,000 − 5,000; the box 8 loss is no gross income.
    expect(k1GrossIncome(routed({ boxes: business, schedule }))).toEqual({ k1GrossIncome: 12000 });
  });

  it("needs no total with no income on Schedule E, asks for one the schedule has, and is a gap without one", () => {
    const read = k3([]);
    expect(k1GrossIncome(routed({}, { schedule: read }))).toEqual({ k1GrossIncome: 0 });
    expect(k1GrossIncome(routed({ boxes: business, schedule: read }))).toEqual({
      k1GrossIncomeWaitsOn: [makePartnershipK1FactKey("0")],
    });
    expect(k1GrossIncome(routed({ schedule: read }, { boxes: business }))).toMatchObject({
      k1GrossIncome: { unsupported: true, reason: expect.stringContaining("K-1 1 (partnership") },
    });
  });

  it("takes a trust's boxes 5 to 8 as they stand: a trust sends no schedule", () => {
    const boxes = [
      { box: "1", amount: 900 },
      { box: "5", amount: 700 },
      { box: "7", amount: 40 },
    ];
    expect(k1GrossIncome(routed({ form: "1041", boxes }))).toEqual({ k1GrossIncome: 740 });
  });

  /* Italy's 600 of the partnership's 2,000 of gross income, and 100 of interest expense. */
  const lender = k3([ITALY], { interestExpense: 100, totalGrossIncome: 2000 });
  const interestOf = (entry: Entry) => {
    const entities = routed({ schedule: lender, ...entry });
    const [source] = k1ForeignTax(entities).sources;
    return k3InterestGap(entities) ?? source?.interestExpense ?? k1GrossIncome(entities);
  };

  it("a limited partner with less than 10% shares the interest by the partnership's gross income", () => {
    expect(interestOf({})).toBe(30);
    // No more than the whole: a total below its own foreign part is a mistake.
    expect(interestOf({ schedule: { ...lender, totalGrossIncome: 0 } })).toBe(100);
    // The investment interest of box 13 code H is on Schedule A line 9 or not deducted.
    const boxes = [
      { box: "5", amount: 2000 },
      { box: "13", code: "H", amount: 90 },
    ];
    expect(interestOf({ boxes })).toBe(3);
    const trades = { boxes, holding: { tradesFinancialInstruments: true } };
    expect(interestOf(trades)).toContain("the investment interest of a fund that trades");
  });

  it("asks for the total gross income only when there is foreign income to share with", () => {
    const untold = { ...lender, totalGrossIncome: undefined };
    expect(k1GrossIncome(routed({ schedule: untold }))).toEqual({
      k1GrossIncomeWaitsOn: [makePartnershipK1FactKey("0")],
    });
    const domestic = routed({ schedule: { ...untold, foreignIncome: [] } });
    expect(k1GrossIncome(domestic)).toEqual({ k1GrossIncome: 0 });
    expect(k3InterestGap(domestic)).toBeUndefined();
  });

  it.each<[string, Entry]>([
    ["a general partner", { partner: { partnerType: "general" } }],
    ["a share of 10%", { partner: { profitPercent: 10 } }],
    ["10% of the capital", { partner: { capitalPercent: 10 } }],
    ["a share the K-1 does not state", { partner: { capitalPercent: undefined } }],
    ["an interest that ended", { partner: { profitPercent: 0, capitalPercent: 0 } }],
    ["an S corporation", { form: "1120-S" }],
  ])("%s: the asset method, a gap even with no foreign income", (_, entry) => {
    const schedule = k3([], { interestExpense: 100 });
    expect(k3InterestGap(routed({ schedule, ...entry }))).toContain("the owner's assets");
    expect(k3InterestGap(routed({ schedule: k3([ITALY]), ...entry }))).toBeUndefined();
  });
});
