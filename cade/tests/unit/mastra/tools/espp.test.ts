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
  recordFacts: async (_scope: unknown, facts: Row[]) => void store.push(...facts),
  listFacts: async (_scope: unknown, { category }: { category?: string }) =>
    store.filter((row) => category === undefined || row.category === category).reverse(),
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
    await run(ingest3922, { ...without, box3: 44, corrects: PURCHASE });
    expect(getEsppPurchases(store as never)[1]!.form.box8).toBeUndefined();
  });

  it("keeps two spouses' purchases of one plan apart, also two equal ones", async () => {
    const slugs = () => getEsppPurchases(store as never).map((each) => each.employerSlug);
    await run(ingest3922, { ...FORM, employerSlug: "brightwater-pat" });
    const spouses = { ...FORM, employerSlug: "brightwater.sam" };
    /* The same boxes are one form read twice until the call says that they are not. */
    const { note } = await run<{ note?: string }>(ingest3922, spouses);
    expect(note).toMatch(/^Already recorded .*brightwater-pat.*anotherForm: 2/);
    expect(new Set(slugs())).toEqual(new Set(["brightwater-pat"]));
    await run(ingest3922, { ...spouses, anotherForm: 2 });
    expect(slugs().at(-1)).toBe("brightwater-sam-2");
  });

  it("replaces a form with other boxes only as a correction", async () => {
    await run(ingest3922, FORM);
    const other = { ...FORM, box6: 150 };
    await expect(run(ingest3922, other)).rejects.toThrow(
      `Different: box6.\nIf this is one of these read again, or the original of a corrected one, leave it out. If it corrects or completes one, call again with that one's key: corrects: "${PURCHASE}"`,
    );
    const { note } = await run<{ note?: string }>(ingest3922, { ...other, corrects: PURCHASE });
    expect(note).toMatch(/^Replaced the form/);
    expect(getEsppPurchases(store.slice(-1) as never)[0]!.form.box6).toBe(150);
    /* Another purchase of that day goes under a key of its own. */
    const { factKey } = await run<{ factKey: string }>(ingest3922, { ...FORM, anotherForm: 2 });
    expect(getEsppPurchases(store as never).at(-1)!.key).toBe(factKey);
    expect(factKey).not.toBe(PURCHASE);
  });

  it("names an earlier form that looks like the same purchase, until it is taken back", async () => {
    const alike = async (changes: object) =>
      (await run<{ maybeSamePurchase?: string }>(ingest3922, { ...FORM, ...changes }))
        .maybeSamePurchase;
    expect(await alike({})).toBeUndefined();
    /* The same boxes again, and another purchase: another day, price and number of shares. */
    expect(await alike({})).toBeUndefined();
    expect(await alike({ box2: "12/31/2023", box5: 39, box6: 150 })).toBeUndefined();

    /* One digit of a date: the call itself is refused. */
    await expect(alike({ box1: "01/08/2023" })).rejects.toThrow(/Different: box1/);
    /* Another name and no number of the employer. */
    expect(await alike({ employer: { name: "Brightwater Instruments" } })).toContain(PURCHASE);
    expect(await alike({ box2: "06/03/2023" })).toContain(PURCHASE);
    const JUNE_3 = PURCHASE.replace("2023-06-30", "2023-06-03");
    expect(await alike({ box2: "06/03/2023", box7: undefined, corrects: JUNE_3 })).toContain(
      PURCHASE,
    );

    store.push({ key: PURCHASE, category: "other", value: null });
    const again = await alike({ box2: "06/03/2023", box7: undefined, corrects: JUNE_3 });
    expect(again).not.toContain(PURCHASE);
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

  /* June 2023: 300 shares at $44 less $37.4025. December 2024: 100 at $60 less $42.50, $1,750. */
  it("asks again what the W-2 holds when the employer's sales change, and only then", async () => {
    const W2_KEY = makeEsppIncomeInW2FactKey("brightwater-instruments-inc");
    const other = makeTradeFactKey("harborline", "s-2");
    const inW2 = (value: number) => store.push({ key: W2_KEY, category: "other", value });
    const w2Answer = () => store.filter((row) => row.key === W2_KEY).at(-1)!.value;
    const record = (change = {}) =>
      run<{ askAgain?: string[] }>(recordEsppSales, { ...answer, ...change });
    for (const key of [TRADE, other]) {
      store.push({ key, category: "investment_income", value: {} });
    }
    await run(ingest3922, FORM);
    expect(await record()).toEqual({ factKey: makeEsppSalesFactKey(PURCHASE) });
    inW2(1979.25);

    /* The same answer again, and a purchase of which nothing was sold. */
    const second = { ...FORM, box1: "07/01/2024", box2: "12/31/2024", box4: 60, box5: 42.5 };
    const { factKey: purchaseKey } = await run<{ factKey: string }>(ingest3922, second);
    expect((await record({ sourceNote: "Again" })).askAgain).toBeUndefined();
    expect((await record({ purchaseKey, sales: [] })).askAgain).toBeUndefined();
    expect(w2Answer()).toBe(1979.25);

    const sold = { purchaseKey, sales: [{ tradeKey: other, shares: 100 }] };
    expect((await record(sold)).askAgain).toEqual([W2_KEY]);
    expect(w2Answer()).toBeNull();
    expect((await record({ ...sold, sales: [] })).askAgain).toBeUndefined();

    /* An employer that reports one kind of sale and not the other: 0 was about the first ones. */
    inW2(0);
    expect((await record(sold)).askAgain).toEqual([W2_KEY]);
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
