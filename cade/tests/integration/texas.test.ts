import {
  CA_RESIDENCY,
  CA_RESIDENCY_DECISION_KEY as residency,
  CA_SOURCE_INCOME_DECISION_KEY as source,
} from "@openreturn/engine/facts";
import { loadScenario } from "@openreturn/engine/scenarios";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, expect, it } from "vitest";
import { LIFE_QUESTIONS } from "../../src/deductions/lifeQuestions";

const dir = mkdtempSync(path.join(tmpdir(), "openreturn-texas-"));
process.env.APP_DB_PATH = path.join(dir, "app.db");
process.env.DECISION_REVIEW = "off";

const { createOwnerFiling } = await import("../../src/db/filings");
const { listFacts, recordFacts } = await import("../../src/db/taxFacts");
const { recordAIDecision } = await import("../../src/tools/core/aiDecisions");
const { getCaseState } = await import("../../src/tools/core/caseState");
const { recordTaxFacts } = await import("../../src/tools/core/taxFacts");
const { ingestW2 } = await import("../../src/tools/ingest/ingestW2");
const { answerLifeQuestions, closeDeductions, getDeductions, recordNamedExpenses } =
  await import("../../src/tools/deductions/deductions");

const { facts, decisions, taxYear: year } = await loadScenario("falendre");
const residentForm = "decisions.scope.must_file_ca_540";
const nonresidentForm = "decisions.scope.must_file_540nr";
let scope: { userId: string; filingId: string };
const context = () => ({ requestContext: { userId: scope.userId, userEmail: null } });
const state = () => getCaseState.execute({ year }, context());
const deductions = () => getDeductions.execute({}, context());

beforeEach(async () => {
  scope = { userId: crypto.randomUUID(), filingId: crypto.randomUUID() };
  await createOwnerFiling({ ...scope, taxYear: year });
});

const decide = (decisionKey: string, decision: unknown, rationale: string) =>
  recordAIDecision.execute(
    {
      year,
      decisionKey,
      decision,
      rationale,
      supportingFactKeys: [],
      confidence: "high",
      sourceNote: "Verbal",
    },
    context(),
  );

const texas = () =>
  decide(residency, CA_RESIDENCY.nonresident, "Falendre lived in Texas all year.");
const noSource = () => decide(source, false, "No income from California.");

async function seed(rows = facts) {
  await recordFacts(
    scope,
    rows.map(({ category, key, value, sourceNote }) => ({
      ...scope,
      id: crypto.randomUUID(),
      taxYear: year,
      category,
      key,
      value,
      sourceNote: sourceNote ?? "Synthetic",
    })),
  );
}

/* Record the residency and source answers through Cade, without either filing decision. */
async function intake() {
  await seed(facts.filter(({ category }) => category !== "health_coverage"));
  for (const row of decisions) {
    if (row.decisionKey !== residency && row.decisionKey !== source) {
      await decide(row.decisionKey, row.decision, row.rationale);
    }
  }
  await texas();
}

it("waits for the source answer, then finishes only the federal return on a no", async () => {
  await intake();
  expect(await state()).toMatchObject({
    pendingDecisions: [source],
    readyToFile: false,
    money: null,
  });
  await noSource();
  expect(await state()).toMatchObject({
    pendingDecisions: [],
    readyToFile: true,
    money: { federalTax: 25361, federalRefund: 2139, stateTax: null, stateRefund: null },
  });
}, 60_000);

it("a yes leaves 540NR open and withholds totals", async () => {
  await intake();
  await decide(source, true, "Rental in Fresno.");
  expect(await state()).toMatchObject({
    pendingDecisions: [nonresidentForm],
    readyToFile: false,
    money: null,
  });
});

it.each(["fresh", "old 540 no", "earlier source no", "corrected 540 yes"])(
  "not sure about California income keeps totals hidden (%s)",
  async (prior) => {
    if (prior === "corrected 540 yes") {
      const haviar = await loadScenario("haviar");
      await seed(haviar.facts);
      for (const row of haviar.decisions) {
        await decide(row.decisionKey, row.decision, row.rationale);
      }
      expect((await state()).readyToFile).toBe(true);
      await decide(residency, CA_RESIDENCY.nonresident, "Corrected to Texas all year.");
    } else {
      await intake();
      if (prior === "old 540 no") await decide(residentForm, false, "Prior residency answer.");
      if (prior === "earlier source no") await noSource();
      expect((await state()).readyToFile).toBe(prior !== "fresh");
    }

    await decide(source, true, "Unsure about California income. Hold for review.");
    if (prior === "corrected 540 yes") await decide(residentForm, false, "No longer resident.");
    expect(await state()).toMatchObject({
      readyToFile: false,
      money: null,
      pendingDecisions: expect.arrayContaining([nonresidentForm]),
    });
    if (prior === "earlier source no") {
      await noSource();
      expect((await state()).readyToFile).toBe(true);
    }
  },
  60_000,
);

it("recording blindness changes federal tax even though it was never pending", async () => {
  await seed(facts.filter(({ category }) => category === "identity"));
  await ingestW2.execute(
    ingestW2.inputSchema.parse({
      year,
      employer: { name: "Example", ein: "00-0000012" },
      box1: 60000,
      box2: 6000,
      box3: 60000,
      box4: 3720,
      box5: 60000,
      box6: 870,
      box15: "TX",
      box16: 0,
      box17: 0,
    }),
    context(),
  );
  await decide("decisions.scope.filing_status", "single", "Single.");
  await decide("decisions.scope.must_file_federal", true, "Wages above threshold.");
  await decide("decisions.scope.has_digital_assets", false, "No digital assets.");
  await decide("decisions.scope.has_reportable_sales", false, "No sales.");
  await decide("decisions.refund.refund_full_overpayment_federal", true, "Refund in full.");
  await texas();
  await noSource();
  await decide("decisions.itemize_vs_standard", "standard", "No itemized deductions.");
  const before = await state();
  expect(before).toMatchObject({
    readyToFile: true,
    pendingFacts: [],
    money: { federalTax: 5075, federalRefund: 925 },
  });
  await recordTaxFacts.execute(
    {
      year,
      facts: [{ category: "identity", key: "identity.blind", value: true, sourceNote: "Verbal" }],
    },
    context(),
  );
  expect((await state()).money).toMatchObject({ federalTax: 4835, federalRefund: 1165 });
}, 60_000);

it("a later California W-2 reopens a no", async () => {
  await intake();
  await noSource();
  await ingestW2.execute(
    ingestW2.inputSchema.parse({
      year,
      employer: { name: "Example", ein: "00-0000012" },
      box1: 1000,
      box2: 100,
      box3: 1000,
      box4: 62,
      box5: 1000,
      box6: 14.5,
      box15: "CA",
      box16: 1000,
      box17: 0,
    }),
    context(),
  );
  expect(await state()).toMatchObject({
    pendingDecisions: [nonresidentForm],
    readyToFile: false,
    money: null,
  });
});

it.each([
  [CA_RESIDENCY.fullYear, residentForm],
  [CA_RESIDENCY.partYear, nonresidentForm],
])("a correction to %s reopens the return despite the Texas address", async (corrected, key) => {
  await intake();
  await noSource();
  await decide(residency, corrected, "Corrected residence in California.");
  expect(await state()).toMatchObject({
    readyToFile: false,
    pendingDecisions: expect.arrayContaining([key]),
    money: null,
  });
});

const all = LIFE_QUESTIONS.map(({ id, ask }) => ({ id, ask: ask(year) }));
const federal = all.filter(({ id }) => id !== "investment_fees");
const vehicle = (questions: { id: string; ask: string }[]) =>
  questions.find(({ id }) => id === "ca_vehicle")!.ask;

it("keeps the same nine questions until residence is known and for Californians", async () => {
  expect((await deductions()).next).toEqual({ step: "ask_life_questions", questions: all });
  await decide(residency, CA_RESIDENCY.fullYear, "California all year.");
  expect((await deductions()).next).toEqual({ step: "ask_life_questions", questions: all });
});

it("asks eight federal questions in order, including the yearly tax based on value", async () => {
  await texas();
  await noSource();
  const { lifeQuestions } = await deductions();
  expect(lifeQuestions.map(({ id }) => id)).toEqual(federal.map(({ id }) => id));
  expect(lifeQuestions.map(({ ask }) => ask).join(" ")).not.toContain("California");
  expect(vehicle(lifeQuestions)).toMatch(/yearly.*value/);
});

it("keeps advisory fees on Form 540NR", async () => {
  await texas();
  await decide(nonresidentForm, true, "California return needed.");
  expect((await deductions()).lifeQuestions.map(({ id }) => id)).toEqual(all.map(({ id }) => id));
});

it("records zero with the actual question and closes without asking the amount", async () => {
  // The standard deduction needs her age. Leave all deduction amounts unanswered.
  await seed(facts.filter(({ category, key }) => category === "wages" || key === "identity.dob"));
  await decide("decisions.scope.filing_status", "single", "Single.");
  await texas();
  await noSource();
  const ask = vehicle((await deductions()).lifeQuestions);
  const answers = federal.map(({ id }) => ({ id, answer: false, sourceNote: "Verbal" }));
  await answerLifeQuestions.execute({ answers }, context());
  const zero = (await listFacts(scope, {})).find(
    (row) => row.key === "state_local_tax.personal_property",
  );
  expect(zero).toMatchObject({ value: 0, sourceNote: `"${ask}" No. Verbal` });
  expect(zero?.sourceNote).toMatch(/yearly.*value/);
  const door = await recordNamedExpenses.execute(
    { expenses: [], nothingElse: true, sourceNote: "Verbal" },
    context(),
  );
  expect(door.next, JSON.stringify(door.next)).toMatchObject({ step: "close" });
  const close = await closeDeductions.execute({}, context());
  expect(close.closed).toBe(true);
  expect(close.summary).toContain("federal");
  expect(close.summary).not.toContain("California");
}, 60_000);
