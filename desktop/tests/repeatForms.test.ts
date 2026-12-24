/*
 * Two papers of one company on the document shelf: copies of one form, a form
 * and its corrected one, two forms that look alike. Nobody there speaks a
 * tool's language, so what code cannot tell comes back as a question with
 * answers to press. The shelf removes a document with the facts that its
 * reading wrote, so each copy has to write its own.
 */
import { describe, expect, it } from "vitest";
import { connectCade } from "../src/core/cade";
import { recordReadingsInFiling, type ReadingQuestion } from "../src/core/documentAnalysis";
import { DocumentShelf, type ShelfDocument, type ShelfReading } from "../src/core/documentShelf";
import { FilingStore } from "../src/core/filingStore";
import { createSqliteKernel } from "./support/sqliteKernel";

async function openShelf() {
  const kernel = await createSqliteKernel();
  await connectCade(kernel);
  const store = new FilingStore(kernel);
  const filing = await store.createFiling(2025, "2025 Return");
  const shelf = new DocumentShelf(kernel);
  const documents = new Map<string, ShelfDocument>();
  const use = async (readings: ShelfReading[]) => {
    /* Two writes in one millisecond have no newest. */
    await new Promise((resolve) => setTimeout(resolve, 2));
    const filenameOf = (id: string) =>
      [...documents].find(([, document]) => document.id === id)?.[0] ?? id;
    return recordReadingsInFiling({ shelf, store, filing, readings, filenameOf });
  };
  /* A file with these forms, added to the return. */
  const add = async (filename: string, ...forms: [toolName: string, input: object][]) => {
    const bytes = new TextEncoder().encode(filename);
    const { document } = await shelf.addFile({ profile: "you", filename, bytes });
    documents.set(filename, document);
    await shelf.replaceReadings(
      document.id,
      forms.map(([toolName, input]) => ({
        toolName,
        label: toolName,
        issuer: "",
        taxYear: 2025,
        input: { year: 2025, ...input },
        problem: null,
      })),
    );
    const readings = await shelf.listReadings("you");
    return use(readings.filter(({ documentId }) => documentId === document.id));
  };
  /* As DocumentsView records an answer that was pressed. */
  const press = ({ reading, answers }: ReadingQuestion, label: string) => {
    const { input } = answers.find((each) => each.label === label)!;
    return use([{ ...reading, input: { ...reading.input, ...input } }]);
  };
  const remove = (filename: string) => shelf.remove(documents.get(filename)!);
  /* What counts: the newest value of each key. */
  const facts = async (): Promise<Record<string, unknown>> => {
    const newestFirst = await store.listFacts(filing.id);
    return Object.fromEntries([...newestFirst].reverse().map(({ key, value }) => [key, value]));
  };
  const box = async (name: string) =>
    Object.values(await facts()).map((value) => (value as Record<string, unknown>)[name]);
  return { add, press, remove, facts, box };
}

const W2 = {
  employer: { name: "Example Bakery", ein: "00-0000003" },
  employee: { firstName: "Sam", lastName: "Example", ssn: "000-00-0001" },
  box1: 52000,
  box2: 5200,
  box3: 52000,
  box4: 3224,
  box5: 52000,
  box6: 754,
  box15: "CA",
  box16: 52000,
  box17: 1900,
};
const payer = { name: "First River Bank", tin: "00-2223334" };
const pension = (gross: number) => ({
  payer,
  boxes: { box1: gross, box2a: gross, box7: "7", box7IraSepSimple: false },
});
const RECORDED_ONCE = { recorded: [{}], questions: [], failed: [] };

describe("two copies of a W-2 on the shelf", () => {
  /* The second reading spells the employer another way. */
  const copy = { ...W2, employer: { name: "EXAMPLE BAKERY INC", ein: "000000003" } };
  it.each([
    ["mailed.pdf", "downloaded.pdf"],
    ["downloaded.pdf", "mailed.pdf"],
  ])("the wages and the name stay until both are removed (%s first)", async (first, second) => {
    const { add, remove, facts } = await openShelf();
    expect(await add("mailed.pdf", ["ingest-w2-structured", W2])).toMatchObject(RECORDED_ONCE);
    const recorded = await facts();
    expect(Object.keys(recorded)).toEqual(
      expect.arrayContaining(["employer.example-bakery", "identity.name.first", "identity.ssn"]),
    );
    const { recorded: used, questions } = await add("downloaded.pdf", [
      "ingest-w2-structured",
      copy,
    ]);
    expect(used).toHaveLength(1);
    expect(questions).toMatchObject([
      { question: expect.stringMatching(/not counted again/), answers: [{}] },
    ]);
    expect(await facts()).toEqual(recorded);
    await remove(first);
    expect(await facts()).toEqual(recorded);
    await remove(second);
    expect(await facts()).toEqual({});
  });
});

describe("a form that looks like one on the return", () => {
  it("with the same amounts: counts once, and twice when the person says so", async () => {
    const { add, press, remove, box } = await openShelf();
    const win = { payer, box1: 1250, box2: "03/14/2025" };
    await add("slip-1.pdf", ["ingest-w2g", win]);
    const { questions } = await add("slip-2.pdf", ["ingest-w2g", win]);
    expect(await box("box1")).toEqual([1250]);
    expect(await press(questions[0], "It is another form")).toMatchObject(RECORDED_ONCE);
    expect(await box("box1")).toEqual([1250, 1250]);
    /* The second slip holds its own form alone. */
    await remove("slip-1.pdf");
    expect(await box("box1")).toEqual([1250]);
  });

  it("with other amounts: is recorded only as the person answers", async () => {
    for (const [label, amounts] of [
      ["It corrects that one", [450]],
      ["It is another form", [500, 450]],
    ] as const) {
      const { add, press, box } = await openShelf();
      await add("one.pdf", ["ingest-1099-int", { payer, box1: 500 }]);
      const { recorded, questions } = await add("two.pdf", [
        "ingest-1099-int",
        { payer, box1: 450 },
      ]);
      expect(recorded).toEqual([]);
      expect(questions[0].question).toMatch(/with other values \(.*the file one\.pdf\)/);
      expect(await box("box1")).toEqual([500]);
      expect(await press(questions[0], label)).toMatchObject(RECORDED_ONCE);
      expect(await box("box1")).toEqual(amounts);
    }
  });

  it("a second Form 1098, of which the return holds one: is not offered as another form", async () => {
    const { add, facts } = await openShelf();
    await add("one.pdf", ["ingest-1098", { lenderName: "River Mortgage", box1: 12000 }]);
    const { questions } = await add("two.pdf", ["ingest-1098", { lenderName: "Lake", box1: 900 }]);
    expect(questions[0].answers.map(({ label }) => label)).toEqual(["It corrects that one"]);
    expect(await facts()).toEqual({ "mortgage.interest_form_1098": 12000 });
  });
});

describe("a form and its CORRECTED one", () => {
  const original: [string, object] = ["ingest-1099-r", pension(60000)];
  const corrected: [string, object] = ["ingest-1099-r", { ...pension(61000), corrected: true }];

  it("the corrected one first: the original is not added with no word", async () => {
    const { add, box } = await openShelf();
    expect(await add("corrected.pdf", corrected)).toMatchObject(RECORDED_ONCE);
    const { questions } = await add("original.pdf", original);
    expect(questions[0].question).toMatch(/corrected form like this one .*leave this one out/);
    expect(await box("box1")).toEqual([61000]);
  });

  it("the original first: the corrected one replaces it, until it is removed", async () => {
    const { add, press, remove, box } = await openShelf();
    await add("original.pdf", original);
    const { questions } = await add("corrected.pdf", corrected);
    await press(questions[0], "It corrects that one");
    expect(await box("box1")).toEqual([61000]);
    await remove("corrected.pdf");
    expect(await box("box1")).toEqual([60000]);
  });

  it("a corrected statement of several forms, alone, is added whole", async () => {
    const { add, facts } = await openShelf();
    const part = { payer, corrected: true };
    const result = await add(
      "statement.pdf",
      ["ingest-1099-int", { ...part, box1: 90 }],
      ["ingest-1099-div", { ...part, box1a: 900 }],
      ["ingest-1099-misc", { ...part, box3: 40 }],
    );
    expect(result).toMatchObject({ questions: [], failed: [] });
    expect(Object.keys(await facts())).toHaveLength(3);
  });
});

describe("a bond's, a stock plan's, a real estate and a K-1's form like one on the return", () => {
  const bond = { description: "Alder Rail zero 2031", cusip: "00077ALD1" };
  const purchase = { box1: "01/02/2024", box2: "06/28/2024", box3: 20, box4: 25, box5: 17 };
  const sale = { filer: { name: "First Escrow Co" }, box1: "2025-07-18", box3: "Lot 4" };
  const k1 = { form: "1065", entityName: "River Fund LP", entityEin: "00-7778889" };

  it.each<[string, (amount: number) => object, (fact: Record<string, unknown>) => unknown]>([
    ["ingest-1099-oid", (box1) => ({ payer, bonds: [{ ...bond, box1 }] }), ({ box1 }) => box1],
    [
      "ingest-3922",
      (box6) => ({ employer: { name: "Startup" }, ...purchase, box6 }),
      ({ box6 }) => box6,
    ],
    ["ingest-1099-s", (box2) => ({ ...sale, box2 }), ({ box2 }) => box2],
    [
      "ingest-schedule-k1",
      (amount) => ({ ...k1, boxes: [{ box: "5", amount }] }),
      ({ boxes }) => (boxes as { amount: number }[])[0].amount,
    ],
  ])("%s", async (tool, form, amountOf) => {
    const amounts = async (shelf: Awaited<ReturnType<typeof openShelf>>) =>
      Object.values(await shelf.facts()).map((fact) => amountOf(fact as Record<string, unknown>));
    for (const [second, label, expected] of [
      [500, "It is another form", [500, 500]],
      [450, "It is another form", [500, 450]],
      [450, "It corrects that one", [450]],
    ] as const) {
      const shelf = await openShelf();
      expect(await shelf.add("one.pdf", [tool, form(500)])).toMatchObject(RECORDED_ONCE);
      const { questions } = await shelf.add("two.pdf", [tool, form(second)]);
      expect(await amounts(shelf)).toEqual([500]);
      expect(await shelf.press(questions[0], label)).toMatchObject(RECORDED_ONCE);
      expect(await amounts(shelf)).toEqual(expected);
      await shelf.remove("two.pdf");
      expect(await amounts(shelf)).toEqual([500]);
    }
  });

  it("a bond statement with one bond on file and one changed: the answer is about the changed one", async () => {
    const other = { description: "3-YEAR CD 2027", box1: 90 };
    const statement = (box1: number): [string, object] => [
      "ingest-1099-oid",
      { payer, bonds: [{ ...bond, box1 }, other] },
    ];
    for (const [label, expected] of [
      ["It corrects that one", [450, 90]],
      ["It is another form", [500, 90, 450]],
    ] as const) {
      const { add, press, box } = await openShelf();
      await add("one.pdf", statement(500));
      const { questions } = await add("two.pdf", statement(450));
      await press(questions[0], label);
      expect(await box("box1")).toEqual(expected);
    }
  });
});

describe("a statement of sales like one on the return", () => {
  const sale = (symbol: string, costBasis: number) => ({
    description: symbol,
    symbol,
    quantity: 10,
    dateAcquired: "01/03/25",
    dateSold: "03/04/25",
    proceeds: 5000,
    costBasis,
    term: "short_term",
    basisReported: true,
  });
  const statement = (accountSlug: string | undefined, ...trades: object[]): [string, object] => [
    "ingest-1099-b",
    { payer, form: "1099-B", accountSlug, trades },
  ];
  const [ACME, FIXED, OTHER] = [sale("ACME", 4000), sale("ACME", 4500), sale("XYZ", 100)];

  it.each([
    ["This statement corrects them", [4500, 100]],
    ["They are other sales in that account", [4000, 4500, 100]],
    ["It is another account", [4000, 4500, 100]],
  ])("of that account: %s", async (label, bases) => {
    const { add, press, box } = await openShelf();
    await add("one.pdf", statement("river", ACME));
    const { questions } = await add("two.pdf", statement("river", FIXED, OTHER));
    expect(questions[0].question).toMatch(/sales like 1 of these 2 \(ACME\)/);
    expect(await box("costBasis")).toEqual([4000]);
    expect(await press(questions[0], label)).toMatchObject(RECORDED_ONCE);
    expect(await box("costBasis")).toEqual(bases);
  });

  it("read under another slug: is the same account, then a correction", async () => {
    const { add, press, box } = await openShelf();
    await add("one.pdf", statement("river-individual", ACME));
    const { questions } = await add("two.pdf", statement(undefined, FIXED));
    const next = await press(questions[0], "It is the same account");
    await press(next.questions[0], "This statement corrects them");
    expect(await box("costBasis")).toEqual([4500]);
  });

  it("with sales already recorded and new ones: only the new ones are added", async () => {
    const { add, press, box } = await openShelf();
    await add("page-1.pdf", statement("river", ACME));
    const { questions } = await add("whole.pdf", statement("river", ACME, OTHER));
    await press(questions[0], "Add only the other sales");
    expect(await box("costBasis")).toEqual([4000, 100]);
  });
});
