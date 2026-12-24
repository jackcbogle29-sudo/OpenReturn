import { RequestContext } from "@mastra/core/request-context";
import {
  getEsppPurchases,
  makeEsppIncomeInW2FactKey,
  makeEsppPurchaseFactKey,
  makeEsppSalesFactKey,
  makeOtherSharesFactKey,
  makeTradeFactKey,
  readEsppSales,
  type EsppPurchaseFactValue,
} from "@openreturn/engine/facts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CadeRequestContext } from "../../../../src/mastra/server/requestContext";
import { brokerage1099Skill } from "../../../../src/mastra/skills/brokerage1099";
import { form3922Skill } from "../../../../src/mastra/skills/form3922";
import { recordEsppSales } from "../../../../src/mastra/tools/entities/recordEsppSales";
import { form3922Input, ingest3922 } from "../../../../src/mastra/tools/ingest/ingest3922";

/* Form 3922 and its sales, through the tools; the database is a list in memory. */
interface Row {
  key: string;
  category: string;
  value: unknown;
}
const { store } = vi.hoisted(() => ({ store: [] as Row[] }));

vi.mock("../../../../src/mastra/db/taxFacts", async (original) => ({
  newestFacts: (await original<typeof import("../../../../src/mastra/db/taxFacts")>()).newestFacts,
  recordFact: async (_scope: unknown, fact: Row) => void store.push(fact),
  recordPlannedFacts: async (_scope: unknown, plan: () => Promise<{ facts: Row[] }>) => {
    const planned = await plan();
    store.push(...planned.facts);
    return planned;
  },
  listFacts: async (_scope: unknown, { category }: { category: string }) =>
    store.filter((row) => row.category === category).reverse(),
  /* The newest row of each key. */
  listFactsByKeys: async (_scope: unknown, _year: number, keys: string[]) =>
    [...new Map(store.map((row) => [row.key, row])).values()].filter((row) =>
      keys.includes(row.key),
    ),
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
const run = <T>(tool: { execute?: unknown }, input: unknown) =>
  (tool.execute as (input: unknown, context: unknown) => Promise<T>)(input, context);

const FORM = {
  year: 2025,
  employer: { name: "Brightwater Instruments Inc.", tin: "00-0000421" },
  box1: "01/03/2023",
  box2: "6/30/2023",
  box3: 50,
  box4: 44,
  box5: 37.4025,
  box6: 400,
  box8: 42.5,
};
const PURCHASE = makeEsppPurchaseFactKey("brightwater-instruments-inc", "2023-06-30", "2023-01-03");
const TRADE = makeTradeFactKey("harborline", "s-1");

beforeEach(() => void store.splice(0));

describe("ingest-3922", () => {
  it("writes the boxes under a key of both dates, and names the answer the return needs", async () => {
    const result = await run(ingest3922, { ...FORM, sourceNote: "Form 3922" });
    expect(result).toEqual({ factKey: PURCHASE, salesKey: makeEsppSalesFactKey(PURCHASE) });
    const [purchase] = getEsppPurchases(store as never);
    expect(purchase).toMatchObject({ key: PURCHASE, employerSlug: "brightwater-instruments-inc" });
    expect(purchase!.form).toMatchObject({ box5: 37.4025, box6: 400, employerTin: "00-0000421" });
  });

  it("refuses a price at the grant under 85% of box 3: a box 8 left out, or passed as 0", async () => {
    const { box8: _left, ...without } = FORM;
    await expect(run(ingest3922, without)).rejects.toThrow("box 8 is blank and box 5 is under 85%");
    await expect(run(ingest3922, { ...FORM, box8: 42.48 })).rejects.toThrow("box 8 is under 85%");
    expect(store).toEqual([]);
    expect(form3922Input.safeParse({ ...FORM, box8: 0 }).success).toBe(false);

    /* Box 8 to the cent, and a price fixed at the grant with box 8 blank. */
    await run(ingest3922, { ...FORM, box8: 42.49 });
    await run(ingest3922, { ...without, box3: 44, corrects: true });
    expect(getEsppPurchases(store as never)[1]!.form.box8).toBeUndefined();
  });

  it("keeps two spouses' purchases of one plan apart by their slugs", async () => {
    await run(ingest3922, { ...FORM, employerSlug: "brightwater-pat" });
    const spouses = { ...FORM, employerSlug: "brightwater.sam" };
    await expect(run(ingest3922, spouses)).rejects.toThrow(/already recorded.*anotherForm: true/);
    await run(ingest3922, { ...spouses, anotherForm: true });
    expect(getEsppPurchases(store as never).map((each) => each.employerSlug)).toEqual([
      "brightwater-pat",
      "brightwater-sam",
    ]);
  });

  it("replaces a form with other boxes only as a correction", async () => {
    await run(ingest3922, FORM);
    const other = { ...FORM, box6: 150 };
    await expect(run(ingest3922, other)).rejects.toThrow(
      /Different: box6\..*corrects: true.*employerSlug of its own.*box 6 of both added/,
    );
    const { note } = await run<{ note?: string }>(ingest3922, { ...other, corrects: true });
    expect(note).toMatch(/^Replaced the form/);
    expect(getEsppPurchases(store.slice(-1) as never)[0]!.form.box6).toBe(150);
  });

  it("names an earlier form that looks like the same purchase, until it is taken back", async () => {
    const alike = async (changes: object) =>
      (await run<{ maybeSamePurchase?: string }>(ingest3922, { ...FORM, ...changes }))
        .maybeSamePurchase;
    expect(await alike({})).toBeUndefined();
    /* The same boxes again, and another purchase: another day, price and number of shares. */
    expect(await alike({})).toBeUndefined();
    expect(await alike({ box2: "12/31/2023", box5: 39, box6: 150 })).toBeUndefined();

    expect(await alike({ box1: "01/08/2023" })).toContain(PURCHASE);
    expect(await alike({ employer: { name: "Brightwater Instruments" } })).toContain(PURCHASE);
    expect(await alike({ box2: "06/03/2023" })).toContain(PURCHASE);
    expect(await alike({ box1: "01/08/2023", box6: 401, corrects: true })).toContain(PURCHASE);

    store.push({ key: PURCHASE, category: "other", value: null });
    expect(await alike({ box1: "01/08/2023", box6: 401 })).not.toContain(PURCHASE);
  });

  it("takes every box of the engine's fact, and refuses a date of another shape or on no calendar", () => {
    const boxes: Record<
      Exclude<keyof EsppPurchaseFactValue, "employerName" | "employerTin">,
      true
    > = {
      box1: true,
      box2: true,
      box3: true,
      box4: true,
      box5: true,
      box6: true,
      box7: true,
      box8: true,
    };
    expect(Object.keys(form3922Input.shape)).toEqual(expect.arrayContaining(Object.keys(boxes)));
    expect(form3922Input.safeParse(FORM).success).toBe(true);
    for (const box2 of ["June 30, 2023", "02/30/2023", "13/01/2023"]) {
      expect(form3922Input.safeParse({ ...FORM, box2 }).success, box2).toBe(false);
    }
  });
});

describe("record-espp-sales", () => {
  const answer = {
    year: 2025,
    purchaseKey: PURCHASE,
    sales: [{ tradeKey: TRADE, shares: 300 }],
    otherDisposition: false,
    sourceNote: "Verbal",
  };

  it("refuses a form or a sale that is not on file, and writes nothing", async () => {
    await run(ingest3922, FORM);
    await expect(run(recordEsppSales, answer)).rejects.toThrow(TRADE);
    await expect(run(recordEsppSales, { ...answer, purchaseKey: "nothing" })).rejects.toThrow(
      "nothing",
    );
    expect(store).toHaveLength(1);
    store.push({ key: PURCHASE, category: "other", value: null });
    const none = { ...answer, sales: [] };
    await expect(run(recordEsppSales, none)).rejects.toThrow(PURCHASE);
  });

  it("records the answer in the shape the engine reads", async () => {
    await run(ingest3922, FORM);
    store.push({ key: TRADE, category: "investment_income", value: {} });
    const { factKey } = await run<{ factKey: string }>(recordEsppSales, answer);
    expect(factKey).toBe(makeEsppSalesFactKey(PURCHASE));
    const row = store.find((each) => each.key === factKey);
    expect(row?.category).toBe("capital_gains");
    expect(readEsppSales(row?.value)).toEqual({
      sales: answer.sales,
      otherDisposition: false,
    });
  });
});

/* The engine waits for each of these keys; one that no skill names is a question Cade cannot ask. */
describe("the skills name every key a plan sale can wait for", () => {
  const { instructions, description } = form3922Skill.skill;

  it("form-3922", () => {
    for (const key of [
      makeEsppSalesFactKey(""),
      makeEsppIncomeInW2FactKey(""),
      makeOtherSharesFactKey(""),
      ".correct_basis",
    ]) {
      expect(instructions, key).toContain(key);
    }
    expect(description).toContain("espp.");
  });

  it("the 1099-B skill, for a stated correct basis with no Form 3922", () => {
    expect(brokerage1099Skill.skill.instructions).toContain(".correct_basis");
    expect(brokerage1099Skill.skill.instructions).toContain(makeOtherSharesFactKey(""));
    expect(brokerage1099Skill.skill.description).toContain(makeOtherSharesFactKey(""));
  });
});
