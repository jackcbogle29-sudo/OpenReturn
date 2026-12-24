import { RequestContext } from "@mastra/core/request-context";
import {
  makeForm1099SFactKey,
  makeRealEstateSaleFactKey,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { loadScenario } from "@openreturn/engine/scenarios";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CadeRequestContext } from "../../../../src/mastra/server/requestContext";
import { saleIdOfForm } from "../../../../src/mastra/tools/entities/realEstateSaleIdentity";
import {
  form1099SFact,
  form1099SInput,
  ingest1099S,
  type Form1099SInput,
} from "../../../../src/mastra/tools/ingest/ingest1099S";
import { row } from "./realEstateSaleFixtures";

/* The database is a list in memory, the oldest row first. */
const { store } = vi.hoisted(() => ({ store: [] as TaxFactRow[] }));
const newest = (rows: TaxFactRow[]) => [...new Map(rows.map((each) => [each.key, each])).values()];
vi.mock("../../../../src/mastra/db/taxFacts", async (original) => ({
  newestFacts: (await original<typeof import("../../../../src/mastra/db/taxFacts")>()).newestFacts,
  listFacts: async () => [...store].reverse(),
  listFactsByKeys: async (_scope: unknown, _year: number, keys: string[]) =>
    newest(store).filter((each) => keys.includes(each.key)),
  recordPlannedFacts: async (_scope: unknown, plan: () => Promise<{ facts: TaxFactRow[] }>) => {
    const planned = await plan();
    store.push(...planned.facts);
    return planned;
  },
}));
vi.mock("../../../../src/mastra/tools/core/userContext", () => ({
  requireUserContext: async () => ({
    scope: { userId: "u", filingId: "f" },
    userId: "u",
    filingId: "f",
  }),
}));

/* What Cade reads from daerid's Form 1099-S. */
const LAKESHORE: Form1099SInput = {
  year: 2025,
  filer: { name: "Lakeshore Escrow Services LLC", tin: "00-0001123" },
  box1: "2025-07-18",
  box2: 1_520_000,
  box3: "4417 Fremont Ave N, Seattle, WA 98103",
};

describe("form1099SFact", () => {
  it("records the fact daerid's facts.ts holds", async () => {
    const scenario = await loadScenario("daerid");
    const { key, value } = form1099SFact(LAKESHORE);
    const expected = scenario.facts.find((fact) => fact.key === key);
    expect(expected?.category).toBe("other");
    expect(value).toEqual(expected?.value);
  });

  it("names the form by its filer, closing date and street, and its sale the same", () => {
    const { key } = form1099SFact(LAKESHORE);
    expect(key).toBe(
      makeForm1099SFactKey("lakeshore-escrow-services-llc", "2025-07-18-4417-fremont-ave-n"),
    );
    expect(makeRealEstateSaleFactKey(saleIdOfForm(key)).split(".")).toHaveLength(2);
    expect(form1099SFact({ ...LAKESHORE, box2: 1_521_000 }).key).toBe(key);
  });

  it("keeps the boxes that change the sale", () => {
    const boxes = { box4: true, box5: false, box6: 2350.4 };
    expect(form1099SFact({ ...LAKESHORE, ...boxes }).value).toMatchObject(boxes);
  });

  it("keeps whose form it is, when each spouse has one", () => {
    const { value } = form1099SFact({ ...LAKESHORE, transferor: "spouse" });
    expect(value.owner).toBe("spouse");
  });

  it("keys a form that prints no address by its date", () => {
    const { box3: _, ...noAddress } = LAKESHORE;
    expect(form1099SFact(noAddress).key).toBe(
      makeForm1099SFactKey("lakeshore-escrow-services-llc", "2025-07-18-property"),
    );
  });
});

const recorded = (input: Form1099SInput) => {
  const { key, value } = form1099SFact(input);
  return row("other", key, value);
};

describe("the key of a form", () => {
  const keyOf = (box3: string, more: Partial<Form1099SInput> = {}) =>
    form1099SFact({ ...LAKESHORE, box3, ...more }).key;

  it.each([
    ["500 Bay Street, Unit 5, Oakland, CA 94607", "500-bay-street-unit-5"],
    ["500 BAY STREET, UNIT 5, OAKLAND, CA", "500-bay-street-unit-5"],
    ["500 Bay Street, Unit 5, Oakland", "500-bay-street-unit-5-oakland"],
    ["Lot 4, Blk 2", "lot-4-blk-2"],
  ])("keeps the unit and the lot of %s", (box3, street) => {
    expect(keyOf(box3)).toMatch(new RegExp(`\\.1099s\\.2025-07-18-${street}$`));
  });

  it("makes one part of a slug with a dot", () => {
    expect(keyOf("Lot 4", { filerSlug: "first.american" }).split(".")).toHaveLength(4);
  });
});

describe("ingest-1099-s with a form on file", () => {
  const { key: KEY } = form1099SFact(LAKESHORE);
  const first = recorded(LAKESHORE);
  const context = {
    requestContext: new RequestContext<CadeRequestContext>([
      ["userId", "u"],
      ["userEmail", "u@example.test"],
    ]),
  };
  interface Result {
    factKey: string;
    saleId: string;
    salesTakenBack: string[];
    note?: string;
  }
  const ingest = (input: Form1099SInput) =>
    (ingest1099S.execute as unknown as (input: unknown, context: unknown) => Promise<Result>)(
      input,
      context,
    );
  const onFile = (...rows: TaxFactRow[]) => void store.splice(0, store.length, ...rows);
  const written = (from = 1) => store.slice(from).map(({ key, value }) => ({ key, value }));
  beforeEach(() => onFile(first));

  it("counts the same form once, and names the way for another one", async () => {
    const again = await ingest({ ...LAKESHORE, box3: "4417 FREMONT AVE N, SEATTLE WA 98103" });
    expect(again).toMatchObject({ factKey: KEY, saleId: saleIdOfForm(KEY), salesTakenBack: [] });
    expect(again.note).toMatch(/^Already recorded.*anotherForm: 2/);
    expect(written()).toEqual([{ key: KEY, value: first.value }]);
  });

  it("never takes the place of a form in silence", async () => {
    await expect(ingest({ ...LAKESHORE, box2: 600_000 })).rejects.toThrow(
      `Different: box2.\nIf this is one of these read again, or the original of a corrected one, leave it out. If it corrects or completes one, call again with that one's key: corrects: "${KEY}". If it is another form, call again with anotherForm: 2.`,
    );
    expect(written()).toEqual([]);
  });

  it("records both spouses' equal forms with no question", async () => {
    onFile(recorded({ ...LAKESHORE, transferor: "taxpayer" }));
    const { factKey, note } = await ingest({ ...LAKESHORE, transferor: "spouse" });
    expect(note).toBeUndefined();
    expect(factKey).toBe(`${KEY}-2`);
    expect(written()).toMatchObject([{ key: factKey, value: { owner: "spouse" } }]);
  });

  it("names the other spouse's form first, when the first one was read as the couple's", async () => {
    const half = { ...LAKESHORE, transferor: "spouse" } as const;
    await expect(ingest(half)).rejects.toThrow(
      /\nIf each spouse got a form, and the one on file is the other spouse's, this is another form: call again with anotherForm: 2\.\nIf this is one of these read again/,
    );
    expect(written()).toEqual([]);
    expect((await ingest({ ...half, anotherForm: 2 })).factKey).toBe(`${KEY}-2`);
  });

  it("records the form of another property that prints no other address on its own key", async () => {
    const other = { ...LAKESHORE, box2: 90_000, anotherForm: 2 };
    const { factKey } = await ingest(other);
    expect(factKey).toBe(`${KEY}-2`);
    expect(written().map((each) => each.key)).toEqual([factKey]);
    /* Its sale has an id of its own too. */
    expect(saleIdOfForm(factKey)).not.toBe(saleIdOfForm(KEY));
  });

  it("replaces a form with its corrected copy, under the key that its sale names", async () => {
    const address = { ...LAKESHORE, box2: 600_000, box3: "4419 Fremont Ave N", corrects: KEY };
    expect(await ingest(address)).toMatchObject({
      factKey: KEY,
      note: expect.stringMatching(/^Replaced the form recorded under .*Different: .*box2, box3/),
    });
    expect(written()).toMatchObject([{ key: KEY, value: { box2: 600_000 } }]);

    // The copy was already recorded as one more form, and a sale on it.
    const copy = recorded(address);
    const sale = row("capital_gains", makeRealEstateSaleFactKey("lot-10"), {
      form1099SKey: copy.key,
    });
    onFile(first, copy, sale);
    expect((await ingest(address)).salesTakenBack).toEqual(["lot-10"]);
    const gone = { value: { replacedBy: "nothing" } };
    expect(written(3)).toMatchObject([
      { key: KEY, value: { box2: 600_000 } },
      { key: sale.key, ...gone },
      { key: copy.key, ...gone },
    ]);
    // The other spouse's form with the same boxes is no copy.
    onFile(first, recorded({ ...address, transferor: "spouse" }));
    await ingest(address);
    expect(written(2)).toMatchObject([{ key: KEY }]);

    onFile(recorded({ ...LAKESHORE, box3: "Lot 4" }));
    await expect(ingest(address)).rejects.toThrow(/corrects takes the key of a recorded form/);
  });

  it("knows a form that was taken back, and puts it back only when the call says so", async () => {
    const reason = { ...row("other", KEY, { replacedBy: "nothing" }), sourceNote: "An LLC's" };
    onFile(first, reason);
    await expect(ingest(LAKESHORE)).rejects.toThrow(
      /taken off the return \(An LLC's\)\. Nothing was recorded\..*anotherForm: 2/,
    );
    await ingest({ ...LAKESHORE, anotherForm: 2 });
    expect(written(2)).toMatchObject([{ key: `${KEY}-2`, value: { box2: LAKESHORE.box2 } }]);
  });

  it("leaves the sale of a form that a corrected copy does not change", async () => {
    const sale = row("capital_gains", makeRealEstateSaleFactKey("lake-house"), {
      form1099SKey: KEY,
    });
    for (const mark of [{}, { corrected: true }]) {
      onFile(first, sale);
      const again = await ingest({ ...LAKESHORE, ...mark, corrects: KEY });
      expect(again.salesTakenBack).toEqual([]);
      expect(written(2).map(({ key }) => key)).toEqual([KEY]);
    }
  });

  it("takes back every sale recorded on the first copy: a rental's holds its price", async () => {
    const saleKeys = ["lake-house", "lot-10"].map(makeRealEstateSaleFactKey);
    const sales = saleKeys.map((key) => row("capital_gains", key, { form1099SKey: KEY }));
    const corrected = { ...LAKESHORE, corrects: KEY };
    onFile(first, ...sales);
    const copy = await ingest({ ...corrected, box2: 600_000 });
    expect(copy.salesTakenBack).toEqual(expect.arrayContaining(["lake-house", "lot-10"]));
    expect(written(4)).toEqual(
      expect.arrayContaining(saleKeys.map((key) => ({ key, value: { replacedBy: "nothing" } }))),
    );
    // A closing in another year: the first copy and its sales come off this return by hand.
    onFile(first, ...sales);
    const lastYear = { ...LAKESHORE, box1: "2024-12-31" };
    await expect(ingest({ ...lastYear, corrects: KEY })).rejects.toThrow(
      `then ${KEY} with take-back-real-estate-sale. Nothing was recorded.`,
    );
    await expect(ingest(lastYear)).rejects.toThrow(
      "goes on that year's return, not on the 2025 return. Nothing was recorded.",
    );
    expect(written(3)).toEqual([]);
  });
});

/* Two revisions of the form number the boxes differently, so each field names its box by the title. */
it("names each box by its title", () => {
  const boxes = Object.entries(form1099SInput.shape).filter(([name]) => name.startsWith("box"));
  expect(boxes).toHaveLength(6);
  for (const [name, { description }] of boxes) expect(description, name).not.toMatch(/box \d/i);
});
