/*
 * A family with one change, for the tests of the rules that a family keeps
 * (scenarios/families/check*.ts).
 */

import { recipeProblems } from "../scenarios/families/checkRecipe.js";
import { defineFamily } from "../scenarios/families/defineFamily.js";
import type { Family, FamilyScenario } from "../scenarios/families/family.js";
import type { Authored } from "../scenarios/families/formTypeSpec.js";
import { tillbrook } from "../scenarios/families/tillbrook/index.js";

export type Parts = Pick<FamilyScenario, "family" | "expected" | "lastYearCheck">;
const { family, expected, lastYearCheck } = tillbrook;

/**
 * The recipe of tillbrook with one change: a single renter in California, with two W-2s in 2025
 * (Marrowfield, Delverton) and one Form 1099-INT.
 */
export function changedRecipe(change: (family: Family) => void): Family {
  const copy = structuredClone(family);
  change(copy);
  return copy;
}
/** The family that the changed parts make. */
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
/** A policy of the Marketplace for all of a year. */
export const policy = (year: number): Authored<"1095-a"> => ({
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
export const ana = { first: "Ana", last: "Tillbrook", relationship: "Daughter", dob: "03/02/2017" };
export const TEXAS = { street: "9 Test Lane", city: "Waco", state: "TX", zip: "76701" };
