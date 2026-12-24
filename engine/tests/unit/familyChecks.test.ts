/* The checks of a family find a wrong recipe: each case breaks tillbrook in one place. */

import { describe, expect, it } from "vitest";
import { ana } from "../helpers/changedFamily.js";
import { drawDocument } from "../scenarios/documents/layout.js";
import { lastYearProblems } from "../scenarios/families/checkLastYear.js";
import { documentProblems, recipeProblems } from "../scenarios/families/checkRecipe.js";
import { defineFamily } from "../scenarios/families/defineFamily.js";
import { source, type Family } from "../scenarios/families/family.js";
import { familyDocuments } from "../scenarios/families/familyDocuments.js";
import { ISSUERS, ownIssuer } from "../scenarios/families/issuers.js";
import { lastYearFacts } from "../scenarios/families/lastYearFacts.js";
import { federalTax2024 } from "../scenarios/families/tax2024.js";
import { tillbrook } from "../scenarios/families/tillbrook/index.js";

/* tillbrook with one change. Its first source is the W-2 of Marrowfield, its third a 1099-INT. */
function broken(change: (family: Family) => void) {
  const family = structuredClone(tillbrook.family);
  change(family);
  return family;
}
/* A policy of the Marketplace for all of a year. */
const policy = (year: number) => ({
  ...{ marketplaceId: "CA-90-0001", policyNumber: `MF-${year}-1` },
  ...{ policyStartDate: `01/01/${year}`, policyEndDate: `12/31/${year}` },
  coveredIndividuals: [
    { name: "Devon Tillbrook", startDate: `01/01/${year}`, endDate: `12/31/${year}` },
  ],
  months: Array.from({ length: 12 }, () => ({
    ...{ enrollmentPremium: 500, slcspPremium: 480, advancePayment: 200 },
  })),
  annualTotals: { enrollmentPremium: 6000, slcspPremium: 5760, advancePayment: 2400 },
});
const box = (family: Family, source: number, year: "lastYear" | "thisYear", boxes: object) =>
  Object.assign(family.sources[source]![year]!, boxes);

describe("the checks of a recipe", () => {
  const recipe = (family: Family) =>
    recipeProblems(defineFamily(family, tillbrook.expected, tillbrook.lastYearCheck));

  it("pass a copy with no change", () => {
    expect(recipe(broken(() => {}))).toEqual([]);
  });

  it.each<[string, (family: Family) => void, RegExp]>([
    ["a phone that is not made up", (family) => (family.phone = "559-441-0153"), /phone/],
    [
      "another family's SSN",
      (family) => family.answers.push(["other", "note", "400-00-9101"]),
      /400-00-9101 is not/,
    ],
    [
      "an EIN from nowhere",
      (family) => family.answers.push(["other", "note", "74-1234567"]),
      /74-1234567 is not/,
    ],
    [
      "a spelling that the issuer does not have",
      (family) => (family.sources[0]!.options.printedAs = { thisYear: "Marrowfeild" }),
      /not one of the spellings/,
    ],
    [
      "a second issuer with a name in use",
      (family) =>
        family.sources.push(
          source(
            "1099-int",
            ownIssuer(3, 1, { ...ISSUERS.marshgate, id: "copy", phone: "409-555-0190" }),
            { thisYear: { box1: 20 } },
          ),
        ),
      /two issuers have the name/,
    ],
    [
      "Social Security tax that is not 6.2%",
      (family) => box(family, 0, "thisYear", { box4: 1831.09 + 40 }),
      /box 4 is not 6.2%/,
    ],
    [
      "California SDI at last year's rate",
      (family) => box(family, 0, "thisYear", { box14: [{ label: "CASDI", amount: 324.87 }] }),
      /CASDI of 1.2%/,
    ],
    [
      "a late document with nothing to ask",
      (family) => (family.sources[2]!.options.late = true),
      /document_arrives/,
    ],
  ])("find %s", (_what, change, problem) => {
    expect(recipe(broken(change)).join("\n")).toMatch(problem);
  });

  it("refuse two sources with one fact", () => {
    const twice = broken(({ sources }) => sources.push(sources[2]!));
    expect(() => recipe(twice)).toThrow(/gives the same fact, .*: give the second source an id/);
  });
});

describe("the checks of last year's return", () => {
  const lines = (family: Family) => family.lastYear.form1040;

  it.each<[string, (family: Family) => void, RegExp]>([
    ["a sum that is off", (family) => (lines(family).line9 = 62_865), /line 9 is 62865/],
    ["wages that no W-2 shows", (family) => (lines(family).line1z = 62_900), /line 1z is 62900/],
    ["a payer left out", (family) => family.sources.pop(), /line 2b is 625/],
    ["withholding that differs", (family) => (lines(family).line25d = 5000), /line 25d is 5000/],
    ["another year's deduction", (family) => (lines(family).line12 = 15_000), /line 12 is 15000/],
    ["a zero in place of a blank", (family) => (lines(family).line8 = 0), /line8 is 0/],
    ["cents", (family) => (lines(family).line16 = 5651.5), /whole dollars/],
    [
      "a tax that is not the table's, carried to the end",
      (family) => {
        for (const line of ["line16", "line22", "line24", "line37"] as const)
          lines(family)[line]! += 500;
      },
      /line 16 is 6152, but the tax on that income is 5652/,
    ],
    [
      "a California tax that is not the schedule's",
      (family) => (family.lastYear.form540!.line31 = 2336),
      /Form 540 line 31 is 2336/,
    ],
    [
      "a California refund that is off",
      (family) => (family.lastYear.form540!.line97 = 274),
      /line 97 is 274/,
    ],
    [
      "an earned income credit that the income does not allow",
      (family) => (lines(family).line27 = 200),
      /line 27 is 200, but the most at that income is 0/,
    ],
    [
      "a child credit paid out with no child",
      (family) => (lines(family).line28 = 1700),
      /line 28 is 1700, but 0 under 17 give 0/,
    ],
    [
      "a child credit of $2,000 for a child of 17",
      (family) => {
        family.dependents = [{ ...ana, dob: "02/11/2007" }];
        Object.assign(lines(family), { line19: 2000, line22: 3652, line24: 3652 });
      },
      /lines 19 and 28 are 2000, but 0 under 17 and 1 others give 500/,
    ],
    [
      "a self-employment tax whose half is not deducted",
      (family) => {
        family.lastYear.schedule1 = { line15: 500, line26: 500 };
        family.lastYear.schedule2 = { line4: 1200, line21: 1200 };
      },
      /Schedule 1 line 15 is 500, but half the self-employment tax .* is 600/,
    ],
    [
      "unemployment benefits that differ from the Form 1099-G",
      (family) => {
        family.sources.push(source("1099-g", "state-benefits", { lastYear: { box1: 900 } }));
        family.lastYear.schedule1 = { line7: 950, line10: 950 };
      },
      /Schedule 1 line 7 is 950, but box 1 of the Forms 1099-G is 900/,
    ],
    [
      "gains that the sales and the futures do not make",
      (family) => {
        const boxes = { box8: 1000, box9: 0, box10: 0, box11: 1000 };
        family.sources.push(source("1099-b-futures", "vellacott", { lastYear: boxes }));
        family.lastYear.scheduleD = { line7: 400, line15: 900, line16: 1300 };
      },
      /line 16 is 1300, but the sales, funds, futures and K-1s of 2024 make 1000/,
    ],
    [
      "a tax after credits that a net premium credit cannot raise",
      (family) => {
        family.sources.push(source("1095-a", "meadowfern", { lastYear: policy(2024) }));
        family.lastYear.schedule3 = { line9: 60, line15: 60 };
        Object.assign(lines(family), { line22: 5702, line24: 5702, line31: 60, line37: 130 });
      },
      /line 22 is 5702, but the tax less lines 19 and 20 is 5652/,
    ],
  ])("find %s", (_what, change, problem) => {
    expect(lastYearProblems(broken(change)).join("\n")).toMatch(problem);
  });

  it.each<[string, (family: Family) => void]>([
    [
      "California's credits, estimated payments and use tax in the refund",
      ({ lastYear }) => {
        /* Form 540: line 78 adds lines 71 to 77, and lines 91 and 92 come off it. */
        const more = { line72: 100, line75: 145, line76: 1051, line91: 12, line92: 80 };
        Object.assign(lastYear.form540!, more, { line97: 247 + 100 + 145 + 1051 - 12 - 80 });
      },
    ],
    [
      "a net operating loss carried in, which makes Schedule 1 line 10 negative",
      ({ lastYear }) => {
        lastYear.schedule1 = { line7: 900, line8a: -30_000, line10: -29_100 };
        Object.assign(lastYear.form1040, {
          ...{ line8: -29_100, line9: 33_665, line11: 33_665, line15: 19_065 },
          ...{ line16: 2059, line22: 2059, line24: 2059, line34: 3453, line37: undefined },
        });
        delete lastYear.form540;
      },
    ],
    [
      "a premium credit paid back, which only line 22 shows",
      ({ sources, lastYear }) => {
        sources.push(source("1095-a", "meadowfern", { lastYear: policy(2024) }));
        Object.assign(lastYear.form1040, { line22: 5702, line24: 5702, line37: 190 });
      },
    ],
  ])("pass %s", (_what, change) => {
    expect(lastYearProblems(broken(change))).toEqual([]);
  });

  it("keep the lines that the app has no fact for out of the facts, and name a private payer", () => {
    const family = broken(({ lastYear }) => {
      lastYear.form540!.line76 = 1051;
      lastYear.schedule1 = { line8a: -900, line10: -900 };
      lastYear.noDocument = { line2b: { amount: 1600, why: "A note.", payer: "Corwin Ashbraid" } };
    });
    const facts = new Map(lastYearFacts(family).map(([, key, value]) => [key, value]));
    expect(facts.get("prior_year_return.form_540")).toMatchObject({ lines: { line71: 2134 } });
    expect(JSON.stringify([...facts.values()])).not.toMatch(/line76|line8a/);
    expect(facts.get("prior_year_return.recurring_sources")).toMatchObject({
      interestPayers: [
        { name: "Tallowfield Federal Credit Union", amount: 612 },
        { name: "Juniper Flat Bank", amount: 12 },
        { name: "Corwin Ashbraid", amount: 1600 },
      ],
    });
  });

  it("know the tax of each status, with gains taxed at 0%, 15% and 20%", () => {
    expect(federalTax2024(25_300, 0, "married_filing_jointly")).toBe(2575);
    expect(federalTax2024(25_300, 0, "head_of_household")).toBe(2708); // 1,655 + 12% of 8,775
    expect(federalTax2024(400_000, 0, "married_filing_separately")).toBe(111_063); // 98,334.75 + 37% of 34,400
    expect(federalTax2024(60_000, 20_000, "single")).toBe(4571 + 1946); // 4,571 + 15% of 12,975
    expect(federalTax2024(600_000, 100_000, "single")).toBe(145_375 + 19_055); // 20% over 518,900
  });

  it("take another way to figure the tax, with its name", () => {
    const family = broken(({ lastYear }) => {
      Object.assign(lastYear.form1040, { line16: 5000, line22: 5000, line24: 5000, line34: 512 });
      delete lastYear.form1040.line37;
      lastYear.otherTaxMethod = "Schedule J";
    });
    expect(lastYearProblems(family)).toEqual([]);
  });

  it("take an amount that no document shows, with its reason", () => {
    const family = broken(({ sources, lastYear }) => {
      sources.pop();
      lastYear.noDocument = { line2b: { amount: 12.16, why: "An account under $10 a quarter." } };
    });
    expect(lastYearProblems(family)).toEqual([]);
  });
});

describe("the checks of a page", () => {
  const document = familyDocuments(tillbrook.family, "thisYear")[0]!;

  it("find a value that the page leaves out and one that it changes", async () => {
    const { layout, value, parties, taxYear } = document;
    const { drawn } = await drawDocument(layout, value, parties, taxYear);
    expect(documentProblems(document, drawn)).toEqual([]);
    const without = drawn.filter(({ field }) => field !== "box17");
    expect(documentProblems(document, without).join()).toMatch(/not drawn: box17/);
    const wrong = drawn.map((entry) =>
      entry.field === "box1" ? { ...entry, text: "28,738.09" } : entry,
    );
    expect(documentProblems(document, wrong).join()).toMatch(/not the value: box1 = .*28,738.09/);
  });
});
