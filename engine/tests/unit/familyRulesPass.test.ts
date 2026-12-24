/*
 * The rules that a family must keep pass a right recipe that is unusual: each
 * case changes one family in one place.
 */

import { describe, expect, it } from "vitest";
import { ana, boxes, changed, recipe, sale, TEXAS } from "../helpers/changedFamily.js";
import { recipeProblems } from "../scenarios/families/checkRecipe.js";
import { source, type Family } from "../scenarios/families/family.js";
import { ISSUERS } from "../scenarios/families/issuers.js";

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
    [
      "a teacher in California, outside Social Security and SDI",
      (it) => boxes(it, "delverton", { box3: undefined, box4: undefined, box14: undefined }),
    ],
    [
      "a credit from an entity's California Schedule K-1, which no document gives",
      (it) => {
        it.sources.push(
          source("k-1-1120-s", "brackenhall", { thisYear: { boxes: [{ box: "1", amount: 900 }] } }),
        );
        it.answers.push([
          "other",
          "ca_pte_elective_credit.brackenhall",
          { entityName: ISSUERS.brackenhall.name, creditAmount: 84 },
        ]);
      },
    ],
    [
      "a sale that no document shows",
      (it) => {
        const [{ trade }] = sale("partI.boxA", ["03/14/2025", "06/14/2025"]).sales as [
          { trade: object },
        ];
        it.answers.push(["investment_income", "account.wallet.trades.eth-1", trade]);
      },
    ],
    [
      "the twelve months of a Form 1099-K",
      (it) =>
        it.sources.push(
          source("1099-k", "swiftlark", {
            thisYear: { box1a: 1200.6, months: Array.from({ length: 12 }, () => 100.05) },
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

  it("a question about a payer that only lastYear.noDocument names", () => {
    const asked = changed(({ family, lastYearCheck: it }) => {
      const note = { amount: 1600, why: "A private note.", payer: "Corwin Ashbraid" };
      family.lastYear.noDocument = { line2b: note };
      it.mustNotAsk.push({ id: "form.investment.corwin-ashbraid", why: "-" });
    });
    expect(recipeProblems(asked)).toEqual([]);
  });

  it("a note on a line that a fact on file explains", () => {
    const told = changed(({ lastYearCheck: it }) => {
      it.explained = [{ id: "note.on_file.line.mortgage_interest", because: "The house is sold." }];
    });
    expect(recipeProblems(told)).toEqual([]);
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
