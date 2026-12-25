/*
 * All units of a publicly traded partnership. Sections 705(a)(2) and 1001(a):
 * 21,500 - 1,500 = 20,000 tax basis, 34,000 - 20,000 = 14,000 gain.
 * The PTP has an overall gain, so both losses count (irs-1065k1-inst-2025,
 * passive-activity-limitations b11): 420,000 + 14,000 - 1,500 - 6,000 = 426,500.
 * Cade reads the papers and the owner's account in either order. Made-up amounts.
 */
import {
  correctBasisKeyOf,
  makeTradeFactKey,
  type AIDecisionRow,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { call, clearStore, decide, store, valueOf } from "./k1ToolStore";

vi.setConfig({ testTimeout: 30_000 });
vi.mock(
  "../../../../src/mastra/db/filings",
  async () => (await import("./k1ToolStore")).filingsStub,
);
vi.mock(
  "../../../../src/mastra/db/taxFacts",
  async () => (await import("./k1ToolStore")).taxFactsStub,
);
vi.mock(
  "../../../../src/mastra/db/assumptions",
  async () => (await import("./k1ToolStore")).assumptionsStub,
);
vi.mock("../../../../src/mastra/db/aiDecisions", async () => {
  const { decisionsStub, store } = await import("./k1ToolStore");
  return {
    ...decisionsStub,
    recordFactsAndDecisions: async (
      _scope: unknown,
      facts: TaxFactRow[],
      decisions: AIDecisionRow[],
    ) => {
      store.facts.unshift(...facts);
      store.decisions.unshift(...decisions);
    },
  };
});

const { ingestScheduleK1 } = await import("../../../../src/mastra/tools/ingest/ingestScheduleK1");
const { ingest1099B } = await import("../../../../src/mastra/tools/ingest/ingest1099B");
const { recordK1Holding } = await import("../../../../src/mastra/tools/entities/recordK1Holding");
const { loadAndEvaluateScenario } = await import("../../../../src/mastra/loadScenario");

const LOT = "account.k1-interests.trades.k1-delta-1";
const DATES = { dateAcquired: "04/21/2020", dateSold: "11/14/2025" };
const OWNER = { ...DATES, proceeds: 34000, costBasis: 20000 };
const BROKER = {
  ...DATES,
  description: "DELTA PIPELINES LP",
  proceeds: 34000,
  costBasis: 45000,
  quantity: 1000,
  term: "long_term",
  basisReported: false,
};
const sale = {
  owner: "taxpayer",
  materiallyParticipated: false,
  allInvestmentAtRisk: true,
  partnershipBasisAtStart: 21500,
  capitalContributions: 0,
  carriedLosses: { passive: 6000 },
  disposedOfEntirely: true,
};

const record = (input: object = {}) =>
  call(recordK1Holding, { year: 2025, entityId: "delta", ...input });
async function broker(trades: object[]) {
  const result = await call(ingest1099B, {
    year: 2025,
    payer: { name: "Example Broker", tin: "00-0000099" },
    form: "1099-B",
    trades,
  });
  return (result.tradeIds as string[]).map((id) => makeTradeFactKey("example-broker", id));
}

async function lines() {
  const filing = { id: "filing-test", taxYear: 2025 };
  const { forms } = await loadAndEvaluateScenario(
    { userId: "owner-test", filingId: filing.id },
    filing,
  );
  const line = (id: string) => {
    const field = forms
      .get("form-1040")
      ?.fields.find((each) => each.fieldId === `form-1040.line.${id}`);
    return field?.result.ok ? field.result.value : undefined;
  };
  return { gain: line("7a"), agi: line("11a"), tax: line("24") };
}

beforeEach(async () => {
  clearStore();
  decide({
    "decisions.scope.filing_status": "single",
    "decisions.scope.must_file_federal": true,
    "decisions.scope.must_file_ca_540": false,
    "decisions.scope.has_digital_assets": false,
    "decisions.itemize_vs_standard": "standard",
  });
  // Single, under 65. The standard deduction waits for the date of birth.
  store.facts.push({
    key: "identity.dob",
    category: "identity",
    value: "02/07/1980",
  } as TaxFactRow);
  store.facts.push({
    key: "employer.example",
    category: "wages",
    value: {
      owner: "taxpayer",
      employerName: "Example",
      employerEin: "00-0004101",
      box1: 420000,
      box5: 420000,
      box6: 8070,
    },
  } as TaxFactRow);
  await call(ingestScheduleK1, {
    year: 2025,
    entityId: "delta",
    form: "1065",
    entityName: "Delta Pipelines LP",
    entityEin: "00-4445558",
    finalK1: true,
    partnership: { partnerType: "limited", publiclyTraded: true },
    boxes: [{ box: "1", amount: -1500 }],
  });
});

describe("a K-1 sale on a brokerage statement", () => {
  /*
   * irs-8949-inst-2025, part-ii b18: the broker's proceeds unless more was received.
   * Add ten $100 stock gains. $33,987.42 gives $14,987 after rounding, $34,000 gives $15,000.
   */
  it.each([
    [33987.42, 14987, 427487],
    [34000, 15000, 427500],
  ])(
    "shows the right sale among ten stocks and settles the proceeds of %s",
    async (proceeds, gain, agi) => {
      await record({ ...sale, interestSales: [OWNER] });
      const stocks = Array.from({ length: 10 }, (_, i) => ({
        ...BROKER,
        description: `OTHER STOCK ${i}`,
        proceeds: 1100 + i,
        costBasis: 1000 + i,
      }));
      const keys = await broker([
        ...stocks.slice(0, 5),
        { ...BROKER, proceeds },
        ...stocks.slice(5),
      ]);
      const { openQuestions } = await record();
      const [first] = openQuestions as { question: string; record: string }[];
      expect(first.question).toContain('"DELTA PIPELINES LP"');
      if (proceeds === 33987.42) expect(first.question).toContain("$33,987.42");
      expect(first.record).toContain(keys[5]);
      expect(first.record).not.toContain(keys[0]);
      expect((await lines()).agi).toBeUndefined();
      const brokerSales = [{ saleKey: keys[5], taxBasis: 20000 }];
      if (proceeds === 34000) await record({ brokerSales });
      else {
        await expect(record({ brokerSales })).rejects.toThrow(/33,987\.42.*34,000/);
        // The owner confirms the earlier price was rounded and withdraws that account.
        await record({ interestSales: [], brokerSales });
      }
      expect(await lines()).toMatchObject({ gain, agi });
    },
  );

  it("asks again about a corrected broker row, but not the same 1099-B read twice", async () => {
    await record({ ...sale, interestSales: [OWNER] });
    const stock = { ...BROKER, description: "OTHER STOCK", proceeds: 1100, costBasis: 1000 };
    const trades = [stock, { ...stock, description: "SECOND STOCK", proceeds: 1200 }];
    const [first, second] = await broker(trades);
    await record({ unrelatedSaleKeys: [first, second] });
    expect(await broker(trades)).toEqual([first, second]);
    // The two stocks add $100 and $200 to the gain.
    expect(await lines()).toMatchObject({ gain: 14300, agi: 426800 });

    const correctsTradeId = (valueOf(first) as { tradeId: string }).tradeId;
    expect(await broker([{ ...BROKER, correctsTradeId, dateSold: "11/13/2025" }])).toEqual([first]);
    const { openQuestions } = await record({ unrelatedSaleKeys: [second] });
    const [question] = openQuestions as { question: string; record: string }[];
    expect(question?.question).toContain("DELTA PIPELINES LP");
    expect(question?.record).toContain(first);
    expect(question?.record).not.toContain(second);
    expect((await lines()).agi).toBeUndefined();
    await record({ brokerSales: [{ saleKey: first, taxBasis: 20000 }] });
    expect(await lines()).toMatchObject({ gain: 14200, agi: 426700 });
  });

  it("cannot put a new basis on a broker row for a spouse filing separately", async () => {
    const [saleKey] = await broker([BROKER]);
    await record({ ...sale, owner: "spouse" });
    await expect(record({ brokerSales: [{ saleKey, taxBasis: 20000 }] })).rejects.toThrow(
      /spouse.*1099-B/,
    );
    expect(valueOf(correctBasisKeyOf(saleKey))).toBeUndefined();
    expect(valueOf(saleKey)).toMatchObject({ costBasis: 45000 });
  });

  it("checks a spouse's linked broker sale before taking the K-1 off a separate return", async () => {
    const [saleKey, other] = await broker([
      { ...BROKER, costBasis: 31000 },
      { ...BROKER, description: "OTHER STOCK", proceeds: 1100, costBasis: 1000 },
    ]);
    await record({ ...sale, brokerSales: [{ saleKey, taxBasis: 20000 }] });
    await record({ owner: "spouse" });
    const remove = () => record({ notOnReturn: "My spouse files separately." });
    await expect(remove()).rejects.toThrow(/1099-B.*brokerSales: \[\]/);
    expect(valueOf("k1.partnership.delta")).toMatchObject({ entityName: "Delta Pipelines LP" });
    // The owner confirms both sales on the statement are theirs and the link was a mistake.
    await record({ brokerSales: [], unrelatedSaleKeys: [saleKey] });
    await remove();
    expect(valueOf("k1.partnership.delta")).toBeNull();
    expect(valueOf(correctBasisKeyOf(saleKey))).toBeNull();
    expect(valueOf(saleKey)).toMatchObject({ costBasis: 31000 });
    expect(valueOf(other)).toMatchObject({ proceeds: 1100 });
    expect(await lines()).toMatchObject({ gain: 3100, agi: 423100 });
  });

  it("waits for all lots when the owner gave one price and the second lot has another date", async () => {
    const alias = { ...BROKER, description: "DLP UNIT CLASS A" };
    const keys = await broker([
      { ...alias, proceeds: 20000, costBasis: 27000, dateSold: "11/12/25" },
      { ...alias, proceeds: 14000, costBasis: 18000 },
    ]);
    const { openQuestions } = await record({ ...sale, interestSales: [OWNER] });
    const [first] = openQuestions as { question: string; record: string }[];
    for (const key of keys) expect(first.record).toContain(key);
    await expect(record({ brokerSales: [{ saleKey: keys[1], taxBasis: 20000 }] })).rejects.toThrow(
      /14,000.*34,000/,
    );
    expect(valueOf(LOT)).toMatchObject({ proceeds: 34000 });
    expect(valueOf(correctBasisKeyOf(keys[1]))).toBeUndefined();
    expect((await lines()).agi).toBeUndefined();
    await record({
      brokerSales: [
        { saleKey: keys[0], taxBasis: 12000 },
        { saleKey: keys[1], taxBasis: 8000 },
      ],
    });
    expect(valueOf(LOT)).toBeNull();
    expect(await lines()).toMatchObject({ gain: 14000, agi: 426500 });
    await expect(record({ brokerSales: [{ saleKey: keys[0], taxBasis: 20000 }] })).rejects.toThrow(
      /every lot/,
    );
    expect(valueOf(correctBasisKeyOf(keys[1]))).toBe(8000);
  });

  it("uses a broker row once and keeps another K-1's private sale apart", async () => {
    const [saleKey] = await broker([BROKER]);
    const lot = { saleKey, taxBasis: 20000 };
    await expect(record({ ...sale, brokerSales: [lot, lot] })).rejects.toThrow(/only once/);
    await record({ ...sale, brokerSales: [lot] });
    await expect(record({ interestSales: [OWNER] })).rejects.toThrow(/already linked/);
    expect(valueOf(LOT)).toBeUndefined();
    await call(ingestScheduleK1, {
      year: 2025,
      entityId: "other",
      form: "1065",
      entityName: "Another Partnership LP",
      entityEin: "00-4445559",
      finalK1: true,
      partnership: { partnerType: "limited", publiclyTraded: true },
      boxes: [{ box: "1", amount: -1500 }],
    });
    await expect(record({ ...sale, entityId: "other", brokerSales: [lot] })).rejects.toThrow(
      /another K-1/,
    );
    await record({ ...sale, entityId: "other", interestSales: [OWNER] });
    await record({ brokerSales: [], interestSales: [OWNER], unrelatedSaleKeys: [saleKey] });
    expect(valueOf(correctBasisKeyOf(saleKey))).toBeNull();
    expect(valueOf(saleKey)).toMatchObject({ proceeds: 34000, costBasis: 45000 });
    expect(valueOf("account.k1-interests.trades.k1-other-1")).toMatchObject(OWNER);
    expect(valueOf(LOT)).toMatchObject(OWNER);
  });

  it.each(["broker", "owner"])(
    "correcting the %s's part preserves the other part",
    async (which) => {
      const [saleKey] = await broker([{ ...BROKER, proceeds: 20000, costBasis: 27000 }]);
      const privatePart = { ...OWNER, proceeds: 14000, costBasis: 8000 };
      await record({
        ...sale,
        interestSales: [{ ...privatePart, costBasis: which === "owner" ? 7000 : 8000 }],
        brokerSales: [{ saleKey, taxBasis: which === "broker" ? 11000 : 12000 }],
      });
      const result = await record(
        which === "owner"
          ? { interestSales: [privatePart] }
          : { brokerSales: [{ saleKey, taxBasis: 12000 }] },
      );
      expect(result.holding).toMatchObject({
        gainOnDisposition: 14000,
        dispositionSaleKeys: [LOT, saleKey],
      });
      expect(valueOf(LOT)).toMatchObject(privatePart);
      expect(valueOf(correctBasisKeyOf(saleKey))).toBe(12000);
      // 108,410 ordinary + 2,100 capital gains + 1,980 Medicare + 247 NIIT.
      expect(await lines()).toEqual({ gain: 14000, agi: 426500, tax: 112737 });
    },
  );
});
