/*
 * "Ready for review" on Home and Overview: the worker waits, as get-case-state does, for the
 * questions every return gets, which no form brings up.
 */
import { expect, it } from "vitest";
import { cadeAgent, connectCade } from "../src/core/cade";
import { FilingStore } from "../src/core/filingStore";
import { ThreadMemoryStore } from "../src/core/memory";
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

it("a smaller deduction that the taxpayer keeps on purpose is ready here as in Cade", async () => {
  const kernel = await createSqliteKernel();
  await connectCade(kernel);
  const store = new FilingStore(kernel);
  const filing = await store.seedAlexDemoFiling();
  const ctx = { filingId: filing.id, taxYear: filing.taxYear, userId: filing.ownerId };
  const { registry } = cadeAgent("return", new ThreadMemoryStore(kernel.db), "readiness");
  const call = (tool: string, input: object) =>
    registry.getTool(tool)!.execute({ year: filing.taxYear, ...input }, ctx);
  const summary = async () => {
    const inputs = {
      filing,
      facts: await store.listFacts(filing.id),
      decisions: await store.listDecisions(filing.id),
    };
    const response = await handleEngineRequest({ id: 1, type: "evaluate", inputs });
    if (!response.ok || response.type !== "evaluate") throw new Error("evaluate failed");
    return response.summary;
  };

  const key = "state_local_tax.real_estate";
  const paid = (value: number) =>
    call("record-tax-facts", {
      facts: [{ category: "state_local_tax", key, value, sourceNote: "verbal" }],
    });
  await paid(20_000);
  expect((await summary()).pendingDecisions).toEqual(["decisions.itemize_vs_standard"]);
  await call("record-ai-decision", {
    decisionKey: "decisions.itemize_vs_standard",
    decision: "standard",
    rationale: "The taxpayer keeps the standard deduction.",
    supportingFactKeys: [key],
    confidence: "high",
    taxpayerWasTold: true,
    sourceNote: "verbal",
  });
  expect(await call("get-case-state", {})).toMatchObject({ readyToFile: true });
  expect(await summary()).toMatchObject({ readyToFile: true, pendingDecisions: [] });
  await paid(21_000);
  expect((await summary()).pendingDecisions).toEqual(["decisions.itemize_vs_standard"]);
}, 30_000);
