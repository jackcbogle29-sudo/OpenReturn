/* Last year's return as the desktop reader stores it, with no model: a reading in, facts out. */

import { describe, expect, it } from "vitest";
import { connectCade } from "../src/core/cade";
import { FilingStore } from "../src/core/filingStore";
import { recordPriorYearExtract, type PriorYearExtract } from "../src/core/priorYearIngest";
import { handleEngineRequest } from "../src/engine/engine.worker";
import { createSqliteKernel } from "./support/sqliteKernel";

const readingOf = (firstName: string, rest: Partial<PriorYearExtract> = {}): PriorYearExtract => ({
  returnYear: 2024,
  federalForm1040: {
    filingStatus: "single",
    taxpayer: { firstName, lastName: "Morales" },
    dependents: [],
    lines: { line1z: 75_000, line9: 75_000, line11: 75_000, line15: 60_000 },
  },
  warnings: [],
  ...rest,
});

const LOSSES = { scheduleD: { line7: 0, line15: -30_000, line16: -30_000, line21: -3_000 } };

async function returnOfAlex() {
  const kernel = await createSqliteKernel();
  await connectCade(kernel);
  const store = new FilingStore(kernel);
  const filing = await store.seedAlexDemoFiling();
  const record = (extracted: PriorYearExtract) =>
    recordPriorYearExtract({
      store,
      filingId: filing.id,
      filingTaxYear: filing.taxYear,
      filename: "2024.pdf",
      extracted,
    });
  const evaluate = async () => {
    const response = await handleEngineRequest({
      id: 1,
      type: "evaluate",
      inputs: {
        filing: { id: filing.id, taxYear: filing.taxYear },
        facts: await store.listFacts(filing.id),
        decisions: await store.listDecisions(filing.id),
      },
    });
    if (!response.ok || response.type !== "evaluate") throw new Error("evaluate failed");
    return response.summary;
  };
  return { record, evaluate };
}

const LOSS = "capital_gains.long_term_loss_carryover";

describe("a filed return as facts", () => {
  it("leaves nothing of the wrong return behind when the right one replaces it", async () => {
    const { record, evaluate } = await returnOfAlex();
    const carried = async () => (await evaluate()).priorYear.derivedFacts.map(({ key }) => key);
    await record(readingOf("Alex", LOSSES));
    expect(await carried()).toContain(LOSS);

    /* A second file of the same return adds to it. */
    await record(readingOf("Alex"));
    expect(await carried()).toContain(LOSS);

    await record(readingOf("Dorian", LOSSES));
    await record(readingOf("Alex"));
    expect(await carried()).not.toContain(LOSS);
  }, 60_000);

  it("keeps the names of the K-1s, the rentals and the businesses", async () => {
    const { record, evaluate } = await returnOfAlex();
    const entityCarryovers = {
      k1s: [{ entityName: "Lakeview Partners Fund II LP", entityType: "1065" as const }],
      rentals: [{ description: "Oil lease", address: "Tullis Draw Lease" }],
      businesses: [{ name: "", principalBusiness: "Graphic design", businessCode: "541430" }],
    };
    await record(readingOf("Alex", { entityCarryovers }));
    expect((await evaluate()).priorYear.entityCarryovers).toMatchObject(entityCarryovers);
  }, 60_000);
});
