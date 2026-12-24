/*
 * An answer that a form takes back, on the whole return: the call names it in
 * askAgain, and the return waits for it for as long as it is about something that is
 * still there. k1StaleAnswers.test.ts has the K-1's own answers.
 */

import { pendingInputs } from "@openreturn/engine";
import { AMT_KEYS, caScheduleCaAdditionKey } from "@openreturn/engine/facts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { call, clearStore, decide, store, valueOf } from "./k1ToolStore";

/* Each check evaluates the return: on a busy machine the first one takes seconds. */
vi.setConfig({ testTimeout: 60_000 });

vi.mock(
  "../../../../src/mastra/db/filings",
  async () => (await import("./k1ToolStore")).filingsStub,
);
vi.mock(
  "../../../../src/mastra/db/taxFacts",
  async () => (await import("./k1ToolStore")).taxFactsStub,
);
vi.mock(
  "../../../../src/mastra/db/aiDecisions",
  async () => (await import("./k1ToolStore")).decisionsStub,
);
vi.mock(
  "../../../../src/mastra/db/assumptions",
  async () => (await import("./k1ToolStore")).assumptionsStub,
);

const { ingestScheduleK1 } = await import("../../../../src/mastra/tools/ingest/ingestScheduleK1");
const { ingest1099Int } = await import("../../../../src/mastra/tools/ingest/ingest1099Forms");
const { ingest1099Oid } = await import("../../../../src/mastra/tools/ingest/ingest1099Oid");
const { loadAndEvaluateScenario } = await import("../../../../src/mastra/loadScenario");

const state = (key: string, value: unknown, category = "state_local_tax") =>
  store.facts.unshift({ key, category, value } as never);
const run = (tool: Parameters<typeof call>[0], input: object) =>
  call(tool, { year: 2025, ...input }) as Promise<{ askAgain?: string[]; factKey: string }>;

async function pending(): Promise<string[]> {
  const filing = { id: "filing-test", taxYear: 2025 };
  const scope = { userId: "owner-test", filingId: filing.id };
  return pendingInputs(await loadAndEvaluateScenario(scope, filing)).pendingFacts;
}

const CALIFORNIA = {
  "decisions.scope.must_file_federal": true,
  "decisions.scope.filing_status": "married_filing_jointly",
  "decisions.scope.must_file_ca_540": true,
  "decisions.scope.ca_residency": "full_year",
  "decisions.itemize_vs_standard": "standard",
};

beforeEach(() => {
  clearStore();
  decide(CALIFORNIA);
});

describe("the tax-exempt interest that California taxes", () => {
  const ANSWER = caScheduleCaAdditionKey("2b");
  const payer = { name: "First River Bank", tin: "00-2223334" };
  const texas = { payer, box8: 40_000 };

  it("a corrected Form 1099-INT takes the answer back, and the return waits for it", async () => {
    const { factKey } = await run(ingest1099Int, texas);
    expect(await pending()).toContain(ANSWER);
    state(ANSWER, 40_000);
    expect(await pending()).not.toContain(ANSWER);
    const corrected = await run(ingest1099Int, { ...texas, box8: 41_000, corrects: factKey });
    expect(corrected.askAgain).toEqual([ANSWER]);
    expect(valueOf(ANSWER)).toBeNull();
    expect(await pending()).toContain(ANSWER);
  });

  it("a K-1 with such interest takes it back too, and the return waits for both answers", async () => {
    await run(ingest1099Int, texas);
    state(ANSWER, 40_000);
    const fund = await run(ingestScheduleK1, {
      form: "1065",
      entityName: "Birch Fund LP",
      entityEin: "00-0008403",
      partnership: { partnerType: "limited" },
      boxes: [{ box: "18", code: "A", amount: 2000 }],
    });
    expect(fund.askAgain).toEqual([ANSWER]);
    expect(await pending()).toEqual(expect.arrayContaining([ANSWER, "k1.holding.birch-fund-lp"]));
  });

  it("a private activity bond's OID is asked again after a corrected form, with a box 2 too", async () => {
    state("employer.acme", { owner: "taxpayer", employerName: "Acme", box1: 450_000 }, "wages");
    const airport = { description: "Fresno Airport AMT 2031", cusip: "00000AAA1", box2: 3000 };
    const form = (box11: number) => ({ payer, bonds: [{ ...airport, box11 }] });
    const { factKeys } = (await run(ingest1099Oid, form(90_000))) as unknown as {
      factKeys: string[];
    };
    state(AMT_KEYS.privateActivityBondOid, 90_000, "other");
    const corrected = await run(ingest1099Oid, { ...form(91_000), corrects: factKeys[0] });
    expect(corrected.askAgain).toEqual([AMT_KEYS.privateActivityBondOid]);
    expect(await pending()).toContain(AMT_KEYS.privateActivityBondOid);
  });
});
