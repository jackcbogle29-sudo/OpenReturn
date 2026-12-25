/*
 * Two forms from one company, through the ingest tools, a real app.db (a temp
 * file) and the engine. Two that are two for sure both count, and one read
 * twice counts once. Anything else is refused before any write, and the message
 * says how to call again: with corrects, or with anotherForm.
 */

import { RequestContext } from "@mastra/core/request-context";
import type { EvaluatedScenario } from "@openreturn/engine";
import {
  getSavingsBondCashedFacts,
  isCleanVehicleFactKey,
  isDependentCareProviderFactKey,
  isDividendFactKey,
  isEnergyInvoiceFactKey,
  isForeignIncomeStatementKey,
  isForm1098TFactKey,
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
import { describe, expect, it } from "vitest";
import type { CadeRequestContext } from "../../src/mastra/server/requestContext";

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
const { recordTaxFacts } = await import("../../src/mastra/tools/core/taxFacts");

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

/* The number that a message or a note gives for another form. */
const numberIn = (text = "") => Number(/anotherForm: (\d+)/.exec(text)?.[1]);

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
const fullW2 = {
  ...w2Boxes,
  box3: 80000,
  box4: 4960,
  box5: 80000,
  box6: 1160,
  box16: 80000,
  box17: 4000,
};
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
    form: { ...fullW2, employer: { name: "Acme", ein: "00-1112223" }, box1: 80000, box2: 9000 },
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
    ownId: { formId: "77.2", accountNumber: "88" },
    isRead: isPaymentTransactionsFactKey,
  },
  {
    tool: "ingest-1099-nec",
    form: { payer, accountNumber: "77", box1: 5000 },
    other: { box1: 3000 },
    ownId: { formId: "77.2", accountNumber: "88" },
    isRead: isNonemployeeCompensationFactKey,
  },
  {
    tool: "ingest-w2g",
    form: { payer, box1: 1250, box2: "03/14/2025", box3: "Slots" },
    other: { box3: "Keno" },
    ownId: { winId: "march.2", box1: 1300 },
    isRead: isGamblingWinningsFactKey,
  },
  {
    tool: "ingest-1099-r",
    form: {
      payer,
      accountNumber: "77",
      boxes: { box1: 5000, box2a: 5000, box7: "7", box7IraSepSimple: false },
    },
    other: { boxes: { box1: 6000, box2a: 5000, box7: "7", box7IraSepSimple: false } },
    ownId: { distributionId: "code-7.2", accountNumber: "88" },
    isRead: isRetirementDistributionFactKey,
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
    ownId: { formId: "ana.2", insuredSsn: "911-22-3333" },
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
    other: { box3: 20 },
    ownId: { employerSlug: "startup-2" },
    isRead: isIsoExerciseFactKey,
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
    other: { vin: "1AAAA00A00A000009", modelYear: 2024 },
    ownId: { vehicleSlug: "sona.2", vin: "5BBBB11B11B222222" },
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
    other: { bonds: [{ ...bond, proceeds: 5100 }] },
    isRead: isSavingsBondCashedFactKey,
  },
  {
    tool: "ingest-schedule-k1",
    form: { ...k1, boxes: [{ box: "4", amount: 4000 }] },
    other: { boxes: [{ box: "4", amount: 6000 }] },
    ownId: { entityId: "river.bakery.2" },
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
    other: { box1: 3000, box2: 60000 },
    isRead: (key) =>
      key.startsWith("mortgage.form_1098.") ||
      [
        "mortgage.primary_1098",
        "mortgage.interest_form_1098",
        "mortgage.outstanding_principal_form_1098",
        "mortgage.origination_date_form_1098",
      ].includes(key),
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
      /Nothing was recorded.*corrects: ".*(anotherForm: 2|not supported yet)/s,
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
      /* One with other amounts, then two with the first one's. */
      for (const another of [{ ...form, ...other }, form, form]) {
        const before = await factsOf(filing);
        const anotherForm = await call(filing, tool, another).then(
          ({ note }) => numberIn(note),
          (error: Error) => numberIn(error.message),
        );
        const added = await call(filing, tool, { ...another, anotherForm });
        expect(added.note).toBeUndefined();
        const after = await factsOf(filing);
        expect(after).toMatchObject(before);
        expect(Object.keys(after).length).toBeGreaterThan(Object.keys(before).length);
        expect(Object.keys(after).filter((key) => !isRead!(key))).toEqual([]);
        /* The same call again. */
        const again = await call(filing, tool, { ...another, anotherForm });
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
      await expect(call(filing, tool, { ...form, ...ownId })).rejects.toThrow(/corrects: "/);
      expect(await factsOf(filing)).toEqual(both);
    },
  );

  it.each(cases.filter((each) => !each.isRead))(
    "$tool: anotherForm is refused, for the return holds one",
    async ({ tool, form, other }) => {
      const filing = await newFiling();
      await call(filing, tool, form);
      const another = { ...form, ...other, anotherForm: 2 };
      await expect(call(filing, tool, another)).rejects.toThrow(/not supported yet/);
    },
  );

  it("the sales of a 1099-B: corrects is refused, for each sale names the one it corrects", async () => {
    const filing = await newFiling();
    const sale = {
      description: "ACME",
      quantity: 10,
      dateSold: "03/04/25",
      proceeds: 5000,
      costBasis: 4000,
      term: "short_term",
      basisReported: true,
    };
    const statement = { payer, form: "1099-B", trades: [sale] };
    for (const input of [
      { ...statement, corrects: "account.first-river-bank.trades.acme" },
      { ...statement, trades: [{ ...sale, corrects: "acme" }] },
    ]) {
      await expect(call(filing, SALES_TOOL, input)).rejects.toThrow(
        /^Nothing was recorded\. This tool takes no corrects.*correctsTradeId/,
      );
    }
    expect(await rowsOf(filing)).toEqual([]);
  });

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
    const slugs = ["Joint_Savings", "river.bank.2", ""].map(async (accountSlug, index) => {
      const form = { ...bank, box1: 1000 + index, accountSlug };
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
    await expect(call(filing, W2, kim)).rejects.toThrow(/anotherForm: 2/);
    await call(filing, W2, { ...kim, anotherForm: 2 });
    expect(line(await evaluate(filing), "1a")).toBe(150000);
  });

  it("a W-2c is asked about, and the W-2 with its SSN comes first", async () => {
    const filing = await jointFiling();
    await call(filing, W2, { ...alexW2, employerSlug: "job-1" });
    const { factKey: corrects } = await call(filing, W2, kimW2);
    const w2c = { ...kimW2, ...noOwner, box1: 71000, corrected: true };
    await expect(call(filing, W2, w2c)).rejects.toThrow(
      new RegExp(`On file:\\n- ${ALEX_KEY} [^\\n]*Different: box1\\.\\n- employer\\.job-1 `),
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
        note: expect.stringMatching(/^Already recorded under .*anotherForm: 2/s),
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
    await call(filing, "ingest-1099-r", { ...pension("1235"), anotherForm: 2 });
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

it("one form of each kind: no question", async () => {
  const filing = await newFiling();
  for (const { tool, form } of cases) expect((await call(filing, tool, form)).note).toBeUndefined();
});

describe("two real forms from one company", () => {
  const boxes = { box1: 5000, box2a: 5000, box7: "7", box7IraSepSimple: false };
  const college = (name: string) => ({
    filer: { name: "Valley College", address, ein: "00-3334445" },
    student: { name },
    box1: 6000,
  });
  const w2g = { payer, box1: 1250, box2: "03/14/2025" };
  it.each<[string, string, Input, Input]>([
    ["wins on two days", "ingest-w2g", w2g, { ...w2g, box2: "04/22/2025" }],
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
      { payer, boxes: { ...boxes, box1: 3000, box7: "1" } },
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
    ["students of one college", "ingest-1098-t", college("Perrin River"), college("Ola River")],
    [
      "funds with equal foreign income",
      "ingest-foreign-income-statement",
      { payerName: "North Fund", grossIncome: 800 },
      { payerName: "South Fund", grossIncome: 800 },
    ],
    [
      "payers with no number",
      "ingest-1099-int",
      { payer: { name: "River", tin: "N/A" }, box1: 500 },
      { payer: { name: "Lake", tin: "00-9998887" }, box1: 500 },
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

/* Code is not sure of these: a paper read twice, or two papers. */
describe("two forms with one first amount, and something else different", () => {
  const misread = { ...payer, tin: "00-2223384" };
  const boxes = { box1: 60000, box2a: 60000, box7: "7", box7IraSepSimple: false };
  const w2 = { ...alexW2, employer: { ...employer, name: "Lone Star" } };
  const w2g = { payer, box1: 1250, box2: "03/14/2025" };
  it.each<[string, string, Input, Input]>([
    ["a W-2 with a box missed", W2, alexW2, { ...w2, box13: { retirementPlan: true } }],
    ["a W-2 with a box misread", W2, alexW2, { ...w2, box17: 60 }],
    [
      "a digit of the account number",
      "ingest-1099-r",
      { payer, accountNumber: "123-456", boxes },
      { payer, accountNumber: "123-458", boxes },
    ],
    [
      "no account number, and a box missed",
      "ingest-1099-r",
      { payer, accountNumber: "123-456", boxes: { ...boxes, box14: 1200 } },
      { payer, boxes },
    ],
    [
      "account numbers with other letters",
      "ingest-1099-int",
      { payer, accountNumber: "SAV-A", box1: 500 },
      { payer, accountNumber: "SAV-B", box1: 500 },
    ],
    [
      "one person's W-2 under another id, and its wages misread",
      W2,
      alexW2,
      { ...alexW2, employerSlug: "lone-star", box1: 86000 },
    ],
    [
      "a number that one copy masks in the middle",
      "ingest-1099-r",
      { payer, accountNumber: "Z12-345456", boxes },
      { payer, accountNumber: "Z12XXX456", boxes: { ...boxes, box1: 61000 } },
    ],
    [
      "a number that one copy gives by its end",
      "ingest-1099-r",
      { payer, accountNumber: "5555 1234", boxes },
      { payer, accountNumber: "ending in 1234", boxes: { ...boxes, box1: 61000 } },
    ],
    ["a digit of the day", "ingest-w2g", w2g, { ...w2g, box2: "03/15/2025" }],
    [
      "a digit of a payer's number",
      "ingest-1099-nec",
      { payer, box1: 20000 },
      { payer: misread, box1: 20000 },
    ],
    ["a digit of a casino's number", "ingest-w2g", w2g, { ...w2g, payer: misread }],
    [
      "a digit of an agency's number",
      "ingest-1099-g",
      { payer, box1: 9000 },
      { payer: misread, box1: 9000 },
    ],
    [
      "two payers with no number",
      "ingest-1099-nec",
      { payer: { name: "River", tin: "" }, box1: 500 },
      { payer: { name: "Lake", tin: "" }, box1: 500 },
    ],
  ])("%s: is asked about", async (_, tool, one, two) => {
    const filing = await newFiling();
    await call(filing, tool, one);
    const before = await rowsOf(filing);
    await expect(call(filing, tool, two)).rejects.toThrow(/corrects: ".*anotherForm: 2/s);
    expect(await rowsOf(filing)).toEqual(before);
  });

  it("the day of a win in two formats is one day", async () => {
    const filing = await newFiling();
    await call(filing, "ingest-w2g", w2g);
    const { note } = await call(filing, "ingest-w2g", { ...w2g, box2: "3/14/25" });
    expect(note).toMatch(/^Already recorded/);
    expect(await keysOf(filing)).toHaveLength(1);
  });
});

/* What tells two forms apart can be what the correction corrects. */
describe("a CORRECTED form with another number", () => {
  const account = (accountNumber: string) => ({ payer, accountNumber, box1: 500 });
  it.each<[string, string, Input, Input]>([
    [
      "the SSN of a W-2",
      W2,
      alexW2,
      { ...alexW2, employee: { ...alexW2.employee, ssn: "900-22-3333" } },
    ],
    [
      "the SSN and the wages of one person's W-2",
      W2,
      alexW2,
      { ...alexW2, employee: { ...alexW2.employee, ssn: "900-22-3333" }, box1: 50000 },
    ],
    ["the account of a 1099-INT", "ingest-1099-int", account("1111"), account("2222")],
  ])("%s: is asked about in both orders", async (_, tool, original, changed) => {
    for (const [first, second] of [
      [original, { ...changed, corrected: true }],
      [{ ...changed, corrected: true, zeroBoxes: Object.keys(w2Boxes) }, original],
    ]) {
      const filing = await newFiling();
      await call(filing, tool, first);
      await expect(call(filing, tool, second)).rejects.toThrow(/marked CORRECTED|corrects: "/);
    }
  });

  it.each<[string, string, Input, Input]>([
    [
      "the SSN and the wages",
      W2,
      alexW2,
      { ...kimW2, employee: { firstName: "Kim", lastName: "River", ssn: "900-22-3333" } },
    ],
    [
      "the account and the amount",
      "ingest-1099-int",
      account("1111"),
      { ...account("2222"), box1: 90 },
    ],
  ])("%s are another's: is of another form, and both count", async (_, tool, one, two) => {
    const mark = { corrected: true, zeroBoxes: Object.keys(w2Boxes) };
    for (const marks of [
      [{}, mark],
      [mark, {}],
      [mark, mark],
    ]) {
      const filing = await newFiling();
      const first = keyIn(await call(filing, tool, { ...one, ...marks[0] }));
      const second = await call(filing, tool, { ...two, ...marks[1] });
      expect(second.note).toBeUndefined();
      expect(Object.keys(await factsOf(filing))).toEqual(
        expect.arrayContaining([first, keyIn(second)]),
      );
      expect(keyIn(second)).not.toBe(first);
    }
  });

  it("the account of another form on file is left alone once the correction is settled", async () => {
    const filing = await newFiling();
    const { factKey: corrects } = await call(filing, "ingest-1099-int", account("1111"));
    await call(filing, "ingest-1099-int", { ...account("1112"), corrected: true, corrects });
    expect((await call(filing, "ingest-1099-int", account("7777"))).note).toBeUndefined();
    await expect(call(filing, "ingest-1099-int", account("1111"))).rejects.toThrow(
      /the original of a corrected one, leave it out/,
    );
  });

  it("the amounts of one form as another has them: both are named", async () => {
    const filing = await newFiling();
    await call(filing, "ingest-1099-nec", { payer, box1: 60000 });
    await call(filing, "ingest-1099-nec", { payer, box1: 20000 });
    await expect(
      call(filing, "ingest-1099-nec", { payer, box1: 20000, corrected: true }),
    ).rejects.toThrow(/nec-2000000 .*Different: nothing.*nec-6000000 .*Different: box1/s);
  });
});

/* A W-2c prints only the boxes that changed, and a blank one is read as 0. */
describe("a W-2c", () => {
  const w2 = {
    ...alexW2,
    ...fullW2,
    box12: [
      { code: "D", amount: 5000 },
      { code: "W", amount: 3000 },
    ],
    box13: { retirementPlan: true },
  };
  const blank = Object.fromEntries(Object.keys(fullW2).map((box) => [box, 0]));
  const w2c = { ...alexW2, ...blank, box15: "", box1: 0, box2: 0, corrected: true };
  const corrects = ALEX_KEY;

  it("keeps what the W-2 has in its blank boxes", async () => {
    const filing = await jointFiling();
    await call(filing, W2, w2);
    const recorded = (await factsOf(filing))[ALEX_KEY];
    const box12 = [{ code: "D", amount: 6000 }];
    await expect(call(filing, W2, { ...w2c, box2: 5500, box12 })).rejects.toThrow(
      /Different: box2, box12\./,
    );
    await call(filing, W2, { ...w2c, box2: 5500, box12, corrects });
    expect((await factsOf(filing))[ALEX_KEY]).toEqual({
      ...(recorded as Input),
      corrected: true,
      box2: 5500,
      box12: [{ code: "W", amount: 3000 }, ...box12],
    });
    const scenario = await evaluate(filing);
    expect(["1a", "25a"].map((id) => line(scenario, id))).toEqual([80000, 5500]);
    /* The same paper again. */
    const { note } = await call(filing, W2, { ...w2c, box2: 5500, box12 });
    expect(note).toMatch(/^Already recorded/);
  });

  it("read without its mark: is asked about before a blank box takes an amount off", async () => {
    const filing = await jointFiling();
    await call(filing, W2, w2);
    const unmarked = { ...w2c, box2: 5500, corrected: undefined, corrects };
    const before = await rowsOf(filing);
    await expect(call(filing, W2, unmarked)).rejects.toThrow(
      /shows nothing in box1, box3.*corrected: true.*zeroBoxes: \["box1","box3"/s,
    );
    expect(await rowsOf(filing)).toEqual(before);
    await call(filing, W2, { ...unmarked, corrected: true });
    expect((await factsOf(filing))[ALEX_KEY]).toMatchObject({ box1: 80000, box2: 5500 });
    /* The whole W-2 read again: a box that was wrong is 0 when the call says so, and the rest is its own. */
    await call(filing, W2, { ...alexW2, zeroBoxes: Object.keys(w2Boxes), corrects });
    expect((await factsOf(filing))[ALEX_KEY]).toMatchObject({ box1: 80000, box2: 9000, box17: 0 });
    expect((await factsOf(filing))[ALEX_KEY]).not.toHaveProperty("box12");
  });

  it("takes a mark and a code away, and knows a label in two spellings", async () => {
    const filing = await jointFiling();
    await call(filing, W2, { ...w2, box14: [{ label: "CASDI", amount: 600 }] });
    await call(filing, W2, {
      ...w2c,
      box12: [
        { code: "D", amount: 0 },
        { code: "E", amount: 5000 },
      ],
      box14: [{ label: "CA SDI", amount: 700 }],
      zeroBoxes: ["box13"],
      corrects,
    });
    const corrected = (await factsOf(filing))[ALEX_KEY];
    expect(corrected).not.toHaveProperty("box13");
    expect(corrected).toMatchObject({
      box12: [
        { code: "W", amount: 3000 },
        { code: "E", amount: 5000 },
      ],
      box14: [{ label: "CA SDI", amount: 700 }],
    });
  });

  it("of the spouse, with no owner: leaves the taxpayer's name and SSN alone", async () => {
    const filing = await jointFiling();
    await call(filing, W2, alexW2);
    const { factKey } = await call(filing, W2, { ...kimW2, ...fullW2 });
    const { owner: _, ...kimW2c } = { ...w2c, employee: kimW2.employee, box2: 5500 };
    await call(filing, W2, { ...kimW2c, corrects: factKey });
    expect(await factsOf(filing)).toMatchObject({
      [KIM_KEY]: { owner: "spouse", box1: 70000, box2: 5500 },
      "identity.name.first": "Alex",
      "identity.ssn": "900-11-0001",
      "identity.spouse.ssn": "900-11-0002",
    });
  });

  it("sets a box to 0 when it says so", async () => {
    const filing = await jointFiling();
    await call(filing, W2, w2);
    await call(filing, W2, { ...w2c, zeroBoxes: ["box2"], corrects });
    const scenario = await evaluate(filing);
    expect(["1a", "25a"].map((id) => line(scenario, id))).toEqual([80000, 0]);
  });

  it("is not recorded without its W-2, unless its zeros are the form's", async () => {
    const filing = await jointFiling();
    await expect(call(filing, W2, { ...w2c, box2: 5500 })).rejects.toThrow(
      /shows nothing in box1, box3.*zeroBoxes: \["box1","box3"/s,
    );
    expect(await keysOf(filing)).toEqual(["identity.dob", "identity.spouse.dob"]);
    /* Another person's W-2 is not the one. */
    await call(filing, W2, { ...kimW2, ...fullW2 });
    await expect(call(filing, W2, { ...w2c, box2: 5500, anotherForm: 2 })).rejects.toThrow(
      /corrects a W-2 that is not recorded/,
    );
    const whole = { ...w2c, box1: 81000, zeroBoxes: ["box2", ...Object.keys(blank)] };
    await call(filing, W2, { ...whole, anotherForm: 2 });
    expect(line(await evaluate(filing), "1a")).toBe(151000);
  });

  it("of a household employee keeps the wages too", async () => {
    const filing = await newFiling();
    const household = {
      employeeName: "Nina Rose",
      employerEin: "00-5556667",
      box3: 3000,
      box5: 3000,
    };
    const tool = "ingest-household-w2";
    const { factKey } = await call(filing, tool, { ...household, box4: 180 });
    const correction = { ...household, box3: 0, box5: 0, box4: 186, corrected: true };
    await call(filing, tool, { ...correction, corrects: factKey });
    expect((await factsOf(filing))[factKey as string]).toMatchObject({ box3: 3000, box4: 186 });
  });
});

describe("a corrected record of savings bonds", () => {
  const tool = "ingest-savings-bond-record";
  const bonds = (...proceeds: number[]) =>
    proceeds.map((each, index) => ({ ...bond, serialNumber: `L${index}00`, proceeds: each }));
  const counted = async (filing: Filing) => {
    const facts = Object.entries(await factsOf(filing)).map(([key, value]) => ({ key, value }));
    const rows = facts.map((fact) => ({ ...fact, category: "education" }));
    return getSavingsBondCashedFacts(rows).map(({ value }) => value.proceeds);
  };

  it.each([
    ["fewer", [100, 250]],
    ["more", [100, 200, 300, 400]],
  ])("with %s bonds replaces it whole, and no other record", async (_, corrected) => {
    const filing = await newFiling();
    await call(filing, tool, { bonds: [{ ...bond, serialNumber: "X777", proceeds: 900 }] });
    const { factKeys } = await call(filing, tool, { bonds: bonds(100, 200, 300) });
    const correction = { bonds: bonds(...corrected), corrected: true };
    await expect(call(filing, tool, correction)).rejects.toThrow(/Different: .*rows/);
    const [, corrects] = factKeys as string[];
    const result = await call(filing, tool, { ...correction, corrects });
    expect(result.factKeys).toHaveLength(corrected.length);
    expect((await counted(filing)).sort()).toEqual([...corrected, 900].sort());
  });

  it("a second correction that only drops a bond: is asked about, then drops it", async () => {
    const filing = await newFiling();
    const correction = (...proceeds: number[]) => ({ bonds: bonds(...proceeds), corrected: true });
    const { factKeys } = await call(filing, tool, correction(100, 250));
    expect((await call(filing, tool, correction(100, 250))).note).toMatch(/^Already recorded/);
    await expect(call(filing, tool, correction(100))).rejects.toThrow(/Different: rows/);
    await call(filing, tool, { ...correction(100), corrects: (factKeys as string[])[0] });
    expect(await counted(filing)).toEqual([100]);
  });
});

describe("a correction with the same numbers as another form on file", () => {
  it("one owner's amended K-1 that equals the other's first one: the message still names corrects", async () => {
    const filing = await newFiling();
    const boxes = (amount: number) => ({ ...k1, boxes: [{ box: "4", amount }] });
    const river2 = { entityId: "river-bakery-2" };
    await call(filing, "ingest-schedule-k1", boxes(30000));
    const second = await call(filing, "ingest-schedule-k1", { ...boxes(31000), ...river2 });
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

describe("Form 1098 statements", () => {
  const loan = { lenderName: "River", box1: 9000, box2: 700000, box3: "02/01/2020" };
  const next = {
    lenderName: "Lake",
    box1: 7000,
    box2: 700000,
    box3: loan.box3,
    box11: "06/01/2025",
  };
  const add = (filing: Filing, form: Input) => call(filing, "ingest-1098", form);

  const interest = "mortgage.interest_form_1098";
  const balance = "mortgage.outstanding_principal_form_1098";
  const date = "mortgage.origination_date_form_1098";

  async function answer(filing: Filing, amounts: Input, year = YEAR) {
    await sleep(2);
    const facts = Object.entries(amounts).map(([key, value]) => ({
      category: "mortgage",
      key,
      value,
      sourceNote: "Confirmed by borrower",
    }));
    const { execute } = recordTaxFacts as unknown as {
      execute: (input: unknown, context: unknown) => Promise<Result>;
    };
    return execute({ year, facts }, filing.context);
  }

  const item = async (filing: Filing) =>
    (await evaluate(filing)).deductions.items.find((state) => state.id === "mortgage_interest");

  it.each([
    [interest, 9500],
    [interest, 0],
    [balance, 700000],
    [date, "01/02/2015"],
  ] as const)(
    "refuses an ignored answer to %s (%s) before writing any fact",
    async (key, value) => {
      const filing = await newFiling();
      const corrects = keyIn(await add(filing, { ...loan, box2: 900000 }));
      const before = await rowsOf(filing);
      await expect(
        answer(filing, { "mortgage.points_not_form_1098": 50, [key]: value }),
      ).rejects.toThrow(corrects);
      expect(await rowsOf(filing)).toEqual(before);
      await add(filing, { ...loan, box1: 9500, corrects });
      expect(await item(filing)).toMatchObject({ status: "exact", amount: 9500 });
    },
  );

  it("names both forms, then lets the borrower correct only the second one", async () => {
    const filing = await newFiling();
    const first = keyIn(await add(filing, loan));
    const second = keyIn(await add(filing, next));
    const before = await rowsOf(filing);
    const refusal = answer(filing, { [interest]: 9500 });
    await expect(refusal).rejects.toThrow(first);
    await expect(refusal).rejects.toThrow(second);
    await expect(answer(filing, { [balance]: 50000 })).rejects.toThrow(second);
    expect(await rowsOf(filing)).toEqual(before);
    await add(filing, { ...next, box1: 7500, corrects: second });
    await answer(filing, { "mortgage.same_debt.lake.river": true });
    expect(await item(filing)).toMatchObject({ status: "exact", amount: 16500 });
    expect(await factsOf(filing)).toMatchObject({ [first]: loan, [second]: { box1: 7500 } });
  });

  it("accepts the missing principal and date in turn on one form", async () => {
    const filing = await newFiling();
    await add(filing, { lenderName: "River", box1: 9000 });
    expect(await item(filing)).toMatchObject({ status: "open", missing: [balance] });
    await answer(filing, { [balance]: 900000 });
    expect(await item(filing)).toMatchObject({ status: "open", missing: [date] });
    await answer(filing, { [date]: "02/01/2015" });
    expect(await item(filing)).toMatchObject({ status: "exact", amount: 9000 });
  });

  it("keeps an unprinted balance answerable after the second statement arrives", async () => {
    const filing = await newFiling();
    await add(filing, loan);
    const second = keyIn(await add(filing, { ...next, box2: undefined }));
    const key = second + ".principal";
    expect(await item(filing)).toMatchObject({ status: "open", missing: [key] });
    await answer(filing, { [key]: 50000 });
    expect(await item(filing)).toMatchObject({ status: "exact", amount: 16000 });
  });

  it("keeps earlier single amounts editable in their own filing and year", async () => {
    const filing = await newFiling();
    await add(filing, loan);
    await answer(filing, { [interest]: 5000 }, YEAR - 1);
    const other = await newFiling();
    await answer(other, { [interest]: 7000, [balance]: 50000 });
    await answer(other, { [interest]: 7500 });
    expect(await item(other)).toMatchObject({ status: "exact", amount: 7500 });
    await add(other, { ...loan, anotherForm: 2 });
    await answer(other, { [interest]: 7600 });
    expect(await item(other)).toMatchObject({ status: "exact", amount: 16600 });
  });

  it("keeps distinct lenders, repeats and targeted corrections separate in the filing", async () => {
    const filing = await newFiling();
    const first = keyIn(await add(filing, loan));
    const second = keyIn(await add(filing, next));
    expect(first).toBe("mortgage.form_1098.river");
    expect(second).toBe("mortgage.form_1098.lake");
    expect((await add(filing, loan)).note).toMatch(/Already recorded/);
    expect((await add(filing, next)).note).toMatch(/Already recorded/);
    const change = { ...next, box1: 7500, corrected: true };
    const before = await rowsOf(filing);
    await expect(add(filing, change)).rejects.toThrow(/corrects:/);
    expect(await rowsOf(filing)).toEqual(before);
    expect(keyIn(await add(filing, { ...change, corrects: second }))).toBe(second);
    expect(await factsOf(filing)).toMatchObject({ [first]: loan, [second]: change });
    await expect(add(filing, next)).rejects.toThrow(/leave it out/);
    await expect(add(await newFiling(), { ...change, corrects: second })).rejects.toThrow(
      /On file: none/,
    );
  });

  it("a correction can drop the old principal, date and points", async () => {
    const filing = await newFiling();
    const corrects = keyIn(await add(filing, { ...loan, box6: 1200 }));
    const before = await factsOf(filing);
    expect(before[corrects]).toMatchObject({ box1: 9000, box6: 1200 });
    await add(filing, { lenderName: loan.lenderName, box1: 7000, corrects });
    const after = await factsOf(filing);
    expect(after[corrects]).toEqual({ lenderName: loan.lenderName, box1: 7000 });
    expect(after["mortgage.interest_form_1098"]).toBe(7000);
    expect(after["mortgage.outstanding_principal_form_1098"]).toBeNull();
    expect(after["mortgage.origination_date_form_1098"]).toBeNull();
  });

  it("preserves the lender's two accounts without putting account numbers into keys", async () => {
    const filing = await newFiling();
    const first = keyIn(await add(filing, { ...loan, accountNumber: "EXAMPLE-A111" }));
    const second = keyIn(await add(filing, { ...loan, accountNumber: "EXAMPLE-B222" }));
    expect(first).not.toBe(second);
    expect([first, second].join(",")).not.toMatch(/111|222/);
    expect(keyIn(await add(filing, { ...loan, accountNumber: "EXAMPLE-B222" }))).toBe(second);
    expect(await factsOf(filing)).toMatchObject({
      [first]: { accountNumber: "EXAMPLE-A111" },
      [second]: { accountNumber: "EXAMPLE-B222" },
    });
  });

  it("lets the taxpayer identify an older amount as this paper", async () => {
    const filing = await newFiling();
    const legacy = "mortgage.interest_form_1098";
    await record(filing, "mortgage", { [legacy]: 8500 });
    const current = keyIn(await add(filing, { ...loan, corrects: legacy }));
    expect(current).toBe("mortgage.form_1098.river");
    expect(await factsOf(filing)).toMatchObject({ [current]: loan, [legacy]: 9000 });
    expect(keyIn(await add(filing, loan))).toBe(current);
  });

  it("asks whether a prior positive single amount belongs to this paper before recording it", async () => {
    const filing = await newFiling();
    const legacy = "mortgage.interest_form_1098";
    await record(filing, "mortgage", {
      [legacy]: 9000,
      "mortgage.outstanding_principal_form_1098": 700000,
    });
    const before = await rowsOf(filing);
    await expect(add(filing, next)).rejects.toThrow(
      /corrects: "mortgage.interest_form_1098".*anotherForm: 2/s,
    );
    expect(await rowsOf(filing)).toEqual(before);
    const newKey = keyIn(await add(filing, { ...next, anotherForm: 2 }));
    expect((await factsOf(filing))[legacy]).toBe(9000);
    expect((await factsOf(filing))[newKey]).toMatchObject(next);
    expect(keyIn(await add(filing, next))).toBe(newKey);
    // Removing the first upload must not orphan the surviving copy's confirmation.
    const links = (await rowsOf(filing)).filter(({ key }) => key === "mortgage.primary_1098");
    expect(links.map(({ value }) => value)).toEqual([legacy, legacy]);
  });
});
