/*
 * A rental sold in the year its owner died, with losses carried from earlier
 * years, through Cade's tools and the engine (engine rentals/lateOwner.ts).
 * The house of the scenario theodrin, inherited in 2025 and sold for $600,000.
 */

import type { RentalFactValue } from "@openreturn/engine/facts";
import { loadScenario } from "@openreturn/engine/scenarios";
import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import { callTool, evaluate, factsOf, filingOf, lineOf, type Filing } from "./scenarioFiling";

const { recordRealEstateSale } =
  await import("../../src/mastra/tools/entities/recordRealEstateSale");
const { recordRental } = await import("../../src/mastra/tools/entities/recordRental");
const { recordTaxFacts } = await import("../../src/mastra/tools/core/taxFacts");

const RENTAL_ID = "612-sycamore-avenue";
const RENTAL = `rental.property.${RENTAL_ID}`;
const CALIFORNIA = `ca_passive.prior_year_unallowed_loss.${RENTAL_ID}`;
const SALE = /\.1099s\.|^business_property_sale\..*-(building|land)$/;

/* Worth 550,000 at the death; 5,000 of depreciation since. The gain is 600,000 - 36,000 - 545,000 = 19,000. */
const INHERITED = {
  description: "612 Sycamore Avenue, Fresno, CA",
  use: "rental",
  rentalId: RENTAL_ID,
  buyer: "unrelated",
  personalUseBefore: false,
  ownedWithLateSpouse: false,
  howAcquired: "inherited",
  dateAcquired: "2025-01-20",
  dateSold: "2025-08-08",
  sellersPrice: 600_000,
  startingBasis: 550_000,
  buyingCosts: [],
  improvements: [],
  basisReductions: [],
  sellingExpenses: [{ what: "commission and escrow", amount: 36_000 }],
  depreciation: 5_000,
  rentalOrBusiness: { landCost: 150_000, landValue: 1, buildingValue: 2 },
};

/* The wages of 200,000, the gain and the rental's loss of 5,000 in 2025, with no loss carried. */
const AGI = 200_000 + 19_000 - 5_000;

/* Two writes of one key in one millisecond have no order. */
const call = async <Output>(tool: { execute?: unknown }, filing: Filing, input: object) => {
  await sleep(5);
  return callTool<Output>(tool, filing, input);
};
const sell = (filing: Filing, change: object = {}) =>
  call<{ stillNeeded: string[]; needsCpa: string[] }>(recordRealEstateSale, filing, {
    ...INHERITED,
    ...change,
  });

/* The rental recorded again with these losses, federal and California. */
async function carry(filing: Filing, federal: number, california: number) {
  const rental = (await factsOf(filing)).get(RENTAL) as RentalFactValue;
  const priorYearUnallowedLoss = federal;
  await call(recordRental, filing, { ...rental, propertyId: RENTAL_ID, priorYearUnallowedLoss });
  const fact = { category: "rental", key: CALIFORNIA, value: california, sourceNote: "Stated" };
  await call(recordTaxFacts, filing, { facts: [fact] });
}

async function unsold(userId: string): Promise<Filing> {
  const scenario = await loadScenario("theodrin");
  return filingOf(
    { ...scenario, facts: scenario.facts.filter(({ key }) => !SALE.test(key)) },
    userId,
  );
}

async function agiOf(filing: Filing) {
  const scenario = await evaluate(filing);
  return ["form-1040.line.11a", "form-540.line.17_ca_agi"].map((id) => lineOf(scenario, id));
}

describe(
  "a rental inherited and sold in 2025, with losses of earlier years",
  { timeout: 60_000 },
  () => {
    it("is for a CPA, and is figured once the losses come off, with no new sale", async () => {
      const filing = await unsold("late-owner");
      const { stillNeeded, needsCpa } = await sell(filing);
      expect(stillNeeded).toEqual([]);
      expect(needsCpa).toEqual([expect.stringContaining("469(g)(2)")]);
      expect(await agiOf(filing)).toEqual([undefined, undefined]);

      await carry(filing, 0, 0);
      expect(await agiOf(filing)).toEqual([AGI, AGI]);
    });

    it("is for a CPA too when the losses are told after the sale", async () => {
      const filing = await unsold("late-owner-told-later");
      await carry(filing, 0, 0);
      expect((await sell(filing)).needsCpa).toEqual([]);
      await carry(filing, 0, 20_000);
      expect(await agiOf(filing)).toEqual([AGI, undefined]);
      await carry(filing, 20_000, 0);
      expect(await agiOf(filing)).toEqual([undefined, undefined]);
    });
  },
);
