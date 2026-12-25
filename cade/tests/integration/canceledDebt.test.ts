/* Synthetic credit cards, through Cade's skill tools, SQLite and the return. */
import { RequestContext } from "@mastra/core/request-context";
import { canceledDebtKeyFor1099C, DEBT_RELIEF_KEYS } from "@openreturn/engine/facts";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it } from "vitest";
import type { CadeRequestContext } from "../../src/mastra/server/requestContext";

const dir = mkdtempSync(path.join(tmpdir(), "openreturn-debt-"));
process.env.APP_DB_PATH = path.join(dir, "app.db");
process.env.MASTRA_DB_PATH = path.join(dir, "mastra.db");
const { createOwnerFiling } = await import("../../src/mastra/db/filings");
const { recordDecision } = await import("../../src/mastra/db/aiDecisions");
const { listFactsByKeys, recordFacts } = await import("../../src/mastra/db/taxFacts");
const { loadAndEvaluateScenario } = await import("../../src/mastra/loadScenario");
const { ingestTools } = await import("../../src/mastra/tools/ingest/ingestTools");
const { recordTaxFacts } = await import("../../src/mastra/tools/core/taxFacts");

const year = 2025;
const card = {
  creditorName: "Example Card",
  accountNumber: "CARD-TEST-A",
  box1: "2025-05-09",
  box2: 8000,
  box3: 200,
  box5: true,
};
const plain = { kind: "personal", title11Case: false, insolventBefore: false };
const worksheet = { totalLiabilities: 30000, totalAssetsValue: 25000 };
type Input = Record<string, unknown>;
type Result = { factKey: string; next?: string; stop?: string };

async function couple() {
  const scope = { userId: crypto.randomUUID(), filingId: crypto.randomUUID() };
  const filing = { ...scope, taxYear: year };
  await createOwnerFiling(filing);
  const requestContext = new RequestContext<CadeRequestContext>([
    ["userId", scope.userId],
    ["userEmail", "synthetic@example.test"],
  ]);
  const call = async (name: string, input: Input): Promise<Result> => {
    const tool = (name === "record-tax-facts" ? recordTaxFacts : ingestTools[name]) as unknown as {
      inputSchema: { parse(value: unknown): unknown };
      execute(value: unknown, context: unknown): Promise<Result>;
    };
    if (!tool) throw new Error("Tool unavailable: " + name);
    await sleep(2);
    return tool.execute(tool.inputSchema.parse({ ...input, year }), { requestContext });
  };
  const save = (key: string, value: unknown, category = "other") =>
    recordFacts(scope, [
      { ...filing, id: crypto.randomUUID(), key, value, category, sourceNote: "Test" },
    ]);
  for (const [decisionKey, decision] of Object.entries({
    "decisions.scope.filing_status": "married_filing_jointly",
    "decisions.scope.must_file_federal": true,
    "decisions.scope.must_file_ca_540": false,
    "decisions.itemize_vs_standard": "standard",
  }))
    await recordDecision(scope, {
      ...filing,
      id: crypto.randomUUID(),
      decisionKey,
      decision,
      rationale: "Test",
      supportingFactKeys: [],
      confidence: "high",
    });
  await save("identity.dob", "03/02/1980", "identity");
  await save("identity.spouse.dob", "03/02/1981", "identity");
  await call("ingest-w2-structured", {
    employer: { name: "Example Co", ein: "00-0000001" },
    box1: 145500,
    box2: 14000,
    box3: 145500,
    box4: 9021,
    box5: 145500,
    box6: 2110,
    box15: "TX",
    box16: 145500,
    box17: 0,
  });
  const read = async () => {
    const scenario = await loadAndEvaluateScenario(scope, { id: scope.filingId, taxYear: year });
    const line = (form: string, field: string) => {
      const answer = scenario.forms
        .get(form)
        ?.fields.find((row) => row.fieldId === form + "." + field)?.result;
      return answer?.ok ? answer.value : undefined;
    };
    const files = scenario.forms.get("form-982")?.mustFile;
    return {
      income: line("schedule-1", "0.line.8c"),
      tax: line("form-1040", "line.16"),
      excluded: line("form-982", "0.line.2_total_discharged_excluded"),
      has982: files?.ok ? files.value : undefined,
    };
  };
  return {
    read,
    save,
    row: async (key: string) => (await listFactsByKeys(scope, year, [key]))[0],
    form: (details: Input = {}) => call("ingest-1099-c", { ...card, ...details }),
    answer: (form1099CKey: string, details: Input) =>
      call("record-canceled-debt", { form1099CKey, ...details }),
    general: (key: string) =>
      call("record-tax-facts", {
        facts: [{ key, value: {}, category: "other", sourceNote: "Test" }],
      }),
  };
}

describe("2025 Pub. 4681, Schedule 1 line 8c and Form 982", () => {
  /* MFJ tax worksheet: 22% of (145,500 less 31,500 plus income), less 10,172. */
  it.each([
    ["ordinary", plain, 8000, 16668, undefined],
    [
      "partly insolvent",
      { ...plain, insolventBefore: true, ...worksheet, taxAttributes: {} },
      3000,
      15568,
      5000,
    ],
    ["title 11", { kind: "personal", title11Case: true, taxAttributes: {} }, 0, 14908, 8000],
  ] as const)(
    "%s: counts personal interest just once",
    async (_, details, income, tax, excluded) => {
      const filing = await couple();
      expect((await filing.read()).tax).toBe(14908);
      const { factKey } = await filing.form();
      expect(await filing.row(factKey)).toMatchObject({
        category: "other",
        value: { box2: 8000, box3: 200 },
      });
      expect((await filing.read()).tax).toBeUndefined();
      await filing.answer(factKey, details);
      expect(await filing.row(canceledDebtKeyFor1099C(factKey))).toMatchObject({
        category: "other",
        value: { form1099CKey: factKey },
      });
      const after = await filing.read();
      expect(after.tax).toBe(tax);
      expect(after.income ?? 0).toBe(income);
      expect(after.excluded).toBe(excluded);
      expect(after.has982).toBe(excluded !== undefined);
    },
  );

  it("asks one question at a time and records nothing until the person answers", async () => {
    const filing = await couple();
    const { factKey } = await filing.form();
    for (const [data, match] of [
      [{}, /what.*debt/i],
      [{ kind: "personal" }, /bankrupt/i],
      [{ kind: "personal", title11Case: false }, /owe more/i],
      [{ ...plain, insolventBefore: true }, /owe.*before/i],
      [{ ...plain, insolventBefore: true, totalLiabilities: 30000 }, /worth/i],
      [{ ...plain, insolventBefore: true, ...worksheet }, /carry|property/i],
      [{ kind: "personal", title11Case: true }, /carry|property/i],
    ] as const) {
      const { next } = await filing.answer(factKey, data);
      expect(next).toMatch(match);
      expect(next?.match(/\?/g)).toHaveLength(1);
      expect(await filing.row(canceledDebtKeyFor1099C(factKey))).toBeUndefined();
    }
    expect((await filing.answer(factKey, plain)).next).toBeUndefined();
  });

  it("keeps two accounts, ignores a reread, and rechecks only the corrected one", async () => {
    const filing = await couple();
    const { factKey } = await filing.form();
    await filing.answer(factKey, plain);
    expect((await filing.form()).factKey).toBe(factKey);
    expect((await filing.read()).income).toBe(8000);
    const second = await filing.form({ accountNumber: "CARD-TEST-B", box2: 2000 });
    expect(second.factKey).not.toBe(factKey);
    await filing.answer(second.factKey, plain);
    expect((await filing.read()).tax).toBe(17108);
    const corrected = await filing.form({ box2: 6000, corrected: true, corrects: factKey });
    expect(corrected.factKey).toBe(factKey);
    expect((await filing.read()).tax).toBeUndefined();
    await filing.answer(factKey, plain);
    expect((await filing.read()).income).toBe(8000);
  });

  it("counts the confirmed share and refuses a missing form or another filing's key", async () => {
    const filing = await couple();
    const { factKey } = await filing.form();
    await filing.answer(factKey, { ...plain, amount: 3000 });
    expect((await filing.read()).income).toBe(3000);
    await expect((await couple()).answer(factKey, plain)).rejects.toThrow(/form|return/i);
    await sleep(2);
    await filing.save(factKey, null);
    await expect(filing.answer(factKey, plain)).rejects.toThrow(/form|return/i);
    expect((await filing.read()).income).toBeUndefined();
    await filing.form();
    expect((await filing.read()).tax).toBeUndefined();
  });

  it("rejects inconsistent answers and hands named exceptions to a CPA", async () => {
    const filing = await couple();
    const { factKey } = await filing.form();
    for (const data of [
      { ...plain, amount: 8001 },
      { ...plain, insolventBefore: true, totalLiabilities: 12000, totalAssetsValue: 15000 },
      { ...plain, kind: "invented" },
      { ...plain, title11Case: true, taxAttributes: { unknown: 5 } },
    ]) {
      await expect(filing.answer(factKey, data)).rejects.toThrow();
    }
    for (const kind of [
      "principal_residence",
      "other_business",
      "farm",
      "foreclosure",
      "repossession",
    ]) {
      expect((await filing.answer(factKey, { kind })).stop).toMatch(/CPA/);
    }
    expect(await filing.row(canceledDebtKeyFor1099C(factKey))).toBeUndefined();
  });

  it("reserves the form, answer, worksheet and attributes for these checked tools", async () => {
    const filing = await couple();
    for (const key of [
      "lender.card.1099c.debt",
      "canceled_debt.card-debt",
      ...Object.values(DEBT_RELIEF_KEYS),
    ]) {
      await expect(filing.general(key)).rejects.toThrow(/1099-C|debt/i);
      expect(await filing.row(key)).toBeUndefined();
    }
  });

  it("does not accept an insolvency answer that contradicts both totals", async () => {
    const filing = await couple();
    const { factKey } = await filing.form();
    await expect(filing.answer(factKey, { ...plain, ...worksheet })).rejects.toThrow(/totals/i);
    expect(await filing.row(canceledDebtKeyFor1099C(factKey))).toBeUndefined();
  });

  it("withdraws only a detached answer and restores the baseline", async () => {
    const filing = await couple();
    const { factKey } = await filing.form();
    await filing.answer(factKey, plain);
    await expect(filing.answer(factKey, { withdrawn: true })).rejects.toThrow(/removed/i);
    await sleep(2);
    await filing.save(factKey, null);
    await filing.answer(factKey, { withdrawn: true });
    expect((await filing.read()).tax).toBe(14908);
  });

  it("checks printed interest and keeps equal amounts on different accounts separate", async () => {
    const filing = await couple();
    await expect(filing.form({ box3: 8001 })).rejects.toThrow(/box 2/i);
    const { factKey } = await filing.form();
    /* One changed character can be a reading error. Confirm a second account. */
    const other = { accountNumber: "CARD-TEST-B" };
    await expect(filing.form(other)).rejects.toThrow(/anotherForm/);
    const second = await filing.form({ ...other, anotherForm: 2 });
    expect(second.factKey).not.toBe(factKey);
    await filing.answer(factKey, plain);
    await filing.answer(second.factKey, plain);
    expect((await filing.read()).income).toBe(16000);
  });

  const insolvent = { ...plain, insolventBefore: true, ...worksheet, taxAttributes: {} };

  async function twoDebts(first: Input = insolvent, date = card.box1) {
    const filing = await couple();
    const firstKey = (await filing.form()).factKey;
    await filing.answer(firstKey, first);
    const secondKey = (await filing.form({ accountNumber: "CARD-TEST-B", box2: 4000, box1: date }))
      .factKey;
    return { filing, firstKey, secondKey };
  }

  it.each([
    ["totalLiabilities", 31000, /30,000.*31,000/],
    ["totalAssetsValue", 24000, /25,000.*24,000/],
  ] as const)(
    "checks a different %s before changing either debt",
    async (field, amount, amounts) => {
      const { filing, firstKey, secondKey } = await twoDebts();
      const correction = { ...insolvent, [field]: amount };
      const pending = await filing.answer(secondKey, correction);
      expect(pending.next).toMatch(amounts);
      expect(pending.next).toContain(card.box1);
      expect((await filing.row(DEBT_RELIEF_KEYS.insolvency)).value).toEqual(worksheet);
      expect(await filing.row(canceledDebtKeyFor1099C(secondKey))).toBeUndefined();
      expect((await filing.read()).tax).toBeUndefined();
      await filing.answer(secondKey, { ...correction, confirmSharedTotals: true });
      expect(await filing.read()).toMatchObject({ excluded: 6000, income: 6000, tax: 16228 });
      expect((await filing.answer(firstKey, insolvent)).next).toBeTruthy();
      expect((await filing.read()).tax).toBe(16228);
    },
  );

  it("uses one worksheet and one set of Part II answers when both debts agree", async () => {
    const { filing, secondKey } = await twoDebts();
    const before = await Promise.all(Object.values(DEBT_RELIEF_KEYS).map(filing.row));
    await filing.answer(secondKey, { ...insolvent, taxAttributes: { netCapitalLoss: 0 } });
    expect(await Promise.all(Object.values(DEBT_RELIEF_KEYS).map(filing.row))).toEqual(before);
    expect(await filing.read()).toMatchObject({ excluded: 5000, income: 7000, tax: 16448 });
    const row = await filing.row(canceledDebtKeyFor1099C(secondKey));
    await filing.answer(secondKey, insolvent);
    expect(await filing.row(canceledDebtKeyFor1099C(secondKey))).toEqual(row);
  });

  it("checks a Part II change separately, including replacing an amount with none", async () => {
    const first = { ...insolvent, taxAttributes: { netCapitalLoss: 700 } };
    const { filing, firstKey, secondKey } = await twoDebts(first);
    const change = { ...insolvent, taxAttributes: { netCapitalLoss: 900 } };
    expect((await filing.answer(secondKey, change)).next).toMatch(/700.*900/);
    const both = { ...change, totalLiabilities: 31000, confirmSharedTotals: true };
    expect((await filing.answer(secondKey, both)).next).toMatch(/700.*900/);
    expect((await filing.row(DEBT_RELIEF_KEYS.insolvency)).value).toEqual(worksheet);
    expect((await filing.row(DEBT_RELIEF_KEYS.taxAttributes)).value).toEqual(first.taxAttributes);
    expect(await filing.row(canceledDebtKeyFor1099C(secondKey))).toBeUndefined();
    await filing.answer(secondKey, { ...change, confirmSharedAttributes: true });
    expect((await filing.row(DEBT_RELIEF_KEYS.taxAttributes)).value).toEqual(change.taxAttributes);
    expect((await filing.answer(firstKey, { ...change, taxAttributes: {} })).next).toMatch(
      /900.*\$0/,
    );
  });

  it("checks shared attributes even in bankruptcy without an insolvency worksheet", async () => {
    const bankrupt = { kind: "personal", title11Case: true, taxAttributes: {} };
    const { filing, secondKey } = await twoDebts(bankrupt);
    expect(
      (await filing.answer(secondKey, { ...bankrupt, taxAttributes: { netCapitalLoss: 500 } }))
        .next,
    ).toMatch(/\$0.*500/);
    expect((await filing.row(DEBT_RELIEF_KEYS.taxAttributes)).value).toEqual({});
  });

  it("stops when different dates would need two insolvency worksheets", async () => {
    const { filing, secondKey } = await twoDebts(insolvent, "2025-09-01");
    expect(
      (await filing.answer(secondKey, { ...insolvent, totalLiabilities: 31000 })).stop,
    ).toMatch(/different dates.*worksheet/i);
    expect((await filing.row(DEBT_RELIEF_KEYS.insolvency)).value).toEqual(worksheet);
    expect((await filing.read()).tax).toBeUndefined();
  });

  it("corrects the only worksheet and keeps a separate ordinary debt independent", async () => {
    const filing = await couple();
    const { factKey } = await filing.form();
    await filing.answer(factKey, insolvent);
    const change = { ...insolvent, totalLiabilities: 31000 };
    expect((await filing.answer(factKey, change)).factKey).toBe(canceledDebtKeyFor1099C(factKey));
    expect(await filing.read()).toMatchObject({ excluded: 6000, income: 2000, tax: 15348 });
    const plainDebt = await filing.form({
      accountNumber: "CARD-TEST-B",
      box2: 4000,
      box1: "2025-09-01",
    });
    await filing.answer(plainDebt.factKey, plain);
    expect((await filing.answer(factKey, insolvent)).factKey).toBe(
      canceledDebtKeyFor1099C(factKey),
    );
    expect(await filing.read()).toMatchObject({ excluded: 5000, income: 7000, tax: 16448 });
  });

  it("stops when two cancellation dates cannot be compared", async () => {
    const filing = await couple();
    const first = await filing.form({ box1: undefined });
    await filing.answer(first.factKey, insolvent);
    const second = await filing.form({ accountNumber: "CARD-TEST-B", box2: 4000 });
    expect((await filing.answer(second.factKey, insolvent)).stop).toMatch(/dates/);
  });

  it("lets one debt correct its totals and carryovers after withdrawal", async () => {
    const { filing, firstKey, secondKey } = await twoDebts();
    await filing.answer(secondKey, insolvent);
    await filing.save(secondKey, null);
    await filing.answer(secondKey, { withdrawn: true });
    const correction = {
      ...insolvent,
      totalLiabilities: 31000,
      taxAttributes: { netCapitalLoss: 700 },
    };
    expect((await filing.answer(firstKey, correction)).factKey).toBe(
      canceledDebtKeyFor1099C(firstKey),
    );
    expect(await filing.read()).toMatchObject({ excluded: 6000, income: 2000, tax: 15348 });
  });
});
