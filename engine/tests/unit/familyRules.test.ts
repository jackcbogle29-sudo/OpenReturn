/*
 * The rules that a family must keep find a wrong recipe and pass a right one
 * that is unusual: each case changes one of two families in one place.
 */

import { describe, expect, it } from "vitest";
import { recipeProblems } from "../scenarios/families/checkRecipe.js";
import { defineFamily } from "../scenarios/families/defineFamily.js";
import {
  source,
  type Family,
  type FamilyScenario,
  type Source,
} from "../scenarios/families/family.js";
import { familyDocuments } from "../scenarios/families/familyDocuments.js";
import type { Authored } from "../scenarios/families/formTypeSpec.js";
import { ownIssuer } from "../scenarios/families/issuers.js";
import { tillbrook } from "../scenarios/families/tillbrook/index.js";

type Parts = Pick<FamilyScenario, "family" | "expected" | "lastYearCheck">;
const { family, expected, lastYearCheck } = tillbrook;

/* A single renter in California: two W-2s in 2025 (Marrowfield, Delverton) and one Form 1099-INT. */
function changed(change: (parts: Parts) => void): FamilyScenario {
  const parts: Parts = structuredClone({ family, expected, lastYearCheck });
  change(parts);
  return defineFamily(parts.family, parts.expected, parts.lastYearCheck);
}
const recipe = (change: (family: Family) => void) =>
  recipeProblems(changed((parts) => change(parts.family)));

const boxes = (
  family: Family,
  id: string,
  values: object,
  year: "lastYear" | "thisYear" = "thisYear",
) => Object.assign(family.sources.find((each) => each.id === id)![year]!, values);
const sale = (box: "partI.boxA" | "partII.boxD", dates: [bought: string, sold: string]) => ({
  sales: [
    {
      box,
      trade: {
        ...{ tradeId: "one", description: "40 sh Plumbline Tools", quantity: 40 },
        ...{ dateAcquired: dates[0], dateSold: dates[1], proceeds: 900, costBasis: 700 },
      },
    },
  ],
});
const LOAN = { box1: 9000, box2: 300_000, box3: "08/12/2021", box7SameAddress: true };
type PolicyYear = Authored<"1095-a">;
const POLICY: PolicyYear = {
  ...{ marketplaceId: "CA-90-0001", policyNumber: "MF-2025-1" },
  ...{ policyStartDate: "01/01/2025", policyEndDate: "12/31/2025" },
  coveredIndividuals: [{ name: "Devon Tillbrook", startDate: "01/01/2025", endDate: "12/31/2025" }],
  months: Array.from({ length: 12 }, () => ({
    ...{ enrollmentPremium: 500, slcspPremium: 480, advancePayment: 200 },
  })),
  annualTotals: { enrollmentPremium: 6000, slcspPremium: 5760, advancePayment: 2400 },
};
const ana = { first: "Ana", last: "Tillbrook", relationship: "Daughter", dob: "03/02/2017" };
const wren = { first: "Wren", last: "Tillbrook", dob: "05/06/1990", occupation: "Baker" };
const TEXAS = { street: "9 Test Lane", city: "Waco", state: "TX", zip: "76701" };

describe("the rules find", () => {
  it.each<[string, (family: Family) => void, RegExp]>([
    [
      "a birthday that no calendar has",
      (it) => (it.taxpayer.dob = "02/31/1991"),
      /birth date of Devon/,
    ],
    ["a filer of eight", (it) => (it.taxpayer.dob = "08/14/2017"), /files a return at 8/],
    [
      "two dependents of one first name",
      (it) => (it.dependents = [ana, { ...ana, last: "Reyes" }]),
      /share the SSN/,
    ],
    [
      "a dependent born after the year",
      (it) => (it.dependents = [{ ...ana, dob: "01/02/2026" }]),
      /born after 2025/,
    ],
    [
      "a daughter older than her parent",
      (it) => (it.dependents = [{ ...ana, dob: "01/02/1983" }]),
      /Ana is 42 and a Daughter/,
    ],
    [
      "a parent younger than the filer",
      (it) => (it.dependents = [{ ...ana, relationship: "Parent" }]),
      /the Parent of/,
    ],
    ["a joint return of one", (it) => (it.filingStatus = "married_filing_jointly"), /no spouse/],
    ["a spouse on no return", (it) => (it.spouse = wren), /spouse is on no return/],
    [
      "a spouse's document on a separate return",
      (it) => {
        Object.assign(it, { filingStatus: "married_filing_separately", spouse: wren });
        it.sources.push(
          source("1099-int", "marshgate", { thisYear: { box1: 20 } }, { to: "spouse" }),
        );
      },
      /spouse's own return/,
    ],
    [
      "a dependent's income on the filer's return",
      (it) => {
        it.dependents = [ana];
        it.sources.push(source("1099-int", "marshgate", { thisYear: { box1: 20 } }, { to: "Ana" }));
      },
      /no income of this return/,
    ],
    [
      "a ZIP code of another state",
      (it) => (it.address = { ...TEXAS, zip: "10001" }),
      /10001 is not in TX/,
    ],
    ["a state in words", (it) => (it.address = { ...TEXAS, state: "Texas" }), /two letters/],
  ])("%s", (_what, change, problem) => {
    expect(recipe(change).join("\n")).toMatch(problem);
  });

  it.each<[string, object, RegExp]>([
    ["wages over the pay", { box1: 40_000 }, /box 1 is 40000, but box 5 less/],
    [
      "Social Security wages under the pay",
      { box3: 20_000, box4: 1240 },
      /boxes 3 and 7 are 20000/,
    ],
    ["withholding over what the pay gives", { box2: 13_000 }, /box 2 is 13000/],
    [
      "a deferral over the limit",
      { box12: [{ code: "D", amount: 25_000 }] },
      /the limit at that age is 23500/,
    ],
    [
      "no state for a Californian",
      { box15: undefined, box16: undefined, box17: undefined },
      /lives in CA/,
    ],
    ["wages of a state that taxes none", { box15: "TX" }, /TX has no tax on wages/],
    ["state tax over any rate", { box17: 9000 }, /over 13.3%/],
  ])("a W-2 with %s", (_what, values, problem) => {
    expect(recipe((it) => boxes(it, "delverton", values)).join("\n")).toMatch(problem);
  });

  it.each<[string, () => Family["sources"][number], RegExp]>([
    [
      "a long-term sale in Part I",
      () =>
        source("consolidated", "harrowick", {
          thisYear: sale("partI.boxA", ["03/14/2022", "09/18/2025"]),
        }),
      /its dates make it partII/,
    ],
    [
      "a sale before the purchase",
      () =>
        source("consolidated", "harrowick", {
          thisYear: sale("partI.boxA", ["10/14/2025", "09/18/2025"]),
        }),
      /sold before it is bought/,
    ],
    [
      "a win in another year",
      () =>
        source("w-2g", "silver-juniper", {
          thisYear: { box1: 6200, box2: "05/17/2024", box3: "Slot machine" },
        }),
      /not in 2025/,
    ],
    [
      "a refund of its own year",
      () => source("1099-g", "state-benefits", { thisYear: { box2: 420, box3: "2025" } }),
      /year of the return that gave the refund/,
    ],
    [
      "interest below zero",
      () => source("1099-int", "marshgate", { thisYear: { box1: -20 } }),
      /box1 is -20/,
    ],
    [
      "a loan that grows",
      () => source("1098", "cedar-gate", { lastYear: LOAN, thisYear: { ...LOAN, box2: 320_000 } }),
      /balance in box 2 grew/,
    ],
    [
      "a loan of another day",
      () =>
        source("1098", "cedar-gate", { lastYear: LOAN, thisYear: { ...LOAN, box3: "01/02/2020" } }),
      /a new loan is a source/,
    ],
    [
      "code 7 at 34",
      () =>
        source("1099-r", "ashlarton", {
          thisYear: { box1: 900, box2a: 900, box7: "7", box7IraSepSimple: false },
        }),
      /before the age of 59½/,
    ],
    [
      "benefits that do not add up",
      () => source("ssa-1099", "ssa", { thisYear: { box3: 9000, box4: 0, box5: 8000 } }),
      /box 5 is not box 3 less box 4/,
    ],
    [
      "a late document that never comes",
      () => source("1099-int", "marshgate", { lastYear: { box1: 20 } }, { late: true }),
      /no 2025 document to arrive/,
    ],
    [
      "a Form 1099-DA for 2024",
      () =>
        source("1099-da", "coinhollow", {
          lastYear: {
            sales: [
              {
                box: "partII.boxK",
                code: "4H95J0R2X",
                trade: { ...sale("partII.boxD", ["03/14/2022", "09/18/2024"]).sales[0]!.trade },
              },
            ],
          },
        }),
      /no Form 1099-DA for 2024/,
    ],
  ])("%s", (_what, make, problem) => {
    expect(recipe((it) => it.sources.push(make())).join("\n")).toMatch(problem);
  });

  const futures = ([box8, box9, box10, box11]: number[], [open9, open10]: number[] = [0, 230.75]) =>
    source("1099-b-futures", "vellacott", {
      lastYear: { box8: 0, box9: open9, box10: open10, box11: open10! - open9! },
      thisYear: { box8, box9, box10, box11 },
    });
  const policy = (change: (year: PolicyYear) => void) => {
    const year: PolicyYear = structuredClone(POLICY);
    change(year);
    return source("1095-a", "meadowfern", { thisYear: year });
  };
  it.each<[string, () => Source, RegExp]>([
    [
      "futures whose total is not that of their boxes",
      () => futures([900, 230.75, 0, 1130.75]),
      /box 11 is not box 8 less box 9 plus box 10/,
    ],
    [
      "futures that begin with other contracts than last year's",
      () => futures([900, 100, 0, 800]),
      /box 9 of 2025 is 100, and box 10 of 2024 is 230.75/,
    ],
    [
      "a yearly premium that is not the sum of the months",
      () => policy((year) => (year.annualTotals.enrollmentPremium = 5000)),
      /annualTotals.enrollmentPremium is not the sum/,
    ],
    [
      "an advance payment of more than the premium",
      () =>
        policy((year) => {
          for (const month of year.months) month.advancePayment = 600;
          year.annualTotals.advancePayment = 7200;
        }),
      /more than the month's premium/,
    ],
    [
      "premiums after the policy ended",
      () => policy((year) => (year.policyEndDate = "06/30/2025")),
      /a month outside 01\/01\/2025 to 06\/30\/2025/,
    ],
    [
      "a policy of a stranger",
      () => policy((year) => (year.coveredIndividuals[0]!.name = "Devin Tillbrook")),
      /covers Devin Tillbrook, who is nobody of the family: Devon Tillbrook/,
    ],
  ])("%s", (_what, make, problem) => {
    expect(recipe((it) => it.sources.push(make())).join("\n")).toMatch(problem);
  });

  it("no apartment left off a policy, which goes to the whole address", () => {
    const year = structuredClone(POLICY);
    const it = { ...family, sources: [source("1095-a", "meadowfern", { thisYear: year })] };
    const [document] = familyDocuments(it, "thisYear");
    expect(document!.value).toMatchObject({
      address: { street: "3318 Magpie Orchard Street Apt 5" },
    });
  });

  it("more child care than the providers got", () => {
    const problems = recipe((it) => {
      it.dependents = [ana];
      const value = { dependentSlug: "ana-tillbrook", expensesPaid: 5000 };
      it.answers.push(["dependents", "dependent_care.qualifying_person.ana-tillbrook", value]);
      const got = { amountPaid: 4180, householdEmployee: false };
      it.sources.push(source("care-statement", "pebblewick", { thisYear: got }));
    });
    expect(problems.join()).toMatch(/claim 5000 of child care, and the providers got 4180/);
  });

  it("the phone of an issuer of its own", () => {
    const own = { ...TEXAS, id: "own", name: "Quarrel Pines LLC", phone: family.phone };
    const problems = recipe((it) =>
      it.sources.push(source("1099-int", ownIssuer(3, 1, own), { thisYear: { box1: 20 } })),
    );
    expect(problems.join()).toMatch(/or it is an issuer's/);
  });

  it("one issuer in two versions", () => {
    const own = ownIssuer(3, 1, {
      ...TEXAS,
      id: "own",
      name: "Quarrel Pines LLC",
      phone: "254-555-0181",
    });
    const problems = recipe((it) =>
      it.sources.push(
        source("1099-int", own, { thisYear: { box1: 20 } }),
        source("1099-div", { ...own, name: "Quarrel LLC" }, { thisYear: { box1a: 20 } }),
      ),
    );
    expect(problems.join("\n")).toMatch(/own is not the same in every source/);
  });

  it.each<[string, (parts: Parts) => void, RegExp]>([
    [
      "a fact key that nothing has",
      ({ family }) => family.answers.push(["other", "mortgage.intrest_paid", 5]),
      /no fact has the key/,
    ],
    [
      "a fact in a category that nothing reads",
      ({ family }) => family.answers.push(["wages", "business.studio", { grossReceipts: 5 }]),
      /read in the category "self_employment", not "wages"/,
    ],
    [
      "an amount as text",
      ({ family }) => family.answers.push(["medical", "medical.expenses_total", "500"]),
      /is the text "500"/,
    ],
    [
      "a document typed again",
      ({ family }) =>
        family.answers.push([
          "investment_income",
          "account.copy.interest",
          { payerName: "Tallowfield Federal Credit Union", box1: 5 },
        ]),
      /repeats a document/,
    ],
    [
      "a decision that nothing reads",
      ({ family }) => (family.decisions = { "decisions.scope.has_digital_asset": true }),
      /no form reads the decision/,
    ],
    [
      "a told-later fact with no question",
      ({ family }) => (family.answersWhenAsked = [["use_tax", "use_tax.owed_amount", 5]]),
      /outcome new_fact/,
    ],
    [
      "a K-1 carryover with no K-1",
      ({ family }) => (family.lastYear.k1s = { gone: {} }),
      /lastYear.k1s has gone/,
    ],
    [
      "a line that the check has not",
      ({ lastYearCheck: it }) => it.mustNotAsk.push({ id: "line.wagess", why: "-" }),
      /line.wagess is no line/,
    ],
    [
      "a payer that the family has not",
      ({ lastYearCheck: it }) => it.mustNotAsk.push({ id: "form.investment.marshgate", why: "-" }),
      /names nobody/,
    ],
    [
      "a part of the household that the check has not",
      ({ lastYearCheck: it }) => it.mustNotAsk.push({ id: "household.nanny", why: "-" }),
      /household.nanny is no id/,
    ],
  ])("%s", (_what, change, problem) => {
    expect(recipeProblems(changed(change)).join("\n")).toMatch(problem);
  });
});

describe("the rules pass", () => {
  it.each<[string, (family: Family) => void]>([
    [
      "a job in Texas before a move to California",
      (it) => {
        it.address = {
          lastYear: TEXAS,
          thisYear: { ...TEXAS, city: "Fresno", state: "CA", zip: "93704" },
        };
        const none = { box14: undefined, box15: undefined, box16: undefined, box17: undefined };
        boxes(it, "marrowfield", none);
      },
    ],
    [
      "a W-2 whose reason stands in box 14",
      (it) =>
        boxes(it, "delverton", {
          box1: 36_630,
          box16: 36_630,
          box14: [
            { label: "CASDI", amount: 445.7 },
            { label: "S CORP HEALTH", amount: 1000 },
          ],
        }),
    ],
    [
      "Social Security tax over the year's most, from two employers",
      (it) => {
        for (const id of ["marrowfield", "delverton"]) {
          boxes(it, id, {
            ...{ box1: 120_000, box3: 120_000, box4: 7440, box5: 120_000, box6: 1740 },
            ...{ box12: [], box14: [{ label: "CASDI", amount: 1440 }], box16: 120_000 },
          });
        }
      },
    ],
    [
      "a church employee, with no Social Security and no Medicare",
      (it) =>
        boxes(it, "delverton", {
          ...{ box3: undefined, box4: undefined, box5: undefined, box6: undefined },
          ...{ box12: [], box14: undefined },
        }),
    ],
    [
      "an employer's own disability plan in place of the state's",
      (it) => boxes(it, "delverton", { box14: [{ label: "CA VPDI", amount: 445.7 }] }),
    ],
    [
      "a job with no Social Security",
      (it) => boxes(it, "delverton", { box3: undefined, box4: undefined }),
    ],
    [
      "a move into California during the year",
      (it) => boxes(it, "delverton", { box16: 20_000, box14: [{ label: "CASDI", amount: 240 }] }),
    ],
    [
      "boxes that a source calls unusual",
      (it) => {
        it.sources.find(({ id }) => id === "delverton")!.options.unusual =
          "A bonus for the move, with extra tax taken.";
        boxes(it, "delverton", { box2: 13_000 });
      },
    ],
    [
      "a grandchild and a parent",
      (it) =>
        (it.dependents = [
          { ...ana, relationship: "Niece" },
          { ...ana, first: "Iris", dob: "03/02/1958", relationship: "Parent" },
        ]),
    ],
    [
      "a sale of a year and a day",
      (it) =>
        it.sources.push(
          source("consolidated", "harrowick", {
            thisYear: sale("partII.boxD", ["03/14/2024", "03/15/2025"]),
          }),
        ),
    ],
    [
      "a sale of a year",
      (it) =>
        it.sources.push(
          source("consolidated", "harrowick", {
            thisYear: sale("partI.boxA", ["03/14/2024", "03/14/2025"]),
          }),
        ),
    ],
  ])("%s", (_what, change) => {
    expect(recipe(change)).toEqual([]);
  });

  /* Not the payer.<id> of a file that has a name for the third part of its keys: "ltc_benefits". */
  it("what a fund earned abroad, in its own category", () => {
    const told = changed(({ family }) =>
      family.answers.push([
        "investment_income",
        "account.harrowick.dividends.foreign_income",
        { grossIncome: 400 },
      ]),
    );
    expect(recipeProblems(told)).toEqual([]);
  });

  it.each(["employee", "foreign_accounts", "marketplace"])("a question about %s", (part) => {
    const asked = changed(({ lastYearCheck: it }) =>
      it.mustNotAsk.push({ id: `household.${part}`, why: "-" }),
    );
    expect(recipeProblems(asked)).toEqual([]);
  });

  it("an answer that brings a late document", () => {
    const told = changed(({ family, lastYearCheck: it }) => {
      family.sources.find(({ form }) => form === "1099-int")!.options.late = true;
      family.answersWhenAsked = [["use_tax", "use_tax.owed_amount", 5]];
      it.mustAsk.push({
        ...{ id: "line.interest", why: "-" },
        answer: { says: "-", outcome: "new_fact" },
      });
      it.mustNotAsk = [];
    });
    expect(recipeProblems(told)).toEqual([]);
  });
});
