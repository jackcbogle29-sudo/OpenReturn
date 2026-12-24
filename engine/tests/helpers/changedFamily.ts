/*
 * A family with one change, for the tests of the rules that a family keeps
 * (scenarios/families/check*.ts).
 */

import { recipeProblems } from "../scenarios/families/checkRecipe.js";
import { defineFamily } from "../scenarios/families/defineFamily.js";
import type { Family, FamilyScenario } from "../scenarios/families/family.js";
import { tillbrook } from "../scenarios/families/tillbrook/index.js";

export type Parts = Pick<FamilyScenario, "family" | "expected" | "lastYearCheck">;
const { family, expected, lastYearCheck } = tillbrook;

/* A single renter in California: two W-2s in 2025 (Marrowfield, Delverton) and one Form 1099-INT. */
/** The tillbrook family with one change. */
export function changed(change: (parts: Parts) => void): FamilyScenario {
  const parts: Parts = structuredClone({ family, expected, lastYearCheck });
  change(parts);
  return defineFamily(parts.family, parts.expected, parts.lastYearCheck);
}
/** What the rules say of the changed recipe. */
export const recipe = (change: (family: Family) => void) =>
  recipeProblems(changed((parts) => change(parts.family)));

export const boxes = (
  family: Family,
  id: string,
  values: object,
  year: "lastYear" | "thisYear" = "thisYear",
) => Object.assign(family.sources.find((each) => each.id === id)![year]!, values);
export const sale = (box: "partI.boxA" | "partII.boxD", dates: [bought: string, sold: string]) => ({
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
export const ana = { first: "Ana", last: "Tillbrook", relationship: "Daughter", dob: "03/02/2017" };
export const TEXAS = { street: "9 Test Lane", city: "Waco", state: "TX", zip: "76701" };
