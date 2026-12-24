/*
 * "Ready for review" on Home and Overview: the worker waits, as get-case-state does, for the
 * questions every return gets, which no form brings up.
 */
import { expect, it } from "vitest";
import { connectCade } from "../src/core/cade";
import { FilingStore } from "../src/core/filingStore";
import { handleEngineRequest } from "../src/engine/engine.worker";
import { createSqliteKernel } from "./support/sqliteKernel";

it("the sample return is ready, and is not without one answer to those questions", async () => {
  const kernel = await createSqliteKernel();
  await connectCade(kernel);
  const store = new FilingStore(kernel);
  const filing = await store.seedAlexDemoFiling();
  const facts = await store.listFacts(filing.id);
  const decisions = await store.listDecisions(filing.id);
  const summaryOf = async (rows: typeof facts) => {
    const inputs = { filing, facts: rows, decisions };
    const response = await handleEngineRequest({ id: 1, type: "evaluate", inputs });
    if (!response.ok || response.type !== "evaluate") throw new Error("evaluate failed");
    return response.summary;
  };

  expect(await summaryOf(facts)).toMatchObject({ readyToFile: true, pendingFacts: [] });
  const unasked = facts.filter(({ key }) => key !== "identity.blind");
  expect(await summaryOf(unasked)).toMatchObject({
    readyToFile: false,
    pendingFacts: ["identity.blind"],
    pendingFactCount: 1,
  });
}, 30_000);
