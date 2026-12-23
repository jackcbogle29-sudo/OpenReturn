import { RequestContext } from "@mastra/core/request-context";
import { makeOidFactKey, type TaxFactRow } from "@openreturn/engine/facts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TaxFact } from "../../../../src/mastra/db/taxFacts";
import type { CadeRequestContext } from "../../../../src/mastra/server/requestContext";
import { ingest1099Oid } from "../../../../src/mastra/tools/ingest/ingest1099Oid";

/* An in-memory tax_facts table: the last row of a key wins. */
const store = new Map<string, TaxFactRow>();

vi.mock("../../../../src/mastra/db/taxFacts", () => ({
  recordFact: async (_scope: unknown, fact: TaxFact) =>
    void store.set(fact.key, { ...fact, sourceNote: null, createdAt: "" }),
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
  ) => Promise<{ factKeys: string[]; replaced: string[] }>;
};
const ingest = (...bonds: object[]) =>
  (ingest1099Oid as unknown as Execute).execute(
    { year: 2025, payer, accountSlug: "granite", bonds },
    context,
  );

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
});
