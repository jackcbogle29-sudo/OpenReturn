/*
 * Two lenders and one or two debts. 2025 Pub. 936 Table 1 lines 7-15,
 * Schedule A lines 8a and 8c, and Schedule CA (540) Part II line 8.
 */
import { describe, expect, it } from "vitest";
import { MORTGAGE_KEYS as keys } from "../../../../src/facts/index.js";
import { resolveScheduleAInfo } from "../../../../src/federal/schedule-a/resolveInfo.js";
import { evaluateScenario } from "../../../../src/index.js";
import { makeResolverInputs } from "../../../../src/resolverInputs.js";
import { kariScenario } from "../../../scenarios/synthetic/kari/index.js";

const fact = (key: string, value: unknown) => ({ key, value, category: "mortgage" });
const river = { lenderName: "River", box1: 9000, box2: 700000, box3: "04/15/2020" };
const lake = { lenderName: "Lake", box1: 7000, box2: 700000, box3: "06/15/2025" };
const first = fact("mortgage.form_1098.river", river);
const second = fact("mortgage.form_1098.lake", lake);
const pair = "mortgage.same_debt.lake.river";
const same = fact(pair, true);
const different = fact(pair, false);
const points = "mortgage.form_1098.lake.deductible_points";
const two = [
  fact(first.key, { ...river, box2: 500000 }),
  fact(second.key, { ...lake, box2: 300000, box3: "02/03/2020" }),
];
const averages = (amount: number) => [
  fact(keys.averageBalanceGrandfathered, 0),
  fact(keys.averageBalanceAcquisitionBefore2018, 0),
  fact(keys.averageBalanceAcquisitionAfter2017, amount),
  fact(keys.averageBalanceAllMortgages, amount),
];

type Fact = ReturnType<typeof fact>;
function resolve(facts: Fact[], separate = false) {
  const info = resolveScheduleAInfo(
    makeResolverInputs({
      facts,
      decisions: [
        { decisionKey: "decisions.itemize_vs_standard", decision: "itemized" },
        {
          decisionKey: "decisions.scope.filing_status",
          decision: separate ? "married_filing_separately" : "single",
        },
      ],
    }),
  );
  const asks =
    info.missingInputs?.["schedule-a"]?.filter((key) => key.startsWith("mortgage.")) ?? [];
  return { interest: info.mortgageInterestForm1098, waits: info.mortgageInterestWaits, asks, info };
}

describe("Schedule A, two Forms 1098", () => {
  it("a June refinancing keeps the two interest amounts separate from the deductible part of points", () => {
    const forms = [first, fact(second.key, { ...lake, box6: 1200 }), same];
    expect(resolve(forms)).toMatchObject({ interest: 16000, waits: true, asks: [points] });
    expect(resolve([...forms, fact(points, 0)])).toMatchObject({
      interest: 16000,
      waits: false,
      asks: [],
    });
    expect(resolve([...forms, fact(points, 20)])).toMatchObject({
      interest: 16020,
      waits: false,
      asks: [],
    });
    expect(resolve([...forms, fact(points, 1300)])).toMatchObject({ waits: true, asks: [points] });
  });

  it("settlement points absent from the form go to 8c only after the year's amount is stated", () => {
    const forms = [first, fact(second.key, { ...lake, refinancePoints: 1200 }), same];
    expect(resolve(forms)).toMatchObject({
      interest: 16000,
      waits: true,
      asks: [keys.pointsNotForm1098],
    });
    const result = resolve([...forms, fact(keys.pointsNotForm1098, 20)]);
    expect(result).toMatchObject({ interest: 16000, waits: false, asks: [] });
    expect(result.info.pointsNotForm1098).toBe(20);
  });

  it("knows a transfer from matching account and original date with box 11, in either order", () => {
    const before = fact(first.key, { ...river, accountNumber: "EXAMPLE-RIVER" });
    const after = fact(second.key, {
      ...lake,
      accountNumber: "EXAMPLE-RIVER",
      box3: river.box3,
      box11: "06/15/2025",
    });
    for (const rows of [
      [before, after],
      [after, before],
    ]) {
      expect(resolve(rows)).toMatchObject({ interest: 16000, waits: false, asks: [] });
    }
  });

  it("does not infer a transfer from matching origination dates alone", () => {
    const rows = [first, fact(second.key, { ...lake, box3: river.box3 })];
    expect(resolve(rows)).toMatchObject({ interest: undefined, waits: true, asks: [pair] });
    expect(resolve([...rows, same])).toMatchObject({ interest: 16000, waits: false, asks: [] });
    expect(resolve([...rows, different]).asks).toContain(keys.averageBalanceAllMortgages);
  });

  it("has no debt question when the sum is within the limit, including exactly $750,000", () => {
    const rows = [first, fact(second.key, { ...lake, box2: 50000 })];
    expect(resolve(rows)).toMatchObject({ interest: 16000, waits: false, asks: [] });
  });

  it("asks only for the missing principal of the second loan", () => {
    const rows = [first, fact(second.key, { ...lake, box2: undefined })];
    const principal = second.key + ".principal";
    expect(resolve(rows)).toMatchObject({ interest: undefined, waits: true, asks: [principal] });
    expect(resolve([...rows, fact(principal, 50000)])).toMatchObject({
      interest: 16000,
      waits: false,
    });
  });

  it("two debts require averages: $750,000 / $800,000 = .938 rounded, times $16,000", () => {
    expect(resolve([...two, different]).asks).toEqual(averages(0).map(({ key }) => key));
    expect(resolve([...two, different, ...averages(800000)])).toMatchObject({
      interest: 15008,
      waits: false,
      asks: [],
    });
    expect(resolve([...two, different, ...averages(800000)], true).interest).toBe(7504);
  });

  it("earlier mortgages below the old limit need no new answer", () => {
    const rows = [
      fact(first.key, { ...river, box3: "01/02/2015", box2: 500000 }),
      fact(second.key, { ...lake, box3: "01/02/2016", box2: 300000 }),
    ];
    expect(resolve(rows)).toMatchObject({ interest: 16000, waits: false, asks: [] });
  });

  it("a single paper keeps purchase points and the usual principal and date answers", () => {
    const purchase = { ...river, box6: 1200 };
    expect(resolve([fact(first.key, purchase)])).toMatchObject({
      interest: 10200,
      waits: false,
      asks: [],
    });
    expect(resolve([fact(first.key, { ...river, box2: undefined })]).asks).toEqual([
      keys.outstandingPrincipalForm1098,
    ]);
    expect(resolve([fact(first.key, { ...river, box2: 850000, box3: undefined })]).asks).toEqual([
      keys.originationDateForm1098,
    ]);
  });

  it("includes an older single amount only when confirmed as a separate statement", () => {
    const prior = [
      fact("mortgage.primary_1098", keys.interestForm1098),
      fact(keys.interestForm1098, 9000),
      fact(keys.outstandingPrincipalForm1098, 700000),
    ];
    const current = fact(second.key, { ...lake, box2: 50000 });
    expect(resolve([current, ...prior])).toMatchObject({ interest: 16000, waits: false, asks: [] });
  });

  it("keeps the first paper's answered principal when a second arrives in either order", () => {
    const prior = [
      fact("mortgage.primary_1098", first.key),
      fact(keys.outstandingPrincipalForm1098, 700000),
      fact(first.key, { ...river, box2: undefined }),
    ];
    const current = fact(second.key, { ...lake, box2: 50000 });
    expect(resolve(prior).asks).toEqual([]);
    for (const rows of [
      [...prior, current],
      [current, ...prior],
    ]) {
      expect(resolve(rows)).toMatchObject({ interest: 16000, waits: false, asks: [] });
    }
    const blank = fact(second.key, { ...lake, box2: undefined });
    expect(resolve([blank, ...prior]).asks).toEqual([second.key + ".principal"]);
    expect(resolve([blank, fact(second.key + ".principal", 50000)])).toMatchObject({
      interest: 7000,
      waits: false,
      asks: [],
    });
  });

  it("a third paper names the stop", () => {
    const rows = [first, second, fact("mortgage.form_1098.bay", { ...lake, lenderName: "Bay" })];
    expect(resolve(rows).info.mortgageCreditGap).toMatch(/more than two Forms 1098/i);
  });

  it("does not count a compatibility balance or interest twice", () => {
    const legacy = [
      fact(keys.interestForm1098, 9000),
      fact(keys.outstandingPrincipalForm1098, 700000),
    ];
    expect(resolve(legacy)).toMatchObject({ interest: 9000, waits: false, asks: [] });
    expect(resolve([first, ...legacy])).toMatchObject({ interest: 9000, waits: false, asks: [] });
    expect(resolve([first, second, same, ...legacy])).toMatchObject({
      interest: 16000,
      waits: false,
      asks: [],
    });
  });
});

function filing(rows: Fact[]) {
  const result = evaluateScenario({
    filing: { id: "two-1098s", taxYear: 2025 },
    facts: [
      ...kariScenario.facts.filter(({ category }) => category !== "mortgage"),
      ...rows.map((row) => ({ ...kariScenario.facts[0], id: "f-" + row.key, ...row })),
    ],
    decisions: kariScenario.decisions,
    authEmail: null,
  });
  return (id: string) =>
    result.forms.get(id.split(".")[0])?.fields.find((field) => field.fieldId === id)?.result;
}

it("adds back exactly $992 in Schedule CA column C for two qualifying acquisition debts", () => {
  const field = filing([...two, different, ...averages(800000)]);
  expect(field("schedule-ca.4.page2.interest_8a_additions")).toMatchObject({
    ok: true,
    value: 992,
  });
  expect(field("schedule-ca.4.page2.interest_8e_additions")).toMatchObject({
    ok: true,
    value: 992,
  });
  expect(field("schedule-a.0.line.8a_mortgage_interest_form1098")).toMatchObject({
    ok: true,
    value: 15008,
  });
});

it("leaves California's existing stop when the California limit is exceeded", () => {
  const field = filing([first, second, different, ...averages(1400000)]);
  expect(field("schedule-ca.4.page2.interest_8a_additions")).toMatchObject({
    ok: false,
    unsupported: true,
  });
  expect(field("schedule-a.0.line.8a_mortgage_interest_form1098")).toMatchObject({
    ok: true,
    value: 8576,
  });
});
