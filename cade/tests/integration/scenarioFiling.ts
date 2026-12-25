/*
 * A filing in a real app.db (a temp file) that holds a scenario's facts and
 * decisions, for a test that runs Cade's tools and evaluates the return. Import
 * it before any module that opens the db: they read the paths when they first open.
 */

import { RequestContext } from "@mastra/core/request-context";
import type { EvaluatedScenario } from "@openreturn/engine";
import type { loadScenario } from "@openreturn/engine/scenarios";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { CadeRequestContext } from "../../src/mastra/server/requestContext";

const dir = mkdtempSync(path.join(tmpdir(), "openreturn-tools-test-"));
process.env.APP_DB_PATH = path.join(dir, "app.db");
process.env.MASTRA_DB_PATH = path.join(dir, "mastra.db");
process.env.DOCUMENTS_PATH = path.join(dir, "documents");

const filings = await import("../../src/mastra/db/filings");
const taxFacts = await import("../../src/mastra/db/taxFacts");
const decisions = await import("../../src/mastra/db/aiDecisions");
const { loadAndEvaluateScenario } = await import("../../src/mastra/loadScenario");

type Scenario = Pick<Awaited<ReturnType<typeof loadScenario>>, "taxYear" | "facts" | "decisions">;

export interface Filing {
  scope: { userId: string; filingId: string };
  taxYear: number;
  context: { requestContext: RequestContext<CadeRequestContext> };
}

export async function filingOf(base: Scenario, userId: string): Promise<Filing> {
  const { taxYear } = base;
  const scope = { userId, filingId: crypto.randomUUID() };
  await filings.createOwnerFiling({ ...scope, taxYear });
  await taxFacts.recordFacts(
    scope,
    base.facts.map(({ category, key, value, sourceNote }) => ({
      ...scope,
      id: crypto.randomUUID(),
      taxYear,
      category,
      key,
      value,
      sourceNote: sourceNote ?? undefined,
    })),
  );
  for (const row of base.decisions) {
    await decisions.recordDecision(scope, {
      ...scope,
      taxYear,
      id: crypto.randomUUID(),
      decisionKey: row.decisionKey,
      decision: row.decision,
      rationale: row.rationale,
      supportingFactKeys: row.supportingFactKeys,
      confidence: row.confidence,
    });
  }
  const requestContext = new RequestContext<CadeRequestContext>([
    ["userId", userId],
    ["userEmail", `${userId}@example.test`],
  ]);
  return { scope, taxYear, context: { requestContext } };
}

/* A tool's call as Cade makes it, in this filing. */
export const callTool = <Output>(
  tool: { execute?: unknown },
  filing: Filing,
  input: object,
): Promise<Output> =>
  (tool.execute as (input: object, context: Filing["context"]) => Promise<Output>)(
    { year: filing.taxYear, ...input },
    filing.context,
  );

export const evaluate = ({ scope, taxYear }: Filing): Promise<EvaluatedScenario> =>
  loadAndEvaluateScenario(scope, { id: scope.filingId, taxYear });

/* The newest value of each fact on the filing, by key. */
export async function factsOf({ scope, taxYear }: Filing): Promise<Map<string, unknown>> {
  const rows = await taxFacts.listFacts(scope, { taxYear, limit: 2000 });
  return new Map(taxFacts.newestFacts(rows).map(({ key, value }) => [key, value]));
}

/* The value of a line, by its full id (form-1040.line.24); undefined when it has none. */
export function lineOf(scenario: EvaluatedScenario, id: string): unknown {
  const field = scenario.forms
    .get(id.split(".")[0] ?? "")
    ?.fields.find((each) => each.fieldId === id);
  return field?.result.ok ? field.result.value : undefined;
}
