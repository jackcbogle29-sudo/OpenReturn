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

describe("Form 1098 before choosing to itemize", () => {
  const mirror = [
    fact("mortgage.primary_1098", first.key),
    fact(keys.interestForm1098, 9000),
    fact(keys.outstandingPrincipalForm1098, 700000),
    fact(keys.originationDateForm1098, river.box3),
  ];

  function compare(rows: Fact[], wagesOnly = false) {
    const facts = kariScenario.facts
      .filter(({ category }) => category !== "mortgage" && (!wagesOnly || category === "identity"))
      .map((row) => (row.key === "identity.ssn" ? { ...row, value: "666-00-0304" } : row));
    const inputs = [
      ...facts,
      ...rows.map((row) => ({ ...kariScenario.facts[0], id: "f-" + row.key, ...row })),
    ];
    if (wagesOnly) {
      inputs.push({
        ...kariScenario.facts.find((row) => row.category === "wages")!,
        value: {
          employerName: "Example",
          employerEin: "00-0000001",
          box1: 100000,
          box2: 0,
          box3: 100000,
          box5: 100000,
        },
      });
    }
    const result = evaluateScenario({
      filing: { id: "unsettled-1098", taxYear: 2025 },
      facts: inputs,
      decisions: kariScenario.decisions.filter(
        ({ decisionKey }) =>
          !["decisions.itemize_vs_standard", "decisions.scope.must_file_schedule_a"].includes(
            decisionKey,
          ),
      ),
    });
    const { items, comparison } = result.deductions;
    return {
      item: items.find((entry) => entry.id === "mortgage_interest"),
      federal: comparison?.federal,
    };
  }

  it("keeps the full interest as an upper estimate for a loan over the limit", () => {
    const rows = [
      fact(first.key, { ...river, box2: 900000 }),
      ...mirror.filter((row) => row.key !== keys.outstandingPrincipalForm1098),
      fact(keys.outstandingPrincipalForm1098, 900000),
    ];
    const run = compare(rows);
    expect(run.item).toMatchObject({ status: "for_cpa", amount: 9000, missing: [] });
    // $37,940 of taxes + $70,500 of gifts + $9,000 mortgage interest.
    expect(run.federal).toMatchObject({ itemized: 117440, standard: 15750 });
    expect(rows[0].value).toMatchObject({ box2: 900000 });
  });

  it("names an empty principal even when the compatibility key exists", () => {
    const rows = [
      fact(first.key, { ...river, box2: undefined }),
      fact(keys.outstandingPrincipalForm1098, null),
      ...mirror.filter((row) => row.key !== keys.outstandingPrincipalForm1098),
    ];
    expect(compare(rows).item).toMatchObject({
      status: "open",
      missing: [keys.outstandingPrincipalForm1098],
    });
    const answer = fact(keys.outstandingPrincipalForm1098, 700000);
    expect(compare([answer, ...rows]).item).toMatchObject({
      status: "exact",
      amount: 9000,
      missing: [],
    });
  });

  it("keeps a missing date open and reads the answer", () => {
    const rows = [
      fact(first.key, { ...river, box2: 900000, box3: undefined }),
      fact(keys.originationDateForm1098, null),
      fact(keys.outstandingPrincipalForm1098, 900000),
      fact(keys.interestForm1098, 9000),
    ];
    expect(compare(rows).item).toMatchObject({
      status: "open",
      missing: [keys.originationDateForm1098],
    });
    expect(compare([fact(keys.originationDateForm1098, "01/02/2015"), ...rows]).item).toMatchObject(
      { status: "exact", amount: 9000 },
    );
  });

  it("uses both lenders in the comparison and asks whether the debt is the same", () => {
    for (const rows of [
      [first, second, ...mirror],
      [second, first],
    ]) {
      const run = compare(rows);
      expect(run.item).toMatchObject({ status: "open", amount: 16000, missing: [pair] });
      expect(run.federal?.itemized).toBe(124440);
    }
    expect(compare([first, second, same, ...mirror]).item).toMatchObject({
      status: "exact",
      amount: 16000,
      missing: [],
    });
  });

  it("asks only the unanswered balance and points, before the same-debt question", () => {
    const blank = fact(second.key, { ...lake, box2: undefined, box6: 1200 });
    const principal = second.key + ".principal";
    const run = compare([first, blank, ...mirror]);
    expect(run.item?.status).toBe("open");
    expect(run.item?.missing.slice().sort()).toEqual([points, principal].sort());
    expect(run.federal?.itemized).toBe(124440);
    const answered = [first, blank, ...mirror, fact(principal, 700000), fact(points, 50)];
    expect(compare(answered).item).toMatchObject({
      status: "open",
      amount: 16050,
      missing: [pair],
    });
    expect(compare([...answered, same]).federal?.itemized).toBe(124490);
  });

  it("asks for the deductible part of settlement points even after the debt is identified", () => {
    const rows = [first, fact(second.key, { ...lake, refinancePoints: 1200 }), same, ...mirror];
    expect(compare(rows).item).toMatchObject({ status: "open", missing: [keys.pointsNotForm1098] });
    expect(compare([...rows, fact(keys.pointsNotForm1098, 0)]).item).toMatchObject({
      status: "exact",
      amount: 16000,
    });
  });

  it("counts a confirmed older loan once beside a new statement", () => {
    const rows = [
      fact("mortgage.primary_1098", keys.interestForm1098),
      fact(keys.interestForm1098, 9000),
      fact(keys.outstandingPrincipalForm1098, 700000),
      second,
    ];
    const run = compare(rows);
    expect(run.item).toMatchObject({
      status: "open",
      amount: 16000,
      missing: ["mortgage.same_debt.lake.legacy"],
    });
    expect(run.federal?.itemized).toBe(124440);
  });

  it("hands definite excess debt to the CPA and varies the whole interest in a close comparison", () => {
    const rows = [...two, different, ...mirror];
    const run = compare(rows, true);
    expect(run.item).toMatchObject({ status: "for_cpa", amount: 16000, missing: [] });
    expect(run.federal).toMatchObject({
      itemized: 16000,
      standard: 15750,
      recommendation: "itemize",
      decidingItems: ["mortgage_interest"],
    });
    const actual = compare([...rows, ...averages(800000)]);
    expect(actual.item).toMatchObject({ status: "exact", amount: 15008, missing: [] });
    expect(actual.federal?.itemized).toBe(123448);
  });
});
