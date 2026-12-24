import {
  correctBasisKeyOf,
  isK1HoldingFactKey,
  readAtRiskFacts,
  readK1Facts,
  readK1HoldingFacts,
  readStockBasisFacts,
} from "@openreturn/engine/facts";
import { loadScenario } from "@openreturn/engine/scenarios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { call, clearStore, decide, store, valueOf, written } from "./k1ToolStore";

/* Each call evaluates the return: on a busy machine the first one takes seconds. */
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
  "../../../../src/mastra/db/aiDecisions",
  async () => (await import("./k1ToolStore")).decisionsStub,
);
vi.mock(
  "../../../../src/mastra/db/assumptions",
  async () => (await import("./k1ToolStore")).assumptionsStub,
);

const { recordK1Holding } = await import("../../../../src/mastra/tools/entities/recordK1Holding");
const { recordK1HoldingInput } =
  await import("../../../../src/mastra/tools/entities/recordK1HoldingSchema");
const { loadAndEvaluateScenario } = await import("../../../../src/mastra/loadScenario");

const record = (entityId: string, answers: object) =>
  call(recordK1Holding, { year: 2025, entityId, ...answers });

const FUND = "k1.partnership.amador";
const BINDERY = "k1.s_corporation.bindery";
const HOLDING = "k1.holding.amador";

const putK1 = (key: string, value: object) =>
  store.facts.unshift({
    key,
    category: "k1",
    value: { entityName: "Amador Partners LP", entityEin: "00-0001066", ...value },
  } as never);

const putFund = (boxes: object[] = [{ box: "1", amount: 5000 }], more: object = {}) =>
  putK1(FUND, { form: "1065", boxes, ...more });

/* The Form 8949 lines and the pending facts of the return the store holds. */
async function evaluated() {
  decide({
    "decisions.scope.must_file_federal": true,
    "decisions.scope.filing_status": "single",
    "decisions.itemize_vs_standard": "standard",
  });
  const filing = { id: "filing-test", taxYear: 2025 };
  return loadAndEvaluateScenario({ userId: "owner-test", filingId: filing.id }, filing);
}

beforeEach(clearStore);

describe("record-k1-holding", () => {
  it("takes no tax of New Hampshire without its kind", () => {
    const paid = { state: "nh", taxPaid: 90, incomeTaxed: 1000 };
    const read = (entry: object) =>
      recordK1HoldingInput.safeParse({ year: 2025, entityId: "a", otherStateTaxes: [entry] });
    expect(read(paid).error?.message).toContain("ask which tax");
    expect(read({ ...paid, taxKind: "business_profits" }).data?.otherStateTaxes).toEqual([
      { ...paid, state: "NH", taxKind: "business_profits" },
    ]);
  });

  it.each(["gareth", "elaida"])("records the holding fact of scenario %s", async (name) => {
    const { facts } = await loadScenario(name);
    const [k1] = readK1Facts(facts).k1s;
    store.facts.push(facts.find((fact) => fact.key === k1.key)!);
    const holdingKey = facts.find((fact) => isK1HoldingFactKey(fact.key))!.key;
    const holding = readK1HoldingFacts(facts).holdings.get(holdingKey)!;
    const { owner, ...rest } = holding;
    const entityId = holdingKey.slice(holdingKey.lastIndexOf(".") + 1);
    // A later call keeps the earlier answers.
    await record(entityId, { owner });
    await record(entityId, rest);
    expect(readK1HoldingFacts(store.facts.slice(0, 1)).holdings.get(holdingKey)).toEqual(holding);
  });

  it("returns the next questions, with the owner's answers taken into account", async () => {
    putFund([{ box: "1", amount: -5000 }]);
    const first = await record("amador", { owner: "taxpayer", carriedLosses: {} });
    const records = (result: Record<string, unknown>) =>
      (result.openQuestions as Array<{ record: string }>).map((each) => each.record);
    expect(records(first)).toEqual([
      "record-k1-holding: materiallyParticipated",
      "record-k1-holding: allInvestmentAtRisk",
      "record-k1-holding: partnershipBasisAtStart",
      "record-k1-holding: capitalContributions",
    ]);
    const last = await record("amador", {
      materiallyParticipated: true,
      allInvestmentAtRisk: true,
      partnershipBasisAtStart: 9000,
      capitalContributions: 0,
    });
    expect(last).toMatchObject({ openQuestions: [], notHandled: [] });
  });

  it("refuses an entityId with no K-1", async () => {
    putFund();
    await expect(record("amador-fund", { owner: "taxpayer" })).rejects.toThrow(
      /No K-1 is recorded under the entityId 'amador-fund'/,
    );
    expect(written()).toHaveLength(1);
  });

  it("writes nothing when it is called for the questions alone", async () => {
    putFund();
    const { openQuestions } = await record("amador", {});
    expect(openQuestions).not.toEqual([]);
    expect(written()).toHaveLength(1);
  });

  it("adds a list of printed amounts", async () => {
    putFund();
    await record("amador", {
      californiaScheduleEAdjustment: [-400, 150],
      californiaCapitalGain: [],
      capitalContributions: 700,
    });
    expect(valueOf(HOLDING)).toEqual({
      californiaScheduleEAdjustment: -250,
      californiaCapitalGain: 0,
      capitalContributions: 700,
    });
  });

  it("records the Form 7203 answers and the amounts at risk as facts of their own", async () => {
    putK1(BINDERY, { form: "1120-S", boxes: [{ box: "1", amount: -5000 }] });
    const loans = [{ kind: "formal_note", balanceAtStart: 5000, debtBasisAtStart: 5000 }];
    await record("bindery", { stockBasis: { loans, adjustments: { creditRecapture: 10 } } });
    await record("bindery", { stockBasis: { adjustments: { businessCreditReduction: 20 } } });
    await record("bindery", {
      atRisk: { adjustedBasisAtStart: 9000, increases: [100, 50], decreases: 0 },
    });
    expect(valueOf(`stock_basis.${BINDERY}`)).toEqual({
      loans,
      adjustments: { creditRecapture: 10, businessCreditReduction: 20 },
    });
    expect(readStockBasisFacts(store.facts).malformedKeys).toEqual([]);
    expect(valueOf(`at_risk.${BINDERY}`)).toEqual({
      simplified: { adjustedBasisAtStart: 9000, increases: 150, decreases: 0 },
    });
    expect(readAtRiskFacts(store.facts).amounts.size).toBe(1);
    expect(valueOf("k1.holding.bindery")).toBeUndefined();
  });
});

describe("the sale of an interest with no Form 1099-B", () => {
  const LOT_1 = "account.k1-interests.trades.k1-amador-1";
  const LOT_2 = "account.k1-interests.trades.k1-amador-2";
  const long = {
    dateAcquired: "05/01/2018",
    dateSold: "11/14/2025",
    proceeds: 9000,
    costBasis: 4000,
  };
  const short = {
    dateAcquired: "02/01/2025",
    dateSold: "11/14/2025",
    proceeds: 1000,
    costBasis: 1500,
  };

  const sell = (interestSales: object[]) =>
    record("amador", {
      owner: "taxpayer",
      materiallyParticipated: true,
      carriedLosses: {},
      /* With the 5,000 in box 1: the 5,500 of the two purchases. */
      partnershipBasisAtStart: 500,
      capitalContributions: 0,
      disposedOfEntirely: true,
      paidOverTime: false,
      interestSales,
    });

  it("puts each purchase on Form 8949 and figures the gain", async () => {
    putFund(undefined, { finalK1: true });
    const result = await sell([long, short]);
    expect(result).toMatchObject({ openQuestions: [], notHandled: [] });
    expect(valueOf(HOLDING)).toMatchObject({
      gainOnDisposition: 4500,
      dispositionSaleKeys: [LOT_1, LOT_2],
    });
    const { filingInfo, forms } = await evaluated();
    expect(filingInfo.passThroughEntities?.[0].dispositionSaleGain).toBe(4500);
    const lines = forms.get("schedule-d")!.fields;
    const line = (id: string) =>
      lines.find((field) => field.fieldId === `schedule-d.0.line.${id}_gain_loss`);
    expect(line("3")?.result).toMatchObject({ ok: true, value: -500 });
    expect(line("10")?.result).toMatchObject({ ok: true, value: 5000 });
  });

  it("takes back a purchase that a correction no longer has, and the whole sale", async () => {
    putFund(undefined, { finalK1: true });
    await sell([long, short]);
    await sell([long]);
    expect(valueOf(HOLDING)).toMatchObject({
      gainOnDisposition: 5000,
      dispositionSaleKeys: [LOT_1],
    });
    expect(valueOf(LOT_2)).toBeNull();
    await record("amador", { disposedOfEntirely: false });
    expect(valueOf(LOT_1)).toBeNull();
    expect(valueOf(HOLDING)).not.toHaveProperty("gainOnDisposition", 5000);
    const { forms } = await evaluated();
    expect(forms.get("form-8949")?.mustFile).not.toMatchObject({ value: true });
  });

  it("records the sale of a part of the stock without a gain on the holding", async () => {
    putK1(BINDERY, {
      form: "1120-S",
      sharesAtStart: 100,
      sharesAtEnd: 60,
      boxes: [{ box: "1", amount: 100 }],
    });
    const partialDisposal = { date: "2025-11-14", basisAtStart: 4000, distributions: 0 };
    await record("bindery", { partialDisposal, interestSales: [{ ...long, shares: 40 }] });
    // The K-1 names the sale, so that its basis is compared with Form 7203's.
    expect(valueOf("k1.holding.bindery")).toEqual({
      partialDisposal,
      gainOnDisposition: 5000,
      dispositionSaleKeys: ["account.k1-interests.trades.k1-bindery-1"],
    });
    expect(valueOf("account.k1-interests.trades.k1-bindery-1")).toMatchObject({
      description: "Stock of Amador Partners LP",
      quantity: 40,
    });
  });

  it("asks which basis is right when the K-1 gives another one", async () => {
    putFund(undefined, { finalK1: true });
    const { openQuestions } = await sell([long]);
    expect(openQuestions).toEqual([
      expect.objectContaining({
        question: expect.stringContaining("a tax basis of $4,000"),
        record: expect.stringMatching(/^record-k1-holding: interestSales or brokerSales/),
      }),
    ]);
  });

  /* A broker's row: units bought for 45,000 and sold for 34,000. */
  const UNITS = "account.apex.trades.amador-units";
  const putBrokerSale = (box: string, more: object = {}) => {
    const value = { tradeId: "amador-units", proceeds: 34000, costBasis: 45000, ...more };
    store.facts.unshift({ key: UNITS, category: "investment_income", value } as never);
    decide({ "decisions.trade.amador-units.form_8949_box": box });
  };
  const brokerSales = [{ saleKey: UNITS, taxBasis: 20000 }];

  it("puts the owner's tax basis on a sale that a Form 1099-B reported", async () => {
    putFund();
    await expect(record("amador", { disposedOfEntirely: true, brokerSales })).rejects.toThrow(
      /no sale is recorded under this key/,
    );
    putBrokerSale("partII.boxD");
    await record("amador", { disposedOfEntirely: true, brokerSales });
    expect(valueOf(HOLDING)).toMatchObject({
      gainOnDisposition: 14000,
      dispositionSaleKeys: [UNITS],
    });
    /* The sale stays as the form prints it: Form 8949 corrects it (engine, 8949/correctBasis.ts). */
    expect(valueOf(UNITS)).toEqual({ tradeId: "amador-units", proceeds: 34000, costBasis: 45000 });
    expect(valueOf(correctBasisKeyOf(UNITS))).toBe(20000);
    await record("amador", { brokerSales: [{ saleKey: UNITS, taxBasis: 45000 }] });
    expect(valueOf(correctBasisKeyOf(UNITS))).toBe(45000);
    expect(valueOf(HOLDING)).toMatchObject({ gainOnDisposition: -11000 });
  });

  it("takes the tax basis of a sale whose form shows none, or was corrected before", async () => {
    putFund();
    putBrokerSale("partII.boxE", { costBasis: undefined });
    await record("amador", { disposedOfEntirely: true, brokerSales });
    expect(valueOf(HOLDING)).toMatchObject({ gainOnDisposition: 14000 });
    putBrokerSale("partII.boxD", { adjustmentCode: "B", adjustmentAmount: 1000 });
    await record("amador", { brokerSales });
    expect(valueOf(HOLDING)).toMatchObject({ gainOnDisposition: 14000 });
  });

  it("refuses to combine the tax basis with another adjustment of the broker's", async () => {
    putFund();
    putBrokerSale("partII.boxD", { adjustmentCode: "W", adjustmentAmount: 300 });
    await expect(record("amador", { disposedOfEntirely: true, brokerSales })).rejects.toThrow(
      /code W.*Nothing was recorded/,
    );
    expect(valueOf(HOLDING)).toBeUndefined();
  });

  it("gives way to a Form 1099-B that comes later for the same sale", async () => {
    putFund(undefined, { finalK1: true });
    await sell([long]);
    putBrokerSale("partII.boxD");
    await record("amador", { brokerSales });
    expect(valueOf(LOT_1)).toBeNull();
    expect(valueOf(HOLDING)).toMatchObject({
      gainOnDisposition: 14000,
      dispositionSaleKeys: [UNITS],
    });
  });

  it("refuses a sale with no word on how much was sold, and a date outside the year", async () => {
    putFund();
    await expect(record("amador", { interestSales: [long] })).rejects.toThrow(/disposedOfEntirely/);
    await expect(sell([{ ...long, dateSold: "11/14/2024" }])).rejects.toThrow(/sale in 2025/);
    await expect(sell([{ ...long, dateAcquired: "12/01/2025" }])).rejects.toThrow(/sale in 2025/);
    expect(written()).toHaveLength(1);
  });
});
