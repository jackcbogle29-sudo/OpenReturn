/*
 * Which K-1 a call is about: a second one from the same entity, the same one
 * corrected or amended, or a statement that completes it. Each case runs the
 * tools and the engine, and checks the line that a wrong answer would change.
 */

import type { EvaluatedScenario } from "@openreturn/engine";
import { K1_CATEGORY } from "@openreturn/engine/facts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { call, clearStore, decide, store, valueOf } from "./k1ToolStore";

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

const { ingestScheduleK1 } = await import("../../../../src/mastra/tools/ingest/ingestScheduleK1");
const { recordK1Holding } = await import("../../../../src/mastra/tools/entities/recordK1Holding");
const { loadAndEvaluateScenario } = await import("../../../../src/mastra/loadScenario");

const ingest = (input: object) => call(ingestScheduleK1, { year: 2025, ...input });
const answer = (input: object) => call(recordK1Holding, { year: 2025, ...input });

async function line(id: string): Promise<unknown> {
  const scenario: EvaluatedScenario = await loadAndEvaluateScenario(
    { userId: "owner-test", filingId: "filing-test" },
    { id: "filing-test", taxYear: 2025 },
  );
  const field = scenario.forms
    .get("form-1040")
    ?.fields.find((each) => each.fieldId === `form-1040.line.${id}`);
  return field?.result.ok ? field.result.value : undefined;
}

/* The K-1s that count: the newest row of each key, in the K-1 category. */
const recordedK1s = () => {
  const newest = new Map([...store.facts].reverse().map((fact) => [fact.key, fact]));
  return [...newest.values()]
    .filter(({ category, key }) => category === K1_CATEGORY && !key.includes("holding"))
    .map(({ key }) => key);
};

const partnership = { partnerType: "limited" };
const family = {
  form: "1065",
  entityName: "Smithson Family Partners, LP",
  entityEin: "00-4445556",
};
const his = { ...family, partnership, boxes: [{ box: "5", amount: 12000 }] };
const hers = { ...family, partnership, boxes: [{ box: "5", amount: 24000 }] };
const HIS_KEY = "k1.partnership.smithson-family-partners-lp";

const trust = {
  form: "1041",
  entityName: "Ash Family Trust",
  entityEin: "00-7778880",
  boxes: [
    { box: "1", amount: 12000 },
    { box: "4a", amount: 9000 },
  ],
};
/* The same trust's name as another year's preparer prints it. */
const amended = {
  ...trust,
  entityName: "The Ash Family Trust dtd 3/1/2010",
  amendedK1: true,
  boxes: [{ box: "1", amount: 11000 }],
};

beforeEach(() => {
  clearStore();
  decide({
    "decisions.scope.filing_status": "married_filing_jointly",
    "decisions.scope.must_file_federal": true,
    "decisions.scope.must_file_ca_540": false,
    "decisions.itemize_vs_standard": "standard",
  });
});

describe("two K-1s from one entity", () => {
  it("adds both spouses' amounts, each under an id of its own", async () => {
    await ingest(his);
    await expect(ingest(hers)).rejects.toThrow(/Nothing was recorded.*anotherForm: 2/s);
    expect(recordedK1s()).toEqual([HIS_KEY]);

    const second = await ingest({ ...hers, anotherForm: 2, entityId: "smithson-spouse" });
    expect(second).toMatchObject({ entityId: "smithson-spouse-2" });
    expect(second.note).toBeUndefined();
    await answer({ entityId: "smithson-family-partners-lp", owner: "taxpayer" });
    await answer({ entityId: second.entityId, owner: "spouse" });
    expect(await line("2b")).toBe(36000);
  });

  it("keeps both when the numbers are the same", async () => {
    await ingest(his);
    const same = await ingest(his);
    expect(same.note).toMatch(/^Already recorded/);
    await ingest({ ...his, anotherForm: 2, entityId: "smithson-2" });
    expect(recordedK1s()).toHaveLength(2);
  });

  it("asks which it is when a new id comes with the EIN of a recorded K-1", async () => {
    await ingest(his);
    const other = { ...hers, entityId: "smithson-2", entityName: "Smithson Partners" };
    await expect(ingest(other)).rejects.toThrow(
      /already recorded.*k1\.partnership\.smithson-family-partners-lp .*ask the user/s,
    );
    expect(recordedK1s()).toEqual([HIS_KEY]);
  });

  it("names both with their owner when either could be the one that a third corrects", async () => {
    await ingest(his);
    const { factKey, entityId } = await ingest({ ...hers, anotherForm: 2 });
    await answer({ entityId: "smithson-family-partners-lp", owner: "taxpayer" });
    await answer({ entityId, owner: "spouse" });
    const amendedHers = { ...hers, amendedK1: true, boxes: [{ box: "5", amount: 30000 }] };
    const both = new RegExp(
      `${HIS_KEY} \\(.*the taxpayer's; .*${factKey} \\(.*the spouse's; `,
      "s",
    );
    const names = [family.entityName, "SMITHSON FAMILY PARTNERS"];
    for (const entityName of names) {
      const error = await ingest({ ...amendedHers, entityName }).catch((each: Error) => each);
      expect((error as Error).message.split("\n").sort().join("\n")).toMatch(both);
    }
    /* A box read wrong, with no word of whose K-1 it is on. */
    const change = { ...hers, boxes: [{ box: "5", amount: 25000 }], onlyChanges: true };
    await expect(ingest(change)).rejects.toThrow(
      /2 K-1s .*'smithson-family-partners-lp(-2)?', the (taxpayer|spouse)'s; .*Pass the entityId/,
    );
    await ingest({ ...change, entityId });
    await ingest({ ...amendedHers, corrects: factKey });
    expect(await line("2b")).toBe(42000);
    /* With hers alone on file, the printed name gives an id that no K-1 has. */
    await answer({ entityId: "smithson-family-partners-lp", notOnReturn: "Not ours" });
    await expect(ingest(change)).rejects.toThrow(
      /On file from this EIN: entityId '\S+-2', the spouse's/,
    );
  });

  it("gives a second K-1 an id that no K-1 has, whatever form it is for", async () => {
    await ingest(his);
    const shares = {
      ...family,
      form: "1120-S",
      sCorporation: { allocationPercent: 50 },
      boxes: [{ box: "4", amount: 500 }],
      anotherForm: 2,
    };
    const { entityId } = await ingest(shares);
    expect(entityId).toBe("smithson-family-partners-lp-2");
  });

  it("takes a K-1 with another EIN or none as another entity's", async () => {
    await ingest(his);
    await ingest({ ...hers, entityName: "Rowan Fund LP", entityEin: "00-4445557" });
    await ingest({ ...hers, entityName: "Birch Fund LP", entityEin: "applied for" });
    await ingest({ ...hers, entityName: "Cedar Fund LP", entityEin: "applied for" });
    expect(recordedK1s()).toHaveLength(4);
  });
});

describe("an amended K-1", () => {
  it("takes the place of the first one, whatever name it prints", async () => {
    await ingest(trust);
    const corrects = "k1.trust.ash-family-trust";
    await expect(ingest(amended)).rejects.toThrow(`corrects: "${corrects}"`);
    const { note, entityId } = await ingest({ ...amended, corrects });
    expect(entityId).toBe("ash-family-trust");
    expect(note).toMatch(/^Replaced the form/);
    await answer({ entityId: "ash-family-trust", owner: "taxpayer" });
    expect(await line("2b")).toBe(11000);
    /* Box 4a is not on it any more. */
    expect(await line("7a")).toBeUndefined();
  });

  it("is refused as a change of single boxes: an old box would stay", async () => {
    await ingest(trust);
    const change = { ...amended, entityId: "ash-family-trust", onlyChanges: true };
    await expect(ingest(change)).rejects.toThrow(/whole new K-1.*Nothing was recorded/s);
    expect(valueOf("k1.trust.ash-family-trust")).toMatchObject({ boxes: trust.boxes });
  });

  it("still takes a statement that comes later", async () => {
    await ingest(amended);
    const { amendedK1: _, ...names } = amended;
    const boxes = [{ box: "11", code: "B", amount: 300, kind: "other" }];
    const { entityId } = await ingest({ ...names, onlyChanges: true, boxes });
    expect(valueOf(`k1.trust.${entityId}`)).toMatchObject({
      amendedK1: true,
      boxes: [...amended.boxes, ...boxes],
    });
  });
});

describe("a K-1 recorded for the wrong form", () => {
  it("comes off the return when the correction has the right one", async () => {
    await ingest(his);
    const asShareholder = {
      ...family,
      form: "1120-S",
      sCorporation: { allocationPercent: 50 },
      boxes: [{ box: "4", amount: 12000 }],
    };
    await expect(ingest(asShareholder)).rejects.toThrow(`corrects: "${HIS_KEY}"`);
    await ingest({ ...asShareholder, corrects: HIS_KEY });
    expect(recordedK1s()).toEqual(["k1.s_corporation.smithson-family-partners-lp"]);
    await answer({ entityId: "smithson-family-partners-lp", owner: "taxpayer" });
    expect(await line("2b")).toBe(12000);
  });
});

/*
 * All units of a publicly traded partnership, bought for 45,000 and sold through
 * a broker for 34,000. Basis: 21,500 on January 1 less this year's loss of 1,500
 * = 20,000, so the gain is 14,000, and the sale releases both losses:
 * 420,000 + 14,000 - 1,500 - 6,000 = 426,500. With the broker's basis it was a
 * loss of 11,000.
 */
describe("a broker's sale of a partnership interest", () => {
  it("is figured with the owner's tax basis", async () => {
    const units = "account.apex.trades.plt-2025-06-30";
    const put = (key: string, category: string, value: object) =>
      store.facts.unshift({ key, category, value } as never);
    put("employer.acme", "wages", {
      owner: "taxpayer",
      employerName: "Acme",
      employerEin: "00-0004101",
      box1: 420000,
    });
    put(units, "investment_income", {
      tradeId: "plt-2025-06-30",
      description: "PIPELINE LP",
      dateAcquired: "03/01/20",
      dateSold: "06/30/25",
      quantity: 100,
      proceeds: 34000,
      costBasis: 45000,
    });
    decide({
      "decisions.scope.filing_status": "single",
      "decisions.trade.plt-2025-06-30.form_8949_box": "partII.boxE",
    });
    const { entityId } = await ingest({
      form: "1065",
      entityName: "Pipeline LP",
      entityEin: "00-4445558",
      finalK1: true,
      partnership: { ...partnership, publiclyTraded: true },
      boxes: [{ box: "1", amount: -1500 }],
    });
    const { openQuestions, notHandled } = await answer({
      entityId,
      owner: "taxpayer",
      materiallyParticipated: false,
      allInvestmentAtRisk: true,
      partnershipBasisAtStart: 21500,
      capitalContributions: 0,
      carriedLosses: { passive: 6000 },
      disposedOfEntirely: true,
      brokerSales: [{ saleKey: units, taxBasis: 20000 }],
    });
    expect({ openQuestions, notHandled }).toEqual({ openQuestions: [], notHandled: [] });
    expect(await line("7a")).toBe(14000);
    expect(await line("11a")).toBe(426500);
  });
});
