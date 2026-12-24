/*
 * Two forms from one company, through the ingest tools, a real app.db (a temp
 * file) and the engine. A second form that would take the first one's fact key
 * is refused before any write, and the message says how to call again: with
 * corrects, or with an id of its own.
 */

import { RequestContext } from "@mastra/core/request-context";
import type { EvaluatedScenario } from "@openreturn/engine";
import {
  isCleanVehicleFactKey,
  isDependentCareProviderFactKey,
  isDividendFactKey,
  isEnergyInvoiceFactKey,
  isEsppPurchaseFact,
  isForeignIncomeStatementKey,
  isForm1098TFactKey,
  isForm1099SFactKey,
  isGamblingWinningsFactKey,
  isGovernmentPaymentsFactKey,
  isHouseholdEmployeeFactKey,
  isHsaDistributionFactKey,
  isInterestFactKey,
  isIsoExerciseFactKey,
  isK1FactKey,
  isLtcBenefitsFactKey,
  isMarketplaceCoverageFactKey,
  isMiscIncomeFactKey,
  isNoncashGiftFactKey,
  isNonemployeeCompensationFactKey,
  isOidFactKey,
  isPaymentTransactionsFactKey,
  isRetirementDistributionFactKey,
  isSavingsBondCashedFactKey,
  isSection1256StatementFactKey,
  isSocialSecurityFactKey,
  isStudentLoanInterestFactKey,
  isW2FactKey,
} from "@openreturn/engine/facts";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it, vi } from "vitest";
import type { CadeRequestContext } from "../../src/mastra/server/requestContext";

/* The K-1 tools evaluate the return: on a busy machine the first call takes seconds. */
vi.setConfig({ testTimeout: 30_000 });

/* Set before the db modules load: they read the paths when they first open. */
const dir = mkdtempSync(path.join(tmpdir(), "openreturn-repeat-forms-test-"));
process.env.APP_DB_PATH = path.join(dir, "app.db");
process.env.MASTRA_DB_PATH = path.join(dir, "mastra.db");
process.env.DOCUMENTS_PATH = path.join(dir, "documents");

const filings = await import("../../src/mastra/db/filings");
const taxFacts = await import("../../src/mastra/db/taxFacts");
const decisions = await import("../../src/mastra/db/aiDecisions");
const { loadAndEvaluateScenario } = await import("../../src/mastra/loadScenario");
const { ingestTools } = await import("../../src/mastra/tools/ingest/ingestTools");

const YEAR = 2025;

interface Filing {
  scope: { userId: string; filingId: string };
  context: { requestContext: RequestContext<CadeRequestContext> };
}

let filingCount = 0;

async function newFiling(): Promise<Filing> {
  filingCount += 1;
  const scope = { userId: `repeat-${filingCount}`, filingId: crypto.randomUUID() };
  await filings.createOwnerFiling({ ...scope, taxYear: YEAR });
  const requestContext = new RequestContext<CadeRequestContext>([
    ["userId", scope.userId],
    ["userEmail", `${scope.userId}@example.test`],
  ]);
  return { scope, context: { requestContext } };
}

type Result = Record<string, unknown> & { note?: string };
type Input = Record<string, unknown>;

function callNow(filing: Filing, tool: string, input: Input): Promise<Result> {
  const { execute } = ingestTools[tool] as unknown as {
    execute: (input: unknown, context: unknown) => Promise<Result>;
  };
  return execute({ year: YEAR, ...input }, filing.context);
}

/* Two writes in one millisecond have no newest: the tests wait between writes. */
async function call(filing: Filing, tool: string, input: Input): Promise<Result> {
  await sleep(2);
  return callNow(filing, tool, input);
}

const record = (filing: Filing, category: string, facts: Record<string, unknown>) =>
  taxFacts.recordFacts(
    filing.scope,
    Object.entries(facts).map(([key, value]) => ({
      id: crypto.randomUUID(),
      ...filing.scope,
      taxYear: YEAR,
      category,
      key,
      value,
      sourceNote: "test",
    })),
  );

/* The key a call returned: a record of several bonds returns one for each. */
const keyIn = (result: Result) => (result.factKey ?? (result.factKeys as string[])[0]) as string;

/* Every row on file, newest first, and the newest value of each key. */
const rowsOf = (filing: Filing) => taxFacts.listFacts(filing.scope, { limit: 2000 });
async function factsOf(filing: Filing): Promise<Record<string, unknown>> {
  const rows = await rowsOf(filing);
  return Object.fromEntries([...rows].reverse().map((row) => [row.key, row.value]));
}
const keysOf = async (filing: Filing) => Object.keys(await factsOf(filing));

const payer = { name: "First River Bank", tin: "00-2223334" };
const address = { line1: "9 Elm St", city: "Fresno", state: "CA", zip: "93701" };
const w2Boxes = { box3: 0, box4: 0, box5: 0, box6: 0, box15: "CA", box16: 0, box17: 0 };
const k1 = { form: "1120-S", entityName: "River Bakery Inc", entityEin: "00-7778889" };
const provider = {
  name: "Sunny Days Preschool",
  address,
  tin: "00-1010101",
  householdEmployee: false,
};
const months = Array.from({ length: 12 }, () => ({}));
const vehicle = {
  kind: "new",
  vin: "1AAAA00A00A000001",
  modelYear: 2025,
  make: "Aurelle",
  model: "Sona S2",
  dateOfSale: "02/08/2025",
  placedInServiceDate: "02/08/2025",
  maximumCredit: 7500,
  answers: { acquiredForUse: true, businessUsePercent: 0 },
};
const gift = {
  donee: {
    name: "Wheels for Work",
    street: "1 Main St",
    city: "Fresno",
    state: "CA",
    zip: "93701",
  },
  box1: "06/12/2025",
  box2b: "2012",
  box2c: "Honda",
  box2d: "Civic",
  box3: "1AAAA00A00A000002",
  box5a: false,
  box5b: false,
  box6a: false,
};
const bond = {
  serialNumber: "L000000123EE",
  series: "EE",
  format: "paper",
  issueDate: "03/2004",
  faceValue: 10000,
  proceeds: 10420,
  ownerQualifies: true,
};
const zeroBond = { description: "Alder Rail zero 2031", cusip: "00077ALD1", box1: 1260 };
const certificate = { issuerName: "Fresno Housing Agency", creditRatePercent: 20 };

/*
 * One document of each tool, the changes that make another real one with the
 * same default key, and an id for that one where the tool takes one. No isRead:
 * the return holds one.
 */
interface RepeatCase {
  tool: string;
  form: Input;
  other: Input;
  ownId?: Input;
  isRead?: (key: string) => boolean;
}

const cases: RepeatCase[] = [
  {
    tool: "ingest-w2-structured",
    form: { ...w2Boxes, employer: { name: "Acme", ein: "00-1112223" }, box1: 80000, box2: 9000 },
    other: { box1: 20000 },
    ownId: { employerSlug: "acme.second" },
    isRead: isW2FactKey,
  },
  {
    tool: "ingest-1099-int",
    form: { payer, box1: 1000 },
    other: { box1: 4000 },
    ownId: { accountSlug: "river.2" },
    isRead: isInterestFactKey,
  },
  {
    tool: "ingest-1099-div",
    form: { payer, box1a: 5000 },
    other: { box1a: 1000 },
    ownId: { accountSlug: "river.2" },
    isRead: isDividendFactKey,
  },
  {
    tool: "ingest-1099-misc",
    form: { payer, box3: 700 },
    other: { box3: 900 },
    ownId: { accountSlug: "river.2" },
    isRead: isMiscIncomeFactKey,
  },
  {
    tool: "ingest-1099-oid",
    form: { payer, bonds: [zeroBond] },
    other: { bonds: [{ ...zeroBond, box1: 300 }] },
    ownId: { accountSlug: "river.2" },
    isRead: isOidFactKey,
  },
  {
    tool: "ingest-1099-b-futures",
    form: { payer, box11: 4000 },
    other: { box11: -900 },
    ownId: { accountSlug: "river.2" },
    isRead: isSection1256StatementFactKey,
  },
  {
    tool: "ingest-foreign-income-statement",
    form: { payerName: payer.name, grossIncome: 800 },
    other: { grossIncome: 300 },
    ownId: { accountSlug: "river.2" },
    isRead: isForeignIncomeStatementKey,
  },
  {
    tool: "ingest-1099-g",
    form: { payer, box2: 400 },
    other: { box2: 650 },
    ownId: { formId: "refund.2" },
    isRead: isGovernmentPaymentsFactKey,
  },
  {
    tool: "ingest-1099-k",
    form: { payer, accountNumber: "77", box1a: 9000 },
    other: { box1a: 2500 },
    ownId: { formId: "77.2" },
    isRead: isPaymentTransactionsFactKey,
  },
  {
    tool: "ingest-1099-nec",
    form: { payer, accountNumber: "77", box1: 5000 },
    other: { box1: 3000 },
    ownId: { formId: "77.2" },
    isRead: isNonemployeeCompensationFactKey,
  },
  {
    tool: "ingest-w2g",
    form: { payer, box1: 1250, box2: "03/14/2025", box3: "Slots" },
    other: { box3: "Keno" },
    ownId: { winId: "march.2" },
    isRead: isGamblingWinningsFactKey,
  },
  {
    tool: "ingest-1099-r",
    form: { payer, boxes: { box1: 5000, box2a: 5000, box7: "7", box7IraSepSimple: false } },
    other: { boxes: { box1: 5000, box2a: 5000, box4: 500, box7: "7", box7IraSepSimple: false } },
    ownId: { distributionId: "code-7.2" },
    isRead: isRetirementDistributionFactKey,
  },
  {
    tool: "ingest-1099-s",
    form: { filer: { name: "First Escrow Co" }, box1: "2025-07-18", box2: 480000, box3: "Lot 4" },
    other: { box2: 500000 },
    ownId: { filerSlug: "escrow.2" },
    isRead: isForm1099SFactKey,
  },
  {
    tool: "ingest-1099-sa",
    form: { payer, box1: 3000, box3: "1", box5: "HSA" },
    other: { box1: 1000 },
    ownId: { distributionId: "code-1.2" },
    isRead: isHsaDistributionFactKey,
  },
  {
    tool: "ingest-1099-ltc",
    form: {
      payer,
      insuredName: "Ana River",
      insuredSsn: "900-11-0001",
      box1: 9000,
      box3: "per_diem",
    },
    other: { box1: 4000 },
    ownId: { formId: "ana.2" },
    isRead: isLtcBenefitsFactKey,
  },
  {
    tool: "ingest-ssa-1099",
    form: { box5: 10000 },
    other: { box5: 8000 },
    isRead: isSocialSecurityFactKey,
  },
  {
    tool: "ingest-1098-e",
    form: { lenderName: "Loan Servicer", box1: 700 },
    other: { box1: 900 },
    isRead: isStudentLoanInterestFactKey,
  },
  {
    tool: "ingest-1098-t",
    form: {
      filer: { name: "Valley College", address, ein: "00-3334445" },
      student: { name: "Perrin River" },
      box1: 6000,
    },
    other: { box1: 2000 },
    ownId: { institutionSlug: "valley.college.2" },
    isRead: isForm1098TFactKey,
  },
  {
    tool: "ingest-1098-c",
    form: { form: gift, answers: { fairMarketValue: 4200, valuationMethod: "Catalog" } },
    other: { form: { ...gift, box2d: "Accord", box3: "1AAAA00A00A000003" } },
    isRead: isNoncashGiftFactKey,
  },
  {
    tool: "ingest-3921",
    form: {
      employer: { name: "Startup" },
      box1: "04/19/2021",
      box2: "09/08/2025",
      box3: 10,
      box4: 60,
      box5: 2000,
    },
    other: { box1: "05/01/2022", box3: 20 },
    ownId: { employerSlug: "startup-2" },
    isRead: isIsoExerciseFactKey,
  },
  {
    tool: "ingest-3922",
    form: {
      employer: { name: "Startup" },
      box1: "01/02/2024",
      box2: "06/28/2024",
      box3: 20,
      box4: 25,
      box5: 17,
      box6: 100,
    },
    other: { box6: 40 },
    ownId: { employerSlug: "startup.2" },
    isRead: (key) => isEsppPurchaseFact({ key, category: "other" }),
  },
  {
    tool: "ingest-care-provider-statement",
    form: { ...provider, amountPaid: 6000 },
    other: { amountPaid: 4000 },
    ownId: { providerSlug: "sunny.days.2" },
    isRead: isDependentCareProviderFactKey,
  },
  {
    tool: "ingest-clean-vehicle-report",
    form: vehicle,
    other: { vin: "1AAAA00A00A000009" },
    ownId: { vehicleSlug: "sona.2" },
    isRead: isCleanVehicleFactKey,
  },
  {
    tool: "ingest-energy-invoice",
    form: { vendorName: "Cool Air Co", items: [{ kind: "central_air_conditioner", cost: 5000 }] },
    other: { items: [{ kind: "central_air_conditioner", cost: 1200 }] },
    isRead: isEnergyInvoiceFactKey,
  },
  {
    tool: "ingest-household-w2",
    form: { employeeName: "Nina Rose", employerEin: "00-5556667", box3: 3000, box5: 3000 },
    other: { box3: 4000, box5: 4000 },
    isRead: isHouseholdEmployeeFactKey,
  },
  {
    tool: "ingest-savings-bond-record",
    form: { bonds: [bond, { ...bond, serialNumber: "L000000124EE", series: "I" }] },
    other: { bonds: [{ ...bond, serialNumber: "L000000999EE", proceeds: 5100 }] },
    isRead: isSavingsBondCashedFactKey,
  },
  {
    tool: "ingest-schedule-k1",
    form: { ...k1, boxes: [{ box: "4", amount: 4000 }] },
    other: { boxes: [{ box: "4", amount: 6000 }] },
    ownId: { entityId: "river.bakery.2", anotherForm: true },
    isRead: isK1FactKey,
  },
  {
    tool: "ingest-1095-a",
    form: {
      marketplaceId: "CA",
      policyNumber: "12345",
      recipient: { name: "Ana River" },
      coveredIndividuals: [],
      months,
      annualTotals: { enrollmentPremium: 6000 },
    },
    other: { annualTotals: { enrollmentPremium: 7200 } },
    isRead: isMarketplaceCoverageFactKey,
  },
  {
    tool: "ingest-1098",
    form: { lenderName: "River Mortgage", box1: 12000, box2: 400000, box3: "05/01/2019" },
    other: { lenderName: "Second Lender", box1: 3000, box2: 60000 },
  },
  {
    tool: "ingest-mortgage-credit-certificate",
    form: {
      certificate: { ...certificate, certifiedIndebtedness: 200000 },
      interestPaid: 9000,
      originalLoanAmount: 200000,
    },
    other: { certificate: { ...certificate, certifiedIndebtedness: 150000 } },
  },
];

/* The sales of a 1099-B are not one document per key: their ids come from each sale (ingestTrades.ts). */
const SALES_TOOL = "ingest-1099-b";

describe("a second form with the first one's key", () => {
  it("is tested for every tool that reads a document", () => {
    const tools = Object.keys(ingestTools).filter((id) => id.startsWith("ingest-"));
    expect([...cases.map((each) => each.tool), SALES_TOOL].sort()).toEqual(tools.sort());
  });

  it.each(cases)("$tool: is refused, and nothing is written", async ({ tool, form, other }) => {
    const filing = await newFiling();
    await call(filing, tool, form);
    const before = await rowsOf(filing);
    await expect(call(filing, tool, { ...form, ...other })).rejects.toThrow(
      /Nothing was recorded.*corrects: ".*(anotherForm: true|not supported yet)/s,
    );
    expect(await rowsOf(filing)).toEqual(before);
  });

  it.each(cases)(
    "$tool: the same form again changes nothing and says so",
    async ({ tool, form }) => {
      const filing = await newFiling();
      const first = await call(filing, tool, form);
      const before = await factsOf(filing);
      const again = await call(filing, tool, form);
      expect(first.note).toBeUndefined();
      const { factsWritten: _, ...ids } = first;
      expect(again).toMatchObject({ ...ids, note: expect.stringMatching(/^Already recorded/) });
      expect(await factsOf(filing)).toEqual(before);
    },
  );

  it.each(cases)("$tool: corrects replaces the recorded form", async ({ tool, form, other }) => {
    const filing = await newFiling();
    const corrects = keyIn(await call(filing, tool, form));
    const recorded = await factsOf(filing);
    const { note } = await call(filing, tool, { ...form, ...other, corrects });
    expect(note).toMatch(/^Replaced the form recorded under .*Different: /);
    const corrected = await factsOf(filing);
    expect(Object.keys(corrected).sort()).toEqual(Object.keys(recorded).sort());
    expect(corrected).not.toEqual(recorded);
  });

  it.each(cases)(
    "$tool: a corrected form alone is the form, and keeps its original out",
    async ({ tool, form, other }) => {
      const [alone, first] = [await newFiling(), await newFiling()];
      expect((await call(alone, tool, { ...form, corrected: true })).note).toBeUndefined();
      await call(first, tool, form);
      const recorded = await factsOf(alone);
      expect(recorded).toMatchObject(await factsOf(first));
      await expect(call(alone, tool, { ...form, ...other })).rejects.toThrow(/leave it out/);
      expect(await factsOf(alone)).toEqual(recorded);
    },
  );

  it.each(cases.filter((each) => each.isRead !== undefined))(
    "$tool: anotherForm keeps both, once, under a key the engine reads",
    async ({ tool, form, other, isRead }) => {
      const filing = await newFiling();
      await call(filing, tool, form);
      const recorded = await factsOf(filing);
      /* One with other amounts, then one with the first one's. */
      for (const another of [{ ...form, ...other }, form]) {
        const before = await factsOf(filing);
        const added = await call(filing, tool, { ...another, anotherForm: true });
        expect(added.note).toBeUndefined();
        const after = await factsOf(filing);
        expect(after).toMatchObject(before);
        expect(Object.keys(after).length).toBeGreaterThan(Object.keys(before).length);
        expect(Object.keys(after).filter((key) => !isRead!(key))).toEqual([]);
        /* The same call again. */
        const again = await call(filing, tool, { ...another, anotherForm: true });
        expect(again).toMatchObject({ note: expect.stringMatching(/^Already recorded/) });
        expect(keyIn(again)).toBe(keyIn(added));
        expect(await factsOf(filing)).toEqual(after);
      }
      expect(await factsOf(filing)).toMatchObject(recorded);
    },
  );

  it.each(cases.filter((each) => each.ownId !== undefined))(
    "$tool: an id of its own keeps both, under a key the engine reads",
    async ({ tool, form, other, ownId, isRead }) => {
      const filing = await newFiling();
      await call(filing, tool, form);
      const recorded = await factsOf(filing);
      await call(filing, tool, { ...form, ...other, ...ownId });
      const both = await factsOf(filing);
      expect(both).toMatchObject(recorded);
      const added = Object.keys(both).filter((key) => !(key in recorded));
      expect(added).toHaveLength(1);
      expect(added.filter((key) => !isRead!(key))).toEqual([]);
      /* The id of a recorded form is no leave to replace it. */
      const again = { ...form, ...ownId, anotherForm: undefined };
      await expect(call(filing, tool, again)).rejects.toThrow(/corrects: "/);
      expect(await factsOf(filing)).toEqual(both);
    },
  );

  it.each(cases.filter((each) => !each.isRead))(
    "$tool: anotherForm is refused, for the return holds one",
    async ({ tool, form, other }) => {
      const filing = await newFiling();
      await call(filing, tool, form);
      const another = { ...form, ...other, anotherForm: true };
      await expect(call(filing, tool, another)).rejects.toThrow(/not supported yet/);
    },
  );

  it("corrects names a recorded form", async () => {
    const filing = await newFiling();
    const form = { payer, box1: 1000, corrects: "account.no-such.interest" };
    await expect(call(filing, "ingest-1099-int", form)).rejects.toThrow(/On file: none/);
    await call(filing, "ingest-1099-int", { payer, box1: 1000 });
    await expect(call(filing, "ingest-1099-int", form)).rejects.toThrow(
      /On file: account\.first-river-bank\.interest\./,
    );
  });
});

describe("the id in a document's key", () => {
  const bank = { payer, box1: 1000 };

  it("stays as Cade passed it, or loses the dots no key can hold", async () => {
    const filing = await newFiling();
    const slugs = ["Joint_Savings", "river.bank.2", ""].map(async (accountSlug) => {
      const form = { ...bank, accountSlug, anotherForm: true };
      const result = await callNow(filing, "ingest-1099-int", form);
      return result.accountSlug;
    });
    expect(await Promise.all(slugs)).toEqual(["Joint_Savings", "river-bank-2", "first-river-bank"]);
    expect((await keysOf(filing)).filter((key) => !isInterestFactKey(key))).toEqual([]);
  });

  it("keeps the dots a saved fact has: the engine can count it, and a copy would count twice", async () => {
    const filing = await jointFiling();
    const saved = { payerName: payer.name, payerTin: payer.tin, box1a: 1000 };
    await record(filing, "investment_income", { "account.river.2.dividends": saved });
    const form = { payer, accountSlug: "river.2", box1a: 1000 };
    const { note, ...ids } = await call(filing, "ingest-1099-div", form);
    expect(ids).toEqual({ accountSlug: "river.2", factKey: "account.river.2.dividends" });
    expect(note).toMatch(/^Already recorded/);
    await call(filing, "ingest-1099-div", { ...form, box1a: 1100, corrects: ids.factKey });
    expect(line(await evaluate(filing), "3b")).toBe(1100);
  });

  it("keeps the dots of a saved W-2: a copy would count its withholding twice", async () => {
    const filing = await newFiling();
    const { employer: company, ...boxes } = alexW2;
    const saved = { ...boxes, employerName: company.name, employerEin: company.ein };
    await record(filing, "wages", { "employer.lone.star": saved });
    await call(filing, W2, { ...alexW2, employerSlug: "lone.star" });
    expect((await keysOf(filing)).filter((key) => key.startsWith("employer"))).toEqual([
      "employer.lone.star",
    ]);
  });

  it("is spelled the same for a K-1 and its owner's answers", async () => {
    const filing = await newFiling();
    const entityId = "river.bakery";
    const ingested = await call(filing, "ingest-schedule-k1", { ...k1, entityId, boxes: [] });
    const answers = await call(filing, "record-k1-holding", { entityId, owner: "spouse" });
    expect(answers.factKey).toBe(ingested.holdingKey);
  });
});

describe("a recorded fact the engine does not read", () => {
  it("does not keep the form with the same values out", async () => {
    const filing = await newFiling();
    const value = { payerName: payer.name, payerTin: payer.tin, box1: 1000 };
    await record(filing, "other", { "account.first-river-bank.interest": value });
    const { note } = await call(filing, "ingest-1099-int", { payer, box1: 1000 });
    expect(note).toBeUndefined();
    expect((await rowsOf(filing))[0].category).toBe("investment_income");
  });
});

const bothSpouses: Array<[string, unknown]> = [
  ["decisions.scope.filing_status", "married_filing_jointly"],
  ["decisions.scope.must_file_federal", true],
  ["decisions.scope.must_file_ca_540", false],
  ["decisions.itemize_vs_standard", "standard"],
];

const evaluate = (filing: Filing) =>
  loadAndEvaluateScenario(filing.scope, { id: filing.scope.filingId, taxYear: YEAR });

function line(scenario: EvaluatedScenario, id: string): unknown {
  const field = scenario.forms
    .get("form-1040")
    ?.fields.find((each) => each.fieldId === `form-1040.line.${id}`);
  return field?.result.ok ? field.result.value : undefined;
}

/* A made-up couple in Texas with the standard deduction and nothing recorded but who they are. */
async function jointFiling(): Promise<Filing> {
  const filing = await newFiling();
  await record(filing, "identity", {
    "identity.dob": "03/02/1980",
    "identity.spouse.dob": "03/02/1981",
  });
  for (const [decisionKey, decision] of bothSpouses) {
    await decisions.recordDecision(filing.scope, {
      id: crypto.randomUUID(),
      ...filing.scope,
      taxYear: YEAR,
      decisionKey,
      decision,
      rationale: "test",
      supportingFactKeys: [],
      confidence: "high",
    });
  }
  return filing;
}

const W2 = "ingest-w2-structured";
const employer = { name: "Lone Star Grocers LLC", ein: "00-1112223" };
const alexW2 = {
  ...w2Boxes,
  owner: "taxpayer",
  employer,
  employee: { firstName: "Alex", lastName: "River", ssn: "900-11-0001" },
  box1: 80000,
  box2: 9000,
};
const kimW2 = {
  ...alexW2,
  owner: "spouse",
  employee: { firstName: "Kim", lastName: "River", ssn: "900-11-0002" },
  box1: 70000,
  box2: 5000,
};
const ALEX_KEY = "employer.lone-star-grocers-llc";
const KIM_KEY = "employer.lone-star-grocers-llc-2";

describe("two spouses' Forms W-2 from one employer", () => {
  /* $150,000 less the $31,500 standard deduction is $118,500; the 2025 tax is $15,898, $14,000 is withheld. */
  it("both count: they owe $1,898", async () => {
    const filing = await jointFiling();
    const alex = await call(filing, W2, alexW2);
    const kim = await call(filing, W2, kimW2);
    expect([alex.factKey, kim.factKey]).toEqual([ALEX_KEY, KIM_KEY]);
    const scenario = await evaluate(filing);
    expect(["1a", "25a", "34", "37"].map((id) => line(scenario, id))).toEqual([
      150000,
      14000,
      undefined,
      1898,
    ]);
  });

  it("a spouse's W-2 saved under the plain key before stays there", async () => {
    const filing = await jointFiling();
    const { employer: company, year: _, ...boxes } = { year: YEAR, ...kimW2 };
    const saved = { ...boxes, employerName: company.name, employerEin: company.ein };
    await record(filing, "wages", { [ALEX_KEY]: saved });
    expect((await call(filing, W2, kimW2)).note).toMatch(/^Already recorded/);
    await expect(call(filing, W2, { ...kimW2, box1: 71000 })).rejects.toThrow(/box1/);
    await call(filing, W2, { ...kimW2, box1: 71000, corrects: ALEX_KEY });
    expect((await keysOf(filing)).filter(isW2FactKey)).toEqual([ALEX_KEY]);
    /* The taxpayer's own W-2 has another SSN: it takes an id of its own. */
    await call(filing, W2, alexW2);
    expect(line(await evaluate(filing), "1a")).toBe(151000);
  });

  const noOwner = { owner: undefined };
  const noEmployee = { employee: undefined };

  it.each<[string, Input, Input]>([
    ["with no owner, then as the spouse's", { ...kimW2, ...noOwner }, kimW2],
    [
      "with no owner and no SSN, then as the spouse's",
      { ...kimW2, ...noOwner, ...noEmployee },
      kimW2,
    ],
    ["as the spouse's, then with no owner", kimW2, { ...kimW2, ...noOwner }],
  ])("one W-2 read %s counts once, as the spouse's", async (_, first, second) => {
    const filing = await jointFiling();
    await call(filing, W2, first);
    expect((await call(filing, W2, second)).note).toMatch(/^Already recorded/);
    const facts = await factsOf(filing);
    expect(facts[ALEX_KEY]).toMatchObject({ owner: "spouse", employee: kimW2.employee });
    expect(facts["identity.spouse.ssn"]).toBe("900-11-0002");
    expect(line(await evaluate(filing), "1a")).toBe(70000);
  });

  it("one W-2 read as the taxpayer's by mistake, then as the spouse's: is asked about", async () => {
    const filing = await jointFiling();
    await call(filing, W2, { ...kimW2, owner: "taxpayer" });
    await expect(call(filing, W2, kimW2)).rejects.toThrow(/Different: owner\..*corrects: "/s);
    await call(filing, W2, { ...kimW2, corrects: ALEX_KEY });
    expect(line(await evaluate(filing), "1a")).toBe(70000);
  });

  it("the first with no owner, then the spouse's with another SSN: both count", async () => {
    const filing = await jointFiling();
    await call(filing, W2, { ...alexW2, ...noOwner });
    const kim = await call(filing, W2, kimW2);
    expect(kim.factKey).toBe(KIM_KEY);
    expect(line(await evaluate(filing), "1a")).toBe(150000);
  });

  it("the first with no owner and no SSN: the spouse's is refused, then counts under its own id", async () => {
    const filing = await jointFiling();
    await call(filing, W2, { ...alexW2, ...noOwner, ...noEmployee });
    const kim = { ...kimW2, ...noEmployee };
    await expect(call(filing, W2, kim)).rejects.toThrow(/anotherForm: true/);
    await call(filing, W2, { ...kim, anotherForm: true });
    expect(line(await evaluate(filing), "1a")).toBe(150000);
  });

  it("a W-2c is asked about, and only the W-2 with its SSN can be the one it corrects", async () => {
    const filing = await jointFiling();
    await call(filing, W2, { ...alexW2, employerSlug: "job-1" });
    const { factKey: corrects } = await call(filing, W2, kimW2);
    const w2c = { ...kimW2, ...noOwner, box1: 71000, corrected: true };
    await expect(call(filing, W2, w2c)).rejects.toThrow(
      new RegExp(`On file:\\n- ${ALEX_KEY} [^\\n]*Different: box1\\.\\n[^-]`),
    );
    await call(filing, W2, { ...w2c, corrects });
    expect(line(await evaluate(filing), "1a")).toBe(151000);
  });

  it("a refused or repeated W-2 leaves the identity facts as the user last stated them", async () => {
    const filing = await jointFiling();
    await call(filing, W2, alexW2);
    await sleep(2);
    await record(filing, "identity", { "identity.name.first": "Alexandra" });
    await call(filing, W2, alexW2);
    await expect(call(filing, W2, { ...alexW2, box1: 1 })).rejects.toThrow(/Nothing was recorded/);
    expect((await factsOf(filing))["identity.name.first"]).toBe("Alexandra");
  });
});

describe("one form read under two ids", () => {
  const pension = (accountNumber?: string) => ({
    payer,
    accountNumber,
    boxes: { box1: 60000, box2a: 60000, box7: "7", box7IraSepSimple: false },
  });

  it("counts once, and says so with the id of the first", async () => {
    const filing = await jointFiling();
    const { note: _, ...first } = await call(filing, "ingest-1099-r", pension("1234-5678"));
    const bank = { ...payer, name: "First River Bank NA", tin: "002223334" };
    for (const again of [
      pension("12345678"),
      pension("XXXX-5678"),
      pension(),
      { ...pension(), payer: bank, planName: "IRA" },
      { ...pension(), boxes: { ...pension().boxes, box4: 0 } },
    ])
      expect(await call(filing, "ingest-1099-r", again)).toEqual({
        ...first,
        note: expect.stringMatching(/^Already recorded under .*anotherForm: true/s),
      });
    expect(line(await evaluate(filing), "5b")).toBe(60000);
  });

  it("counts twice when the account numbers differ", async () => {
    const filing = await jointFiling();
    await call(filing, "ingest-1099-r", pension("1111"));
    await call(filing, "ingest-1099-r", pension("2222"));
    await call(filing, "ingest-1099-r", pension("2222"));
    expect(line(await evaluate(filing), "5b")).toBe(120000);
  });

  it("counts twice when the call says that it is another form", async () => {
    const filing = await jointFiling();
    await call(filing, "ingest-1099-r", pension("1234"));
    await call(filing, "ingest-1099-r", { ...pension("5678"), anotherForm: true });
    expect(line(await evaluate(filing), "5b")).toBe(120000);
  });
});

it.each([undefined, true])("a Form 1098 after a stated 0 is the first form", async (corrected) => {
  const filing = await newFiling();
  await record(filing, "mortgage", { "mortgage.interest_form_1098": 0 });
  await sleep(2);
  expect(
    (await call(filing, "ingest-1098", { lenderName: "River Mortgage", box1: 12000, corrected }))
      .note,
  ).toBeUndefined();
  expect((await factsOf(filing))["mortgage.interest_form_1098"]).toBe(12000);
});

describe("a form read again when its key holds other values", () => {
  const box1 = (amount: number) => ({ payer, box1: amount });

  it("the second account's form, with no id this time: is asked about, and not added", async () => {
    const filing = await newFiling();
    await call(filing, "ingest-1099-int", box1(412));
    await call(filing, "ingest-1099-int", { ...box1(1188), accountSlug: "first-river-2" });
    const before = await rowsOf(filing);
    await expect(call(filing, "ingest-1099-int", box1(1188))).rejects.toThrow(
      /account\.first-river-2\.interest .*Different: nothing/,
    );
    expect(await rowsOf(filing)).toEqual(before);
  });

  it("the W-2 that a W-2c replaced: is left out, unless the correction was wrong", async () => {
    const filing = await jointFiling();
    const { factKey: corrects } = await call(filing, W2, alexW2);
    await call(filing, W2, { ...alexW2, box1: 81000, corrects });
    await expect(call(filing, W2, { ...alexW2, employerSlug: "job-1" })).rejects.toThrow(
      /the original of a corrected one, leave it out/,
    );
    expect(line(await evaluate(filing), "1a")).toBe(81000);
    await call(filing, W2, { ...alexW2, corrects });
    expect(line(await evaluate(filing), "1a")).toBe(80000);
  });
});

/* A shelf adds its papers in any order. */
describe("a form and its CORRECTED one, both read", () => {
  const boxes = { box1: 60000, box2a: 60000, box7: "7", box7IraSepSimple: false };
  const pairs: Array<[string, Input, Input]> = [
    ["ingest-1099-r", { payer, boxes }, { payer, boxes: { ...boxes, box1: 61000, box2a: 61000 } }],
    ["ingest-1099-nec", { payer, box1: 20000 }, { payer, box1: 21000 }],
    ["ingest-1099-g", { payer, box1: 9000 }, { payer, box1: 9500 }],
    ["ingest-1099-k", { payer, box1a: 9000 }, { payer, box1a: 9500 }],
    ["ingest-w2g", { payer, box1: 2000, box2: "3/14/25" }, { payer, box1: 2100, box2: "3/14/25" }],
    ["ingest-1099-int", { payer, box1: 500 }, { payer, box1: 450, accountSlug: "river-2" }],
  ];

  it.each(pairs)("%s: count once in both orders", async (tool, original, changed) => {
    const corrected = { ...changed, corrected: true };
    const filing = await newFiling();
    const { factKey } = await call(filing, tool, corrected);
    await expect(call(filing, tool, original)).rejects.toThrow(/marked CORRECTED/);
    expect(await keysOf(filing)).toEqual([factKey]);
    const other = await newFiling();
    const { factKey: corrects } = await call(other, tool, original);
    await expect(call(other, tool, corrected)).rejects.toThrow(`corrects: "${corrects}"`);
    await call(other, tool, { ...corrected, corrects });
    expect(await keysOf(other)).toEqual([corrects]);
  });

  it("does not stop another kind or another company", async () => {
    const filing = await newFiling();
    const lake = { name: "Lake Bank", tin: "00-9998887" };
    const corrected = { payer, corrected: true, accountSlug: "ex" };
    await call(filing, "ingest-1099-int", { payer: lake, box1: 700 });
    await call(filing, "ingest-1099-int", { ...corrected, box1: 90 });
    await call(filing, "ingest-1099-div", { ...corrected, box1a: 900 });
    await call(filing, "ingest-1099-misc", { ...corrected, box3: 40 });
    expect(await keysOf(filing)).toHaveLength(4);
  });
});

describe("two real forms from one company", () => {
  const boxes = { box1: 5000, box2a: 5000, box7: "7", box7IraSepSimple: false };
  const w2g = { payer, box1: 1250, box2: "03/14/2025" };
  it.each<[string, string, Input, Input]>([
    ["wins on two days", "ingest-w2g", w2g, { ...w2g, box2: "03/15/2025" }],
    ["wins of two amounts", "ingest-w2g", w2g, { ...w2g, box1: 1300 }],
    [
      "SSA-1099s, one read with no owner",
      "ingest-ssa-1099",
      { box5: 24000 },
      { owner: "spouse", box5: 18000 },
    ],
    [
      "1099-Rs with two codes",
      "ingest-1099-r",
      { payer, boxes },
      { payer, boxes: { ...boxes, box7: "1" } },
    ],
    [
      "accounts with a slug each",
      "ingest-1099-int",
      { payer, box1: 40, accountSlug: "a" },
      { payer, box1: 50, accountSlug: "b" },
    ],
    [
      "accounts with a number each",
      "ingest-1099-int",
      { payer, box1: 40, accountNumber: "111" },
      { payer, box1: 40, accountNumber: "222" },
    ],
    [
      "the spouses' equal SSA-1099s",
      "ingest-ssa-1099",
      { owner: "taxpayer", box5: 24000 },
      { owner: "spouse", box5: 24000 },
    ],
  ])("%s: count with no question, and once each when read again", async (_, tool, one, two) => {
    const filing = await newFiling();
    for (const form of [one, two]) expect((await call(filing, tool, form)).note).toBeUndefined();
    const before = await factsOf(filing);
    expect(Object.keys(before)).toHaveLength(2);
    for (const form of [one, two]) await call(filing, tool, form);
    expect(await factsOf(filing)).toEqual(before);
  });
});

describe("a correction with the same numbers as another form on file", () => {
  it("one owner's amended K-1 that equals the other's first one: the message still names corrects", async () => {
    const filing = await newFiling();
    const boxes = (amount: number) => ({ ...k1, boxes: [{ box: "4", amount }] });
    const river2 = { entityId: "river-bakery-2" };
    await call(filing, "ingest-schedule-k1", boxes(30000));
    const second = await call(filing, "ingest-schedule-k1", {
      ...boxes(31000),
      ...river2,
      anotherForm: true,
    });
    const amended = { ...boxes(30000), ...river2 };
    await expect(call(filing, "ingest-schedule-k1", amended)).rejects.toThrow(/corrects: "/);
    await call(filing, "ingest-schedule-k1", { ...amended, corrects: second.factKey });
    expect((await keysOf(filing)).filter(isK1FactKey)).toHaveLength(2);
  });

  it("the spouse's corrected SSA-1099 that equals the taxpayer's: replaces the spouse's", async () => {
    const filing = await jointFiling();
    const ssa = (owner: string, box5: number) => ({ owner, box5 });
    await call(filing, "ingest-ssa-1099", ssa("taxpayer", 20000));
    const { factKey: corrects } = await call(filing, "ingest-ssa-1099", ssa("spouse", 21000));
    const corrected = ssa("spouse", 20000);
    await expect(call(filing, "ingest-ssa-1099", corrected)).rejects.toThrow(/corrects: "/);
    await call(filing, "ingest-ssa-1099", { ...corrected, corrects });
    expect(line(await evaluate(filing), "6a")).toBe(40000);
  });
});

describe("one form read for the other spouse the second time", () => {
  it.each<[string, Input]>([
    ["ingest-ssa-1099", { box5: 20000 }],
    ["ingest-1098-e", { lenderName: "Loan Servicer", box1: 900 }],
    ["ingest-1099-sa", { payer, box1: 1200, box3: "1", box5: "HSA" }],
    [W2, { ...kimW2, employee: undefined }],
  ])("%s: stays one form", async (tool, form) => {
    for (const [first, second] of [
      [undefined, "spouse"],
      ["spouse", undefined],
    ]) {
      const filing = await jointFiling();
      await call(filing, tool, { ...form, owner: first });
      const before = await keysOf(filing);
      await call(filing, tool, { ...form, owner: second }).catch((error: Error) =>
        expect(error.message).toMatch(/Different: owner/),
      );
      expect(await keysOf(filing)).toEqual(before);
    }
  });
});

it("a W-2 that masks its SSN records no SSN for the return", async () => {
  const filing = await newFiling();
  await call(filing, W2, { ...alexW2, employee: { ...alexW2.employee, ssn: "XXX-XX-0001" } });
  expect(await keysOf(filing)).toContain("identity.name.first");
  expect(await keysOf(filing)).not.toContain("identity.ssn");
});

describe("one Form 1099-R read before Cade knew whose it was", () => {
  it("counts once when it is read again as the spouse's with a box added", async () => {
    const filing = await jointFiling();
    const boxes = { box1: 5000, box2a: 5000, box7: "7", box7IraSepSimple: false };
    const { factKey: corrects } = await call(filing, "ingest-1099-r", { payer, boxes });
    const again = { payer, owner: "spouse", boxes: { ...boxes, box4: 500 } };
    await expect(call(filing, "ingest-1099-r", again)).rejects.toThrow(/Different: box4/);
    await call(filing, "ingest-1099-r", { ...again, corrects });
    expect(line(await evaluate(filing), "5b")).toBe(5000);
  });
});

describe("two forms sent in one step", () => {
  it("a write that another call got ahead of is planned again", async () => {
    const filing = await newFiling();
    const seen: number[] = [];
    const { facts } = await taxFacts.recordPlannedFacts(filing.scope, async () => {
      seen.push((await rowsOf(filing)).length);
      if (seen.length === 1) await record(filing, "other", { "test.other_call": 1 });
      const fact = { id: crypto.randomUUID(), ...filing.scope, taxYear: YEAR, category: "other" };
      return {
        facts: [1, 2].map((value) => ({
          ...fact,
          id: `${fact.id}-${value}`,
          key: `test.${value}`,
          value,
        })),
      };
    });
    expect(seen).toEqual([0, 1]);
    expect(facts).toHaveLength(2);
    expect(await rowsOf(filing)).toHaveLength(3);
  });

  const two = { payer, box1: 1000 };

  it("one is recorded and the other refused, never one lost", async () => {
    const filing = await newFiling();
    const results = await Promise.allSettled(
      [1000, 4000, 7000].map((box1) => callNow(filing, "ingest-1099-int", { ...two, box1 })),
    );
    expect(results.map((each) => each.status).sort()).toEqual([
      "fulfilled",
      "rejected",
      "rejected",
    ]);
    expect(await rowsOf(filing)).toHaveLength(1);
  });

  it("a child's forms from several banks all reach the child's total", async () => {
    const filing = await newFiling();
    await record(filing, "dependents", { "dependent.lucia": {} });
    await Promise.all(
      ["North Bank", "South Bank", "East Bank"].map((name, index) =>
        callNow(filing, "ingest-1099-int", {
          ...two,
          payer: { name, tin: `00-000000${index}` },
          dependentSlug: "lucia",
        }),
      ),
    );
    expect((await factsOf(filing))["dependent.lucia.investment_income"]).toEqual({
      taxableInterest: 3000,
    });
  });
});

describe("a child's second form from one bank", () => {
  const child = { payer, dependentSlug: "lucia", box1: 1000 };
  const total = async (filing: Filing) =>
    (await factsOf(filing))["dependent.lucia.investment_income"];

  it("is refused, then added under its own accountSlug", async () => {
    const filing = await newFiling();
    await record(filing, "dependents", { "dependent.lucia": {} });
    await call(filing, "ingest-1099-int", child);
    const second = { ...child, box1: 400 };
    await expect(call(filing, "ingest-1099-int", second)).rejects.toThrow(/anotherForm/);
    expect(await total(filing)).toEqual({ taxableInterest: 1000 });
    await call(filing, "ingest-1099-int", { ...second, accountSlug: "river-2" });
    expect(await total(filing)).toEqual({ taxableInterest: 1400 });
    const corrects = "dependent.lucia.form_1099_int.first-river-bank";
    await call(filing, "ingest-1099-int", { ...child, box1: 1100, corrects });
    expect(await total(filing)).toEqual({ taxableInterest: 1500 });
  });
});
