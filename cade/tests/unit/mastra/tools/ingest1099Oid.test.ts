import { RequestContext } from "@mastra/core/request-context";
import {
  makeChildInvestmentIncomeFactKey,
  makeDependentFactKey,
  makeOidFactKey,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TaxFact } from "../../../../src/mastra/db/taxFacts";
import type { CadeRequestContext } from "../../../../src/mastra/server/requestContext";
import { ingest1099Int } from "../../../../src/mastra/tools/ingest/ingest1099Forms";
import { ingest1099Oid } from "../../../../src/mastra/tools/ingest/ingest1099Oid";

/* An in-memory tax_facts table: the last row of a key wins. */
const store = new Map<string, TaxFactRow>();
const keep = (fact: TaxFact) =>
  void store.set(fact.key, { ...fact, sourceNote: null, createdAt: "" });

vi.mock("../../../../src/mastra/db/taxFacts", () => ({
  recordFact: async (_scope: unknown, fact: TaxFact) => keep(fact),
  recordFacts: async (_scope: unknown, facts: TaxFact[]) => facts.forEach(keep),
  listFacts: async () => [...store.values()],
  listFactsByKeys: async (_scope: unknown, _year: number, keys: string[]) =>
    keys.flatMap((key) => store.get(key) ?? []),
}));

vi.mock("../../../../src/mastra/tools/core/userContext", () => ({
  requireUserContext: async () => ({
    scope: { userId: "u", filingId: "f" },
    userId: "u",
    filingId: "f",
  }),
}));

const context = {
  requestContext: new RequestContext<CadeRequestContext>([
    ["userId", "u"],
    ["userEmail", "u@example.test"],
  ]),
};
const payer = { name: "Granite Peak Brokerage", tin: "00-0000441" };

type Execute = {
  execute: (
    input: unknown,
    context: unknown,
  ) => Promise<{ factKeys: string[]; replaced: string[]; boxesNotOnChildFact?: string[] }>;
};
const run = (tool: unknown, input: object) =>
  (tool as Execute).execute({ year: 2025, payer, accountSlug: "granite", ...input }, context);
const ingest = (...bonds: object[]) => run(ingest1099Oid, { bonds });

const NOTE = { description: "Alder Rail 2% 2031", cusip: "00077ALD1", box1: 1260, box2: 450 };
const key = (bond: string) => makeOidFactKey("granite", bond);

beforeEach(() => store.clear());

describe("ingest-1099-oid", () => {
  it("records one fact for each bond, with the payer and the boxes as printed", async () => {
    const tips = { description: "TIPS 0.125% 2032", box8: -38.2 };
    const { factKeys, replaced } = await ingest({ ...NOTE, box6: 84 }, tips);
    expect(factKeys).toEqual([key("00077ald1"), key("tips-0-125-2032")]);
    expect(replaced).toEqual([]);
    expect(store.get(key("00077ald1"))).toMatchObject({
      category: "investment_income",
      value: { payerName: payer.name, payerTin: payer.tin, ...NOTE, box6: 84 },
    });
    expect(store.get(key("tips-0-125-2032"))?.value).toMatchObject({ box8: -38.2 });
  });

  it("keeps two lots of one bond, and the same call read again adds nothing", async () => {
    const lots = [NOTE, { ...NOTE, box1: 300 }];
    const { factKeys } = await ingest(...lots);
    expect(factKeys).toEqual([key("00077ald1"), key("00077ald1-2")]);
    expect((await ingest(...lots)).replaced).toEqual([]);
    expect(store.size).toBe(2);
  });

  it("names a bond that a later call replaces with other amounts", async () => {
    await ingest(NOTE);
    expect((await ingest({ ...NOTE, box1: 300 })).replaced).toEqual([key("00077ald1")]);
  });

  it("refuses a row that is not one bond's form, and records nothing", async () => {
    const totals = { description: "Total", box1: 1260, box8: 2914.5 };
    await expect(ingest(NOTE, totals)).rejects.toThrow(/Total: .*not the statement's totals/);
    await expect(ingest({ description: "Bond", box2: 75 })).rejects.toThrow(/pass 0/);
    await expect(ingest({ ...NOTE, box6: 1300 })).rejects.toThrow(/more than its OID/);
    expect(store.size).toBe(0);
  });

  it("records a deflation adjustment with a box 6: the engine gives the reason it is a gap", async () => {
    await ingest({ description: "TIPS 0.125% 2032", box8: -40, box6: 12 });
    expect(store.get(key("tips-0-125-2032"))?.value).toMatchObject({ box8: -40, box6: 12 });
  });
});

describe("a child's 1099-OID", () => {
  const JUNE = "june-arlo";
  const childKey = makeChildInvestmentIncomeFactKey(JUNE);
  const ingestChild = (...bonds: object[]) => run(ingest1099Oid, { dependentSlug: JUNE, bonds });
  const TIPS = { description: "TIPS 0.125% 2032", box8: 90 };
  const CITY = { description: "Harlow Water zero 2040", box10: 5, box11: 200 };

  beforeEach(() => {
    const dependent = { key: makeDependentFactKey(JUNE), category: "dependents", value: {} };
    store.set(dependent.key, dependent as TaxFactRow);
  });

  it("adds each bond to the child's income, less box 6, and nothing to the parents'", async () => {
    const result = await ingestChild({ ...NOTE, box3: 20, box6: 84 }, TIPS, {
      ...CITY,
      privateActivityOid: 50,
    });
    expect(result).toMatchObject({ factKeys: [childKey], boxesNotOnChildFact: ["box3"] });
    expect(store.get(childKey)?.value).toEqual({
      taxableInterest: 1716,
      usObligationInterest: 90,
      taxExemptInterest: 200,
      privateActivityBondInterest: 50,
    });
    expect([...store.values()].map((row) => row.category)).not.toContain("investment_income");
  });

  it("counts a form read twice once, and names one that a later call replaces", async () => {
    await run(ingest1099Int, { dependentSlug: JUNE, box1: 100 });
    await ingestChild(NOTE);
    expect((await ingestChild(NOTE)).replaced).toEqual([]);
    expect(store.get(childKey)?.value).toMatchObject({ taxableInterest: 1810 });
    expect((await ingestChild({ ...NOTE, box1: 300 })).replaced).toHaveLength(1);
    expect(store.get(childKey)?.value).toMatchObject({ taxableInterest: 850 });
  });

  it("asks for the private activity part of a tax-exempt bond before it records", async () => {
    await expect(ingestChild(TIPS, CITY)).rejects.toThrow(/privateActivityOid, 0 when none/);
    expect(store.has(childKey)).toBe(false);
  });

  it("takes a deflation adjustment off Treasury interest, and refuses one with none", async () => {
    const deflated = { ...TIPS, box8: -38.2 };
    await expect(ingestChild(deflated)).rejects.toThrow(/record it first/);
    await expect(ingestChild({ ...deflated, box6: 12 })).rejects.toThrow(/more than its OID/);
    await run(ingest1099Int, { dependentSlug: JUNE, box3: 100 });
    await ingestChild(deflated);
    expect(store.get(childKey)?.value).toMatchObject({ usObligationInterest: 61.8 });
  });
});
