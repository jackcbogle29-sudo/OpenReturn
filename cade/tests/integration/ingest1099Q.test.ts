/* Real local filing, including a reread, a correction and an inactive document. */
import { RequestContext } from "@mastra/core/request-context";
import { loadScenario } from "@openreturn/engine/scenarios";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it } from "vitest";
import type { CadeRequestContext } from "../../src/mastra/server/requestContext";

const dir = mkdtempSync(path.join(tmpdir(), "openreturn-qtp-"));
process.env.APP_DB_PATH = path.join(dir, "app.db");
const filings = await import("../../src/mastra/db/filings");
const facts = await import("../../src/mastra/db/taxFacts");
const decisions = await import("../../src/mastra/db/aiDecisions");
const { loadAndEvaluateScenario } = await import("../../src/mastra/loadScenario");
const { ingestTools } = await import("../../src/mastra/tools/ingest/ingestTools");
const { getCaseState } = await import("../../src/mastra/tools/core/caseState");

it("loads the Form 1099-Q tools in the return skill", () => {
  expect(ingestTools["ingest-1099-q"]).toMatchObject({
    inputSchema: {
      shape: { box5: { description: expect.stringContaining("5a private QTP, 5b state QTP") } },
    },
  });
  expect(ingestTools["record-qtp-expenses"]).toBeDefined();
});

it("preserves one filing's costs on repeat, asks after a correction and drops an inactive form", async () => {
  const base = await loadScenario("eira");
  const userId = "example-qtp";
  const scope = { userId, filingId: crypto.randomUUID() };
  const year = 2025;
  await filings.createOwnerFiling({ ...scope, taxYear: year });
  const context = {
    requestContext: new RequestContext<CadeRequestContext>([
      ["userId", userId],
      ["userEmail", "family@example.test"],
    ]),
  };
  const common = { ...scope, taxYear: year };
  const seed = base.facts.filter(
    (row) => !row.key.endsWith(".1099q") && !row.key.startsWith("education.qtp_student."),
  );
  await facts.recordFacts(
    scope,
    seed.map(({ category, key, value }) => ({
      ...common,
      id: crypto.randomUUID(),
      category,
      key,
      value,
      sourceNote: "Synthetic",
    })),
  );
  for (const row of base.decisions)
    await decisions.recordDecision(scope, {
      ...common,
      id: crypto.randomUUID(),
      decisionKey: row.decisionKey,
      decision: row.decision,
      rationale: row.rationale,
      supportingFactKeys: [],
      confidence: row.confidence,
    });
  const current = () => loadAndEvaluateScenario(scope, { id: scope.filingId, taxYear: year });
  const state = () =>
    (
      getCaseState.execute as (
        i: unknown,
        c: unknown,
      ) => Promise<{ pendingFacts: string[]; qtp?: { otherRecipients: unknown[] } }>
    )({ year }, context);
  const call = (id: string, payload: object) => {
    const tool = ingestTools[id] as {
      id: string;
      execute: (i: unknown, c: unknown) => Promise<{ factKey: string }>;
    };
    return tool.execute({ year, ...payload }, context);
  };
  const form = {
    payerName: "Example Plan",
    payerTin: "00-0000530",
    recipient: { firstName: "Eira", lastName: "Example", ssn: "666-00-0530" },
    box1: 20000,
    box2: 5000,
    box3: 15000,
    box5: "state",
    box6: true,
    sourceNote: "Example Plan 1099-Q",
  };
  const first = await call("ingest-1099-q", form);
  const pending = async () => (await state()).pendingFacts.filter((key) => key.includes("qtp"));
  expect((await pending()).length).toBeGreaterThan(0);
  const answer = {
    studentSlug: "eri",
    forms: [{ key: first.factKey, recipient: "taxpayer" }],
    tuitionAndFees: 10000,
    roomAndBoard: 6000,
    taxFreeAssistance: 0,
    otherCreditExpenses: 0,
    special: "none",
    sourceNote: "Parent confirmed expenses.",
  };
  await call("record-qtp-expenses", answer);
  const income = async () => {
    const line = (await current()).forms
      .get("schedule-1")
      ?.fields.find((field) => field.fieldId === "schedule-1.0.line.8z")?.result;
    return line?.ok ? line.value : undefined;
  };
  expect(await income()).toBe(2000);
  await call("record-qtp-expenses", { ...answer, tuitionAndFees: 0 });
  expect(await state()).toMatchObject({
    pendingFacts: ["education.qtp_student.eri"],
    readyToFile: false,
    money: null,
    qtp: { reason: expect.stringMatching(/Eri Example.*\$0.*\$10,000/) },
  });
  await call("record-qtp-expenses", answer);
  expect(await pending()).toEqual([]);
  expect((await call("ingest-1099-q", form)).factKey).toBe(first.factKey);
  expect(await income()).toBe(2000);
  await call("ingest-1099-q", {
    ...form,
    box2: 4000,
    box3: 16000,
    corrected: true,
    corrects: first.factKey,
  });
  expect((await pending()).length).toBeGreaterThan(0);
  await call("record-qtp-expenses", answer);
  expect(await income()).toBe(1600);
  await call("ingest-1099-q", {
    ...form,
    box6: false,
    recipient: { firstName: "Eri", lastName: "Example", ssn: "666-00-0529" },
    corrects: first.factKey,
  });
  await call("record-qtp-expenses", {
    ...answer,
    forms: [{ key: first.factKey, recipient: "other" }],
  });
  expect((await state()).qtp?.otherRecipients).toMatchObject([{ student: "eri", income: 2000 }]);
  expect(await income()).toBeUndefined();
  await facts.recordFact(scope, {
    ...common,
    id: crypto.randomUUID(),
    category: "education",
    key: first.factKey,
    value: null,
    sourceNote: "Removed.",
  });
  expect(await pending()).toEqual([]);
  expect((await state()).qtp).toBeUndefined();
});
