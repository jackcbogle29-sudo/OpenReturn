/*
 * The questions every return gets, from the skipped question to the finished
 * forms, through Cade's own tools over a real app.db in a temp file. Alex is
 * single and files in California; Wren files a joint return and none there.
 * Their scenarios are finished returns saved before these questions waited.
 */

import { RequestContext } from "@mastra/core/request-context";
import { CAPITAL_LOSS_CARRYOVER_KEYS, PRIOR_YEAR_RETURN_KEYS } from "@openreturn/engine/facts";
import { loadScenario } from "@openreturn/engine/scenarios";
import { mkdtempSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { LIFE_QUESTION_IDS } from "../../src/mastra/deductions/lifeQuestions";
import type { CadeRequestContext } from "../../src/mastra/server/requestContext";
import {
  EVERY_NONE,
  keysOf,
  NO_CALIFORNIA_PAYMENTS,
  NO_FEDERAL_PAYMENTS,
  NO_PERSONAL,
  NO_SPOUSE_BLIND,
  TAKES_STANDARD,
} from "./everyReturnFixtures";

/* Set before the db modules load: they read the paths when they first open. */
const dir = mkdtempSync(path.join(tmpdir(), "openreturn-every-return-test-"));
process.env.APP_DB_PATH = path.join(dir, "app.db");
process.env.MASTRA_DB_PATH = path.join(dir, "mastra.db");
process.env.DOCUMENTS_PATH = path.join(dir, "documents");
process.env.DECISION_REVIEW = "off";

/* The blank forms from sources/: the runtime copy is made at build time. */
const SOURCES = path.resolve(__dirname, "../../../sources");
vi.mock("../../src/mastra/formAssets", () => ({
  loadBlankPdf: ({ relativeDir, taxYear }: { relativeDir: string; taxYear: number }) =>
    readFile(path.join(SOURCES, String(taxYear), "forms", relativeDir, "blank.pdf")),
}));

const filings = await import("../../src/mastra/db/filings");
const { recordFacts } = await import("../../src/mastra/db/taxFacts");
const { recordDecision } = await import("../../src/mastra/db/aiDecisions");
const { recordAIDecision } = await import("../../src/mastra/tools/core/aiDecisions");
const { getCaseState } = await import("../../src/mastra/tools/core/caseState");
const { generateTaxDocuments } = await import("../../src/mastra/tools/core/generateTaxDocuments");
const { recordTaxFacts } = await import("../../src/mastra/tools/core/taxFacts");
const { answerLifeQuestions, closeDeductions, recordNamedExpenses } =
  await import("../../src/mastra/tools/deductions/deductions");
const { recordDependent } = await import("../../src/mastra/tools/entities/recordDependent");

const ITEMIZE = "decisions.itemize_vs_standard";
const SCHEDULE_A = "decisions.scope.must_file_schedule_a";
const TOLD = { taxpayerWasTold: true };
const YEAR = 2025;
const JOINT = "married_filing_jointly";
const alex = await loadScenario("alex");
const wren = await loadScenario("wren");

type Fact = { category: string; key: string; value: unknown };
type Scenario = typeof alex;

let count = 0;

/* A finished return, saved, and Cade's tools on it. */
async function savedReturn({ facts, decisions }: Pick<Scenario, "facts" | "decisions">) {
  const userId = `owner-${(count += 1)}`;
  const filingId = crypto.randomUUID();
  const scope = { userId, filingId };
  const row = () => ({ id: crypto.randomUUID(), userId, filingId, taxYear: YEAR });
  await filings.createOwnerFiling({ filingId, userId, taxYear: YEAR });
  const save = (rows: Fact[]) =>
    recordFacts(
      scope,
      rows.map(({ category, key, value }) => ({ ...row(), category, key, value })),
    );
  await save(facts);
  for (const { decisionKey, decision, rationale, dissentingConsiderations } of decisions) {
    const confidence = "high" as const;
    const supportingFactKeys: string[] = [];
    await recordDecision(scope, {
      ...row(),
      decisionKey,
      decision,
      rationale,
      supportingFactKeys,
      confidence,
      dissentingConsiderations: dissentingConsiderations ?? undefined,
    });
  }
  const call = (tool: unknown, input: unknown) =>
    (tool as { execute: (input: unknown, context: unknown) => Promise<any> }).execute(input, {
      requestContext: new RequestContext<CadeRequestContext>([
        ["userId", userId],
        ["userEmail", "owner@example.test"],
      ]),
    });
  /* Five facts a call, as the tool takes them. */
  const record = async (...answers: Fact[]) => {
    for (let at = 0; at < answers.length; at += 5) {
      const batch = answers.slice(at, at + 5).map((fact) => ({ ...fact, sourceNote: '"No"' }));
      await call(recordTaxFacts, { year: YEAR, facts: batch });
    }
  };
  const decide = (decision: string | boolean, more: object = {}) =>
    call(recordAIDecision, {
      year: YEAR,
      decisionKey: ITEMIZE,
      decision,
      rationale: "The taxpayer said so.",
      supportingFactKeys: [],
      confidence: "high",
      sourceNote: "verbal",
      ...more,
    });
  const state = () => call(getCaseState, { year: YEAR });
  const pending = async () => {
    const { pendingDecisions, pendingFacts } = await state();
    return [...pendingDecisions, ...pendingFacts];
  };
  const generate = () => call(generateTaxDocuments, { year: YEAR });
  return { call, record, save, decide, state, pending, generate };
}

const without = (scenario: Scenario, ...keys: string[]) => ({
  facts: scenario.facts,
  decisions: scenario.decisions.filter(({ decisionKey }) => !keys.includes(decisionKey)),
});

const filedAs = <T extends Pick<Scenario, "decisions">>(scenario: T, decision: string): T => ({
  ...scenario,
  decisions: scenario.decisions.map((row) =>
    row.decisionKey === "decisions.scope.filing_status" ? { ...row, decision } : row,
  ),
});

describe("a finished return that never got the questions", () => {
  it("is not ready, says what to ask, and makes no forms", async () => {
    const saved = await savedReturn(without(alex, ITEMIZE));
    const open = {
      readyToFile: false,
      pendingDecisions: [ITEMIZE],
      pendingFacts: keysOf([...NO_PERSONAL, ...NO_FEDERAL_PAYMENTS, ...NO_CALIFORNIA_PAYMENTS]),
    };
    expect(await saved.state()).toMatchObject({ ...open, money: null });
    const { readyToFile: _, ...pending } = open;
    expect(await saved.generate()).toMatchObject({ status: "pending_inputs", ...pending });
  });

  it("is ready after one round of no, with the numbers and the forms it had", async () => {
    const saved = await savedReturn(without(alex, ITEMIZE));
    await saved.record(...NO_PERSONAL, ...NO_FEDERAL_PAYMENTS, ...NO_CALIFORNIA_PAYMENTS);
    await saved.decide("standard");
    expect(await saved.state()).toMatchObject({
      readyToFile: true,
      money: { federalRefund: 585, stateOwed: 3 },
    });
    const { status, documents } = await saved.generate();
    expect(status).toBe("ok");
    expect(documents.map(({ formId }: { formId: string }) => formId)).toEqual([
      "form-1040",
      "form-540",
    ]);
  }, 60_000);

  it("asks a joint return about the spouse, and only a California return about its payments", async () => {
    const saved = await savedReturn(wren);
    expect(await saved.pending()).toEqual(
      keysOf([...NO_PERSONAL, ...NO_SPOUSE_BLIND, ...NO_FEDERAL_PAYMENTS]),
    );
    await saved.record(...EVERY_NONE.filter((fact) => !fact.key.startsWith("ca_payments.")));
    expect((await saved.state()).readyToFile).toBe(true);
  });
});

describe("a partial answer", () => {
  it("leaves the parts of the question that it does not answer", async () => {
    const saved = await savedReturn(wren);
    await saved.record(...NO_PERSONAL.slice(1), ...NO_SPOUSE_BLIND, {
      category: "estimated_payments",
      key: "estimated_tax.payment.q1",
      value: { date: "2025-04-15", amount: 1000 },
    });
    expect(await saved.pending()).toEqual(
      keysOf([NO_PERSONAL[0]!, ...NO_FEDERAL_PAYMENTS.slice(1)]),
    );
  });

  it.each([
    ["capital_gains", CAPITAL_LOSS_CARRYOVER_KEYS.longTerm, -5000, 5000],
    ["estimated_payments", "estimated_tax.prior_year_overpayment_applied", null, 0],
    ["estimated_payments", "estimated_tax.extension_payment", false, 0],
    ["capital_gains", CAPITAL_LOSS_CARRYOVER_KEYS.longTerm, "5,000", 5000],
    ["identity", "identity.blind", "yes", true],
    ["dependents", "dependents.claimed", true, false],
  ])(
    "a value no form reads is refused, and one saved before is asked again: %s %s %j",
    async (category, key, wrong, right) => {
      const saved = await savedReturn(wren);
      await saved.record(...NO_PERSONAL, ...NO_SPOUSE_BLIND, ...NO_FEDERAL_PAYMENTS);
      const refused = saved.record({ category, key, value: wrong });
      await expect(refused).rejects.toThrow(`Nothing was recorded. "${key}" holds`);
      expect(await saved.pending()).toEqual([]);
      await saved.save([{ category, key, value: wrong }]);
      expect(await saved.pending()).toEqual([key]);
      await saved.record({ category, key, value: right });
      expect(await saved.pending()).not.toContain(key);
    },
  );

  it("a year's total saved beside a payment in it is asked again: the return counts both", async () => {
    const saved = await savedReturn(wren);
    await saved.record(...NO_PERSONAL, ...NO_SPOUSE_BLIND, ...NO_FEDERAL_PAYMENTS);
    const payment = (slug: string, value: number) => ({
      category: "estimated_payments",
      key: `estimated_tax.payment.${slug}`,
      value,
    });
    await saved.save([payment("q1", 1_000), payment("total", 4_000)]);
    expect(await saved.pending()).toEqual(["estimated_tax.payment.total"]);
    await saved.record(payment("q1", 0));
    expect((await saved.state()).money.federalRefund).toBe(5_250);
  });

  it("a recorded dependent answers for the dependents", async () => {
    const saved = await savedReturn(wren);
    expect(await saved.pending()).toContain("dependents.claimed");
    await saved.call(recordDependent, {
      year: YEAR,
      firstName: "Egwene",
      lastName: "Wren",
      ssn: "900-45-6788",
      relationship: "Daughter",
      dob: "08/12/2014",
      monthsLivedWithYou: 12,
      livedInUs: true,
      usCitizenOrResident: true,
      sourceNote: "verbal",
    });
    expect(await saved.pending()).not.toContain("dependents.claimed");
  });
});

describe("last year's return on file", () => {
  const form1040 = (lines: Record<string, number>, filed: object = {}): Fact => ({
    category: "prior_year_return",
    key: PRIOR_YEAR_RETURN_KEYS.form1040,
    value: { returnYear: 2024, filingStatus: "single", lines, ...filed },
  });
  const scheduleD: Fact = {
    category: "prior_year_return",
    key: PRIOR_YEAR_RETURN_KEYS.scheduleD,
    value: { returnYear: 2024, line7: 0, line15: -10_000, line16: -10_000, line21: -3_000 },
  };
  const form540: Fact = {
    category: "prior_year_return",
    key: PRIOR_YEAR_RETURN_KEYS.form540,
    value: { returnYear: 2024, returnForm: "540", lines: { line17: 90_000 } },
  };
  const CARRYOVERS = Object.values(CAPITAL_LOSS_CARRYOVER_KEYS);
  const APPLIED = "estimated_tax.prior_year_overpayment_applied";
  const CA_APPLIED = "ca_payments.prior_year_overpayment_applied";

  it("answers for what it carried over: an amount, or none", async () => {
    const saved = await savedReturn(alex);
    await saved.save([form1040({ line11: 90_000, line15: 75_000 })]);
    const open = await saved.pending();
    for (const key of [...CARRYOVERS, APPLIED]) expect(open).not.toContain(key);
    expect(open).toContain(CA_APPLIED);
    expect(open).toContain("estimated_tax.payment.total");
    await saved.save([form540]);
    expect(await saved.pending()).not.toContain(CA_APPLIED);
  });

  it("asks again about a none stated before it came in, when it shows an amount", async () => {
    const saved = await savedReturn(alex);
    await saved.record(...EVERY_NONE);
    await saved.save([form1040({ line7: -3_000, line15: 75_000, line36: 4_754 }), scheduleD]);
    const reopened = [CAPITAL_LOSS_CARRYOVER_KEYS.longTerm, APPLIED];
    expect((await saved.state()).pendingFacts).toEqual(reopened);
    await saved.record(
      { category: "capital_gains", key: reopened[0]!, value: 7_000 },
      { category: "estimated_payments", key: APPLIED, value: 0 },
    );
    expect((await saved.state()).pendingFacts).not.toContain(APPLIED);
  });

  it("asks again when the Schedule D comes in after the 1040 and the none", async () => {
    const saved = await savedReturn(alex);
    await saved.save([form1040({ line7: -3_000, line15: 75_000 })]);
    await saved.record(...EVERY_NONE);
    expect((await saved.state()).pendingFacts).toEqual([]);
    await saved.save([scheduleD]);
    expect((await saved.state()).pendingFacts).toEqual([CAPITAL_LOSS_CARRYOVER_KEYS.longTerm]);
  });

  const SEPARATE = "married_filing_separately";
  it.each([
    ["joint, then joint", wren, { filingStatus: JOINT }, false],
    ["separate, then separate", filedAs(wren, SEPARATE), { filingStatus: SEPARATE }, false],
    ["single, then joint: the spouse's is missing", wren, {}, true],
    ["joint, then separate: it is divided", filedAs(wren, SEPARATE), { filingStatus: JOINT }, true],
    ["joint, then single: it is divided", alex, { filingStatus: JOINT }, true],
    ["no status read", alex, { filingStatus: undefined }, true],
    ["the 2023 return", alex, { returnYear: 2023 }, true],
  ])("answers for the same filers and the year before only: %s", async (_, now, filed, asked) => {
    const saved = await savedReturn(now);
    await saved.save([form1040({ line11: 90_000, line15: 75_000, line36: 400 }, filed)]);
    const open = await saved.pending();
    const carried = [...CARRYOVERS, APPLIED];
    expect(carried.filter((key) => open.includes(key))).toEqual(asked ? carried : []);
  });

  it("an older return does not open a none again", async () => {
    const saved = await savedReturn(alex);
    await saved.record(...EVERY_NONE);
    await saved.save([form1040({ line11: 90_000, line36: 400 }, { returnYear: 2023 })]);
    expect((await saved.state()).pendingFacts).toEqual([]);
  });

  it("does not answer for a 2024 loss whose Schedule D was not read", async () => {
    const saved = await savedReturn(alex);
    await saved.save([form1040({ line7: -3_000, line15: 75_000 })]);
    expect(await saved.pending()).toEqual(expect.arrayContaining(CARRYOVERS));
    await saved.save([scheduleD]);
    const open = await saved.pending();
    for (const key of CARRYOVERS) expect(open).not.toContain(key);
  });
});

describe("the choice to itemize", () => {
  const PROPERTY_TAX = {
    category: "state_local_tax",
    key: "state_local_tax.real_estate",
    value: 20_000,
  };
  const answered = async (base = without(alex, ITEMIZE)) => {
    const saved = await savedReturn(base);
    await saved.record(...EVERY_NONE);
    return saved;
  };

  it("opens again when amounts arrive that beat the standard deduction", async () => {
    const saved = await answered();
    await saved.decide("standard");
    // $15,750.40 itemized prints as the $15,750 of the standard deduction.
    await saved.record({ ...PROPERTY_TAX, value: 11_715.4 });
    expect((await saved.state()).readyToFile).toBe(true);

    await saved.record(PROPERTY_TAX);
    expect(await saved.state()).toMatchObject({
      readyToFile: false,
      pendingDecisions: [ITEMIZE],
      deductions: { federal: { itemized: 24_035, standard: 15_750 } },
    });
    await saved.decide("itemized");
    expect((await saved.state()).pendingDecisions).toEqual([]);
  });

  it("is the taxpayer's: the smaller deduction stands once they were told, on those amounts", async () => {
    const saved = await answered();
    await saved.record(PROPERTY_TAX);
    const refused = saved.decide("standard", { dissentingConsiderations: "Itemizing is $24,035." });
    await expect(refused).rejects.toThrow("federal $24,035 itemized, $15,750 standard");
    await expect(refused).rejects.toThrow("call again with taxpayerWasTold: true");
    expect(await saved.pending()).toEqual([ITEMIZE]);
    await saved.decide("standard", TOLD);
    expect((await saved.state()).readyToFile).toBe(true);
    await saved.record({ ...PROPERTY_TAX, value: 21_000 });
    expect(await saved.pending()).toEqual([ITEMIZE]);
  });

  it("asks again when a correction makes the itemized deductions the smaller ones", async () => {
    const saved = await answered();
    await saved.record(PROPERTY_TAX);
    // A text on itemizing names the standard deduction, which no correction changes.
    const text = "The standard deduction is $15,750; itemizing is larger by $8,285.";
    await saved.decide("itemized", { dissentingConsiderations: text });
    expect((await saved.state()).pendingDecisions).toEqual([]);
    await saved.record({ ...PROPERTY_TAX, value: 2_000 });
    expect((await saved.state()).pendingDecisions).toEqual([ITEMIZE]);
  });

  it("asks again about a smaller choice saved before the tool said what it gives up", async () => {
    const base = without(alex, ITEMIZE);
    const kept = {
      ...base.decisions[0]!,
      ...TAKES_STANDARD,
      dissentingConsiderations: "Itemizing gives $24,035; they still take the $15,750.",
    };
    const saved = await answered({ ...base, decisions: [...base.decisions, kept] });
    expect(await saved.pending()).toEqual([]);
    await saved.record(PROPERTY_TAX);
    expect(await saved.pending()).toEqual([ITEMIZE]);
  });

  it("takes only its two words", async () => {
    const saved = await answered();
    await expect(saved.decide("itemize")).rejects.toThrow(/"itemized" or "standard"/);
  });

  it("waits for the rest of a deduction stated in part, which could be the larger one", async () => {
    const saved = await answered();
    await saved.decide("standard");
    const LOAN = "mortgage.outstanding_principal_form_1098";
    await saved.record(
      { category: "mortgage", key: "mortgage.interest_form_1098", value: 30_000 },
      { ...PROPERTY_TAX, value: 10_000 },
    );
    expect(await saved.pending()).toEqual([ITEMIZE, LOAN]);
    await saved.record({ category: "mortgage", key: LOAN, value: 400_000 });
    expect(await saved.state()).toMatchObject({
      pendingDecisions: [ITEMIZE],
      pendingFacts: [],
      deductions: { federal: { itemized: 44_035, standard: 15_750 } },
    });
  });

  it("waits for who received gifts above 20% of income", async () => {
    const saved = await answered();
    await saved.decide("standard");
    await saved.record({ category: "charitable", key: "charitable.cash", value: 20_000 });
    const WHO = "charitable.all_to_fifty_percent_organizations";
    expect(await saved.pending()).toEqual([ITEMIZE, WHO]);
    await expect(saved.decide("standard")).rejects.toThrow(
      `true. The return still waits for: ${WHO}.`,
    );
    await saved.record({ category: "charitable", key: WHO, value: true });
    expect(await saved.pending()).toEqual([ITEMIZE]);
  });

  it("counts California estimated tax once it is known what was paid during the year", async () => {
    const saved = await answered();
    await saved.decide("standard");
    const PAID = "state_local_tax.estimated_payments";
    await saved.record({
      category: "estimated_payments",
      key: "ca_payments.estimated_tax",
      value: 20_000,
    });
    expect(await saved.pending()).toEqual([PAID]);
    await saved.record({ category: "state_local_tax", key: PAID, value: 20_000 });
    expect(await saved.state()).toMatchObject({
      pendingDecisions: [ITEMIZE],
      deductions: { federal: { itemized: 24_035 } },
    });
  });

  it("names the answers the comparison waits for, and stands while they come in", async () => {
    const saved = await answered(filedAs(without(alex, ITEMIZE), "married_filing_separately"));
    const waits = [
      { category: "identity", key: "identity.spouse.dob", value: "02/02/1985" },
      { category: "other", key: "filing_status.spouse_itemizes", value: false },
    ];
    for (const fact of waits) {
      await expect(saved.decide("standard")).rejects.toThrow(fact.key);
    }
    await saved.decide("standard", TOLD);
    for (const fact of waits) {
      expect(await saved.state()).toMatchObject({
        pendingDecisions: [],
        deductions: { federal: null },
      });
      await saved.record(fact);
    }
    expect(await saved.state()).toMatchObject({
      pendingDecisions: [],
      deductions: { federal: { itemized: 4_035, standard: 15_750 } },
    });
  });

  it("stands once they were told why when a gap leaves nothing to compare", async () => {
    const saved = await answered();
    await saved.record({ category: "charitable", key: "charitable.noncash", value: 20_000 });
    await expect(saved.decide("standard")).rejects.toThrow(/cannot be compared.*20% of AGI/);
    const { pendingDecisions, deductions } = await saved.state();
    expect(pendingDecisions).toEqual([ITEMIZE]);
    expect(deductions).toMatchObject({ federal: null, gap: expect.stringContaining("20% of AGI") });
    await saved.decide("standard", TOLD);
    expect((await saved.state()).readyToFile).toBe(true);
  });

  it("a dual-status alien has no standard deduction, so itemizing settles it", async () => {
    const saved = await answered();
    await saved.record({
      category: "other",
      key: "federal_return.dual_status_alien",
      value: true,
    });
    await expect(saved.decide("standard")).rejects.toThrow("$4,035 itemized, $0 standard");
    await saved.decide("itemized");
    expect((await saved.state()).pendingDecisions).toEqual([]);
  });

  it("a smaller choice names what it gives up on both returns, and the deductions conversation keeps it", async () => {
    const saved = await answered(without(alex, ITEMIZE, "decisions.scope.must_file_schedule_ca"));
    await saved.record(PROPERTY_TAX);
    // Schedule A files with this choice, and would not with the next.
    await saved.decide("itemized");
    const both =
      "federal $24,035 itemized, $15,750 standard; California $20,000 itemized, $5,706 standard.";
    await expect(saved.decide("standard")).rejects.toThrow(both);
    await saved.decide("standard", TOLD);
    expect((await saved.state()).readyToFile).toBe(true);

    const no = (id: string) => ({ id, answer: false, sourceNote: "No" });
    await saved.record({ category: "mortgage", key: "mortgage.interest_form_1098", value: 0 });
    const answers = LIFE_QUESTION_IDS.filter((id) => id !== "owns_home").map(no);
    await saved.call(answerLifeQuestions, { answers });
    const done = { expenses: [], nothingElse: true, sourceNote: "Nothing else" };
    await saved.call(recordNamedExpenses, done);
    expect(await saved.call(closeDeductions, {})).toMatchObject({
      closed: true,
      recorded: [],
      summary: expect.stringContaining(
        `You keep the standard deduction, as you asked. This gives up a larger deduction: ${both}`,
      ),
    });
    expect((await saved.state()).readyToFile).toBe(true);
  });

  it("settles without the deductions conversation when California alone gains", async () => {
    const saved = await answered(without(alex, ITEMIZE, "decisions.scope.must_file_schedule_ca"));
    await saved.record({ category: "charitable", key: "charitable.cash", value: 9_000 });
    const refused = saved.decide("standard");
    await expect(refused).rejects.toThrow("deduction: California $9,000 itemized, $5,706 standard");
    await expect(refused).rejects.toThrow(`record ${SCHEDULE_A} true first`);
    await saved.decide(true, { decisionKey: SCHEDULE_A });
    await saved.decide("standard");
    expect((await saved.state()).pendingDecisions).toEqual([]);
  });

  it("offers Schedule A for California only when California loses by the choice", async () => {
    const saved = await answered(without(alex, ITEMIZE, "decisions.scope.must_file_schedule_ca"));
    const refusal = async (choice: string) =>
      saved.decide(choice).then(
        () => "",
        (error: Error) => error.message,
      );
    // California deducts no state income tax, and an itemized federal return files Schedule A.
    await saved.record({ ...PROPERTY_TAX, key: "state_local_tax.estimated_payments" });
    expect(await refusal("standard")).toMatch(
      /\$24,035 itemized, \$15,750 standard\. .*Told: true\.$/,
    );
    await saved.record(PROPERTY_TAX, {
      ...PROPERTY_TAX,
      key: "state_local_tax.estimated_payments",
      value: 0,
    });
    expect(await refusal("standard")).toContain(`record ${SCHEDULE_A} true first`);
    await saved.decide(true, { decisionKey: SCHEDULE_A });
    expect(await refusal("standard")).toMatch(
      /\$24,035 itemized, \$15,750 standard\. .*Told: true\.$/,
    );
  });

  it("waits when California alone gains, until the deductions conversation closes", async () => {
    const saved = await answered(without(alex, ITEMIZE, "decisions.scope.must_file_schedule_ca"));
    await saved.decide("standard");
    await saved.record({ category: "charitable", key: "charitable.cash", value: 9_000 });
    expect(await saved.state()).toMatchObject({
      pendingDecisions: [ITEMIZE],
      deductions: {
        federal: { itemized: 13_035, standard: 15_750 },
        ca: { itemized: 9_000, standard: 5_706 },
      },
    });

    const no = (id: string) => ({ id, answer: false, sourceNote: "No" });
    const answers = LIFE_QUESTION_IDS.filter((id) => id !== "gave_money").map(no);
    await saved.call(answerLifeQuestions, { answers });
    const done = { expenses: [], nothingElse: true, sourceNote: "Nothing else" };
    await saved.call(recordNamedExpenses, done);
    expect(await saved.call(closeDeductions, {})).toMatchObject({ closed: true });
    expect((await saved.state()).pendingDecisions).toEqual([]);
  });
});
