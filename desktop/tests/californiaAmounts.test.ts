import { expect, it } from "vitest";
import {
  caCaliforniaAmountKey as amount,
  makeDividendFactKey,
  makeInterestFactKey,
  makeTradeFactKey,
  makeW2FactKey,
} from "../../engine/src/facts/index";
import { connectCade } from "../src/core/cade";
import { DocumentShelf } from "../src/core/documentShelf";
import { FilingStore } from "../src/core/filingStore";
import { createSqliteKernel } from "./support/sqliteKernel";

async function setup() {
  const kernel = await createSqliteKernel();
  await connectCade(kernel);
  const store = new FilingStore(kernel);
  const { id } = await store.createFiling(2025, "Part-year resident");
  const add = (
    key: string,
    value: unknown,
    category = "state_local_tax",
    filing = id,
    year = 2025,
  ) => store.recordFact(filing, year, { key, value, category, sourceNote: "Synthetic" });
  const history = async (key: string, filing = id) =>
    (await store.listFacts(filing)).filter((row) => row.key === key).map((row) => row.value);
  return { kernel, store, id, add, history };
}

const wages = amount("1a");
const interest = amount("2b");
const dividends = amount("3b");
const gains = amount("7a");
const w2 = makeW2FactKey("second");

it.each(["remove", "replace", "withdraw", "ledger"])(
  "%s takes back only the answer based on the removed W-2 and preserves its history",
  async (action) => {
    const { kernel, store, id, add, history } = await setup();
    const shelf = new DocumentShelf(kernel);
    const { document } = await shelf.addFile({
      profile: "you",
      filename: "wages.pdf",
      bytes: new TextEncoder().encode("Synthetic"),
    });
    const form = {
      toolName: "ingest-w2-structured",
      label: "W-2",
      issuer: "Second",
      taxYear: 2025,
      input: { box1: 20000 },
      problem: null,
    };
    await shelf.replaceReadings(document.id, [form]);
    const [reading] = await shelf.listReadings("you");
    const other = await store.createFiling(2025, "Estimate");
    const source = await add(w2, form.input, "wages");
    await shelf.linkFacts(reading, id, [source]);
    await shelf.linkFacts(reading, other.id, [await add(w2, form.input, "wages", other.id)]);
    await add(wages, 56000);
    await add(dividends, 800);
    await add(wages, 30000, "state_local_tax", other.id);
    if (action === "remove") await shelf.remove(document);
    if (action === "replace") await shelf.replaceReadings(document.id, [form]);
    if (action === "withdraw") await shelf.withdraw(reading, id);
    if (action === "ledger") await store.deleteFact(source);
    expect(await history(w2)).toEqual([]);
    expect(await history(wages)).toEqual([null, 56000]);
    expect(await history(dividends)).toEqual([800]);
    const both = action === "replace" || action === "remove";
    expect(await history(wages, other.id)).toEqual(both ? [null, 30000] : [30000]);
    await add(wages, 36000);
    expect(await history(wages)).toEqual([36000, null, 56000]);
  },
);

it("takes back a stated zero and both lines of one 1099-DIV, each only once", async () => {
  const { store, add, history } = await setup();
  const bank = await add(makeInterestFactKey("bank"), { box1: 400 }, "investment_income");
  const fund = await add(
    makeDividendFactKey("fund"),
    { box1a: 200, box2a: 150 },
    "investment_income",
  );
  const stock = await add(
    makeTradeFactKey("fund", "s1"),
    {
      tradeId: "s1",
      description: "Shares",
      quantity: 1,
      dateAcquired: "05/04/2016",
      dateSold: "10/15/2025",
      proceeds: 9000,
      costBasis: 5000,
    },
    "investment_income",
  );
  await add(interest, 0);
  await add(dividends, 200);
  await add(gains, 4150);
  await store.deleteFact(bank);
  expect(await history(interest)).toEqual([null, 0]);
  expect(await history(dividends)).toEqual([200]);
  expect(await history(gains)).toEqual([4150]);
  await store.deleteFact(fund);
  expect(await history(dividends)).toEqual([null, 200]);
  expect(await history(gains)).toEqual([null, 4150]);
  await add(gains, 4000);
  await store.deleteFact(stock);
  expect(await history(gains)).toEqual([null, 4000, null, 4150]);
});

it("compares the older amount revealed by deletion and ignores duplicate copies and old versions", async () => {
  const { store, add, history } = await setup();
  const oldest = await add(w2, { box1: 100 }, "wages");
  await add(w2, { box1: 500 }, "wages");
  const updated = await add(w2, { box1: 700 }, "wages");
  const copy = await add(w2, { box1: 700, box2: 30 }, "wages");
  await add(wages, 700);
  await store.deleteFact(oldest);
  await store.deleteFact(copy);
  expect(await history(wages)).toEqual([700]);
  await store.deleteFact(updated);
  expect(await history(wages)).toEqual([null, 700]);
});

it("writes nothing for a different year, an unanswered line or an already open answer", async () => {
  const { store, id, add, history } = await setup();
  await store.deleteFact(await add(w2, { box1: 100 }, "wages"));
  expect(await history(wages)).toEqual([]);
  await add(wages, 300);
  await store.deleteFact(await add(w2, { box1: 100 }, "wages", id, 2024));
  expect(await history(wages)).toEqual([300]);
  await add(wages, null);
  await store.deleteFact(await add(w2, { box1: 300 }, "wages"));
  expect(await history(wages)).toEqual([null, 300]);
});

it("keeps the document fact if saving the empty answer fails", async () => {
  const { kernel, store, add, history } = await setup();
  const source = await add(w2, { box1: 900 }, "wages");
  await add(wages, 900);
  await kernel.db.execute(
    "CREATE TRIGGER refuse BEFORE INSERT ON tax_facts BEGIN SELECT RAISE(ABORT, 'test failure'); END",
    [],
  );
  await expect(store.deleteFact(source)).rejects.toThrow(/test failure/);
  expect(await history(w2)).toEqual([{ box1: 900 }]);
  expect(await history(wages)).toEqual([900]);
});

it("keeps a withdrawn answer open after repeated ledger deletions until the filer answers", async () => {
  const { store, id, add, history } = await setup();
  const source = await add(w2, { box1: 20000 }, "wages");
  await add(wages, 36000);
  await add(wages, 56000);
  await store.deleteFact(source);
  for (let count = 0; count < 2; count++) {
    const [empty] = await store.listFacts(id);
    expect(empty.value).toBeNull();
    await store.deleteFact(empty.id);
    expect(await history(wages)).toEqual([null, 56000, 36000]);
    expect((await store.listFacts(id)).some((row) => row.id === empty.id)).toBe(false);
  }
  await add(wages, 36000);
  expect(await history(wages)).toEqual([36000, null, 56000, 36000]);
});

it("protects zero and false on any key, separately for each year and return", async () => {
  const { store, id, add, history } = await setup();
  const other = await store.createFiling(2025, "Estimate");
  const key = "other.answer";
  await add(key, 0, "other", id, 2024);
  await add(key, false, "other");
  await add(key, true, "other", other.id);
  for (const year of [2024, 2025]) {
    const empty = await store.recordFact(id, year, {
      key,
      category: "other",
      value: null,
      sourceNote: "Taken back: a source changed",
    });
    await store.deleteFact(empty);
  }
  for (const year of [2024, 2025]) {
    const rows = (await store.listFacts(id)).filter((row) => row.taxYear === year);
    expect(rows.map((row) => row.value)).toEqual([null, year === 2024 ? 0 : false]);
    expect(rows[0].category).toBe("other");
  }
  expect(await history(key, other.id)).toEqual([true]);
});

it("removes an unnecessary empty row and leaves later answers alone", async () => {
  const { store, id, add, history } = await setup();
  const withdraw = () =>
    store.recordFact(id, 2025, {
      key: wages,
      value: null,
      category: "state_local_tax",
      sourceNote: "Taken back: a source changed",
    });
  await store.deleteFact(await withdraw());
  expect(await history(wages)).toEqual([]);
  await add(wages, 56000);
  const empty = await withdraw();
  await add(wages, 36000);
  await store.deleteFact(empty);
  expect(await history(wages)).toEqual([36000, 56000]);
});
