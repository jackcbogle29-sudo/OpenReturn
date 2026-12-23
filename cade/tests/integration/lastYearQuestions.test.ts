/*
 * The questions about changes from last year, over a real app.db (a temp file):
 * generate-tax-documents stops while one is open, answer-last-year-questions
 * records the answer with both years' amounts, and "not sure" opens the draft.
 * Alex's return is complete, so nothing else is pending.
 */

import { RequestContext } from "@mastra/core/request-context";
import type { YearOverYearAnswerFactValue } from "@openreturn/engine/facts";
import { mkdtempSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { CadeRequestContext } from "../../src/mastra/server/requestContext";
import { alexFacts, YEAR } from "./deductionsFixtures";

/* The app ships a copy of sources/ with the server; a test reads the original. */
vi.mock("../../src/mastra/formAssets", () => ({
  loadBlankPdf: ({ relativeDir, taxYear }: { relativeDir: string; taxYear: number }) =>
    readFile(
      path.resolve(__dirname, "../../../sources", `${taxYear}`, "forms", relativeDir, "blank.pdf"),
    ),
}));

/* Set before the db modules load: they read the paths when they first open. */
const dir = mkdtempSync(path.join(tmpdir(), "openreturn-last-year-test-"));
process.env.APP_DB_PATH = path.join(dir, "app.db");
process.env.MASTRA_DB_PATH = path.join(dir, "mastra.db");
process.env.DOCUMENTS_PATH = path.join(dir, "documents");

const { loadScenario } = await import("@openreturn/engine/scenarios");
const filings = await import("../../src/mastra/db/filings");
const taxFacts = await import("../../src/mastra/db/taxFacts");
const { recordDecision } = await import("../../src/mastra/db/aiDecisions");
const { getAppDb } = await import("../../src/mastra/db/appDb");
const { readBlob } = await import("../../src/mastra/db/blobStore");
const { generateTaxDocuments } = await import("../../src/mastra/tools/core/generateTaxDocuments");
const { recordTaxFacts } = await import("../../src/mastra/tools/core/taxFacts");
const { answerLastYearQuestions, getPriorYearSummary } =
  await import("../../src/mastra/tools/ingest/priorYearTools");

const { decisions } = await loadScenario("alex");

interface Draft {
  status: string;
  pendingFacts: string[];
  lastYearQuestions: Array<{ ids: string[]; ask: string }>;
  documents: Array<{ formId: string }>;
  sidecarUrl: string | null;
}
interface Answered {
  recorded: string[];
  refused: string[];
  questions: Array<{ ids: string[] }>;
}

/* A filing of its own for one test, with Alex's answers and this 2024 return. */
async function filingWith(userId: string, lastYear: Record<string, object>) {
  const scope = { userId, filingId: crypto.randomUUID() };
  const owned = { ...scope, taxYear: YEAR };
  await filings.createOwnerFiling(owned);
  const stored = Object.entries(lastYear).map(([form, value]) => ({
    category: "prior_year_return",
    key: `prior_year_return.${form}`,
    value: { returnYear: YEAR - 1, ...value },
    sourceNote: `2024 ${form}`,
  }));
  const rows = [...stored, ...alexFacts].map(({ category, key, value, sourceNote }) => ({
    ...owned,
    id: crypto.randomUUID(),
    category,
    key,
    value,
    sourceNote: sourceNote ?? undefined,
  }));
  await taxFacts.recordFacts(scope, rows);
  for (const { decisionKey, decision, rationale } of decisions) {
    await recordDecision(scope, {
      ...owned,
      id: crypto.randomUUID(),
      decisionKey,
      decision,
      rationale,
      supportingFactKeys: [],
      confidence: "high",
    });
  }
  const context = {
    requestContext: new RequestContext<CadeRequestContext>([
      ["userId", userId],
      ["userEmail", "alex@example.com"],
    ]),
  };
  const call = <Output>(tool: unknown, input: object) =>
    (tool as { execute: (input: object, context: unknown) => Promise<Output> }).execute(
      input,
      context,
    );
  return {
    call,
    generate: () => call<Draft>(generateTaxDocuments, { year: YEAR }),
    answer: (...answers: Array<{ id: string; outcome: string; words: string }>) =>
      call<Answered>(answerLastYearQuestions, { answers }),
    stored: async (key: string) =>
      (await taxFacts.listFacts(scope, { filingId: scope.filingId, limit: 500 })).find(
        (row) => row.key === key,
      ),
  };
}

const sidecar = async (url: string) => {
  const res = await getAppDb().execute({
    sql: "SELECT storage_path FROM user_documents WHERE id = ?",
    args: [url.replace("/documents/", "")],
  });
  return JSON.parse((await readBlob(String(res.rows[0]!.storage_path))).toString("utf8")) as {
    lastYear: { answered: Array<{ id: string; outcome: string; note: string }> };
  };
};

const K1 = "form.k1.lakeview-partners-fund-ii";
const ESTIMATED = "line.estimated_tax";

describe("changes from last year", () => {
  it("stop the draft until each is answered, and go to the CPA with it", async () => {
    const { call, generate, answer, stored } = await filingWith("owner-one", {
      form_1040: {
        filingStatus: "single",
        lines: { line1z: 80_000, line9: 80_000, line25d: 9_000, line26: 4_000 },
      },
      entity_carryovers: { k1s: [{ entityName: "Lakeview Partners Fund II LP" }] },
    });

    const stopped = await generate();
    expect(stopped).toMatchObject({ status: "last_year_questions", documents: [], url: "" });
    expect(stopped.lastYearQuestions.map(({ ids }) => ids)).toEqual([[K1], [ESTIMATED]]);
    const summary = await call<{ yearOverYear: { questions: unknown } }>(getPriorYearSummary, {
      year: YEAR,
    });
    expect(summary.yearOverYear.questions).toEqual(stopped.lastYearQuestions);

    /* An id of its own making is refused, and record-tax-facts writes no answer. */
    const invented = { id: "line.nothing", outcome: "expected", words: "It ended." };
    expect(await answer(invented)).toMatchObject({ recorded: [], refused: ["line.nothing"] });
    const written = { category: "other", key: `year_over_year.${K1}`, value: {}, sourceNote: "" };
    await expect(call(recordTaxFacts, { year: YEAR, facts: [written] })).rejects.toThrow(
      "answer-last-year-questions",
    );
    expect((await generate()).status).toBe("last_year_questions");

    const first = await answer({ id: K1, outcome: "expected", words: "I sold it in 2024." });
    expect(first).toMatchObject({ recorded: [K1], refused: [] });
    expect(first.questions.map(({ ids }) => ids)).toEqual([[ESTIMATED]]);
    await answer({ id: ESTIMATED, outcome: "not_sure", words: "I don't remember." });
    const fact = await stored(`year_over_year.${ESTIMATED}`);
    expect(fact?.value).toEqual<YearOverYearAnswerFactValue>({
      outcome: "not_sure",
      prior: 4_000,
      current: null,
    });
    expect(fact?.sourceNote).toMatch(/^Estimated tax payments: \$4,000 .* I don't remember\.$/);

    const draft = await generate();
    expect(draft).toMatchObject({ status: "ok", lastYearQuestions: [] });
    const { lastYear } = await sidecar(draft.sidecarUrl!);
    expect(lastYear.answered.map(({ id, outcome }) => [id, outcome]).sort()).toEqual([
      [K1, "expected"],
      [ESTIMATED, "not_sure"],
    ]);
  }, 60_000);

  it("on a joint return that is now single do not lock the draft with its pending amounts", async () => {
    const { generate, answer } = await filingWith("owner-two", {
      form_1040: {
        filingStatus: "married_filing_jointly",
        lines: {
          line1z: 160_000,
          line9: 160_000,
          line11: 160_000,
          line22: 20_000,
          line24: 20_000,
          line36: 9_000,
        },
      },
    });
    const pending = await generate();
    expect(pending).toMatchObject({ status: "pending_inputs", documents: [] });
    /* The filer has a refund, so Form 2210 does not ask for a share of the 2024 tax. */
    expect(pending.pendingFacts).toEqual(["estimated_tax.prior_year_overpayment_applied"]);
    const [question] = pending.lastYearQuestions;
    expect(question!.ids).toEqual(["household.joint_split"]);
    expect(question!.ask).toContain("the federal refund put toward 2025 tax ($9,000)");

    await answer({ id: "household.joint_split", outcome: "not_sure", words: "We never agreed." });
    expect((await generate()).status).toBe("ok");
  }, 60_000);
});
