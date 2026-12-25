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
import {
  DocumentShelf,
  readingsToUse,
  type ShelfDocument,
  type ShelfReading,
} from "../src/core/documentShelf";
import { FilingStore } from "../src/core/filingStore";
import { createSqliteKernel } from "./support/sqliteKernel";

async function openShelf() {
  const kernel = await createSqliteKernel();
  await connectCade(kernel);
  const store = new FilingStore(kernel);
  const filing = await store.createFiling(2025, "2025 Return");
  const shelf = new DocumentShelf(kernel);
  const documents = new Map<string, ShelfDocument>();
  const use = async (readings: ShelfReading[], openQuestions?: ReadingQuestion[]) => {
    /* Two writes in one millisecond have no newest. */
    await new Promise((resolve) => setTimeout(resolve, 2));
    const filenameOf = (id: string) =>
      [...documents].find(([, document]) => document.id === id)?.[0] ?? id;
    return recordReadingsInFiling({ shelf, store, filing, readings, openQuestions, filenameOf });
  };
  /* A file with these forms, on the shelf. */
  const put = async (filename: string, ...forms: [toolName: string, input: object][]) => {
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
    return readings.filter(({ documentId }) => documentId === document.id);
  };
  const add = async (...file: Parameters<typeof put>) => use(await put(...file));
  /* As DocumentsView records an answer that was pressed, next to the other open questions. */
  const press = (
    { reading, answers }: ReadingQuestion,
    label: string,
    openQuestions?: ReadingQuestion[],
  ) => {
    const { input } = answers.find((each) => each.label === label)!;
    return use([{ ...reading, input: { ...reading.input, ...input } }], openQuestions);
  };
  const remove = (filename: string) => shelf.remove(documents.get(filename)!);
  const leaveOut = ({ reading }: ReadingQuestion) => shelf.markUsed(reading, filing.id);
  /* The files that the return offers to add. */
  const offers = async () => {
    const readings = readingsToUse(
      await shelf.listReadings("you"),
      await shelf.listUses(filing.id),
      2025,
    );
    return readings.map(
      ({ documentId }) => [...documents].find(([, { id }]) => id === documentId)?.[0],
    );
  };
  /* What counts: the newest value of each key. */
  const facts = async (): Promise<Record<string, unknown>> => {
    const newestFirst = await store.listFacts(filing.id);
    return Object.fromEntries([...newestFirst].reverse().map(({ key, value }) => [key, value]));
  };
  const box = async (name: string) =>
    Object.values(await facts()).map((value) => (value as Record<string, unknown> | null)?.[name]);
  return { put, use, add, press, remove, leaveOut, offers, facts, box };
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

  it("with the same amounts: is offered until the person has answered", async () => {
    const { add, press, leaveOut, offers } = await openShelf();
    const win: [string, object] = ["ingest-w2g", { payer, box1: 1250, box2: "03/14/2025" }];
    await add("slip-1.pdf", win);
    const { questions: second } = await add("slip-2.pdf", win);
    const { questions: third } = await add("slip-3.pdf", win);
    expect(await offers()).toEqual(expect.arrayContaining(["slip-2.pdf", "slip-3.pdf"]));
    await press(second[0], "It is another form");
    await leaveOut(third[0]);
    expect(await offers()).toEqual([]);
  });

  it("left out as the same paper: is offered again once the other one is removed", async () => {
    const { add, use, put, leaveOut, remove, offers, box } = await openShelf();
    await add("bank.pdf", ["ingest-1099-int", { payer, box1: 500 }]);
    await add("photo.jpg", ["ingest-w2-structured", { ...W2, box5: 52800 }]);
    const pdf = await put("w2.pdf", ["ingest-w2-structured", W2]);
    await leaveOut((await use(pdf)).questions[0]);
    expect(await offers()).toEqual([]);
    await remove("photo.jpg");
    expect(await offers()).toEqual(["w2.pdf"]);
    expect(await use(pdf)).toMatchObject(RECORDED_ONCE);
    expect((await box("box5")).filter(Boolean)).toEqual([52000]);
  });

  it("three with the same amounts: each one that the person calls another form counts", async () => {
    const { add, press, box } = await openShelf();
    const win: [string, object] = ["ingest-w2g", { payer, box1: 1250, box2: "03/14/2025" }];
    await add("slip-1.pdf", win);
    const { questions: second } = await add("slip-2.pdf", win);
    const { questions: third } = await add("slip-3.pdf", win);
    await press(second[0], "It is another form");
    await press(third[0], "It is another form");
    expect(await box("box1")).toEqual([1250, 1250, 1250]);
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
      expect(questions[0].question).toBe(
        "This form ($450.00) is like one on the return: ingest-1099-int read from the file one.pdf ($500.00; different: box 1). Leave it out if it is the same paper.",
      );
      expect(await box("box1")).toEqual([500]);
      expect(await press(questions[0], label)).toMatchObject(RECORDED_ONCE);
      expect(await box("box1")).toEqual(amounts);
    }
  });

  it("a second Form 1098, of which the return holds one: is not offered as another form", async () => {
    const { add, facts } = await openShelf();
    const loan = { lenderName: "River Mortgage", box1: 12000, box2: 300000, box3: "05/01/2019" };
    await add("one.pdf", ["ingest-1098", loan]);
    const { questions } = await add("two.pdf", ["ingest-1098", { lenderName: "Lake", box1: 900 }]);
    expect(questions[0].answers.map(({ label }) => label)).toEqual(["It corrects that one"]);
    expect(questions[0].question).toMatch(
      /^This form \(\$900\.00\) is like one on the return: .*from River Mortgage\) \(\$12,000\.00; .*a second one is not supported yet/,
    );
    expect(await facts()).toMatchObject({ "mortgage.interest_form_1098": 12000 });
  });
});

describe("a form and its CORRECTED one", () => {
  const original: [string, object] = ["ingest-1099-r", pension(60000)];
  const corrected: [string, object] = ["ingest-1099-r", { ...pension(61000), corrected: true }];

  it("the corrected one first: the original is not added with no word", async () => {
    const { add, box } = await openShelf();
    expect(await add("corrected.pdf", corrected)).toMatchObject(RECORDED_ONCE);
    const { questions } = await add("original.pdf", original);
    expect(questions[0].question).toMatch(
      /\(\$61,000\.00, marked CORRECTED; .*Leave it out if it is .*the one that a corrected form replaced/,
    );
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

  it("two corrections in one batch: the last answer replaces the one before", async () => {
    const { put, use, press, box } = await openShelf();
    const second: [string, object] = ["ingest-1099-r", { ...pension(62000), corrected: true }];
    const { questions } = await use([
      ...(await put("original.pdf", original)),
      ...(await put("first.pdf", corrected)),
      ...(await put("second.pdf", second)),
    ]);
    const next = await press(questions[1], "It corrects that one", questions);
    expect(await box("box1")).toEqual([62000]);
    /* The first correction is asked about again: the return now has the second one. */
    expect(next.questions).toHaveLength(1);
    expect(next.questions[0].question).toMatch(
      /^This form \(\$61,000\.00, marked CORRECTED\) .*second\.pdf \(\$62,000\.00, marked CORRECTED/,
    );
  });

  it("is offered after the form that it can correct", async () => {
    const { put } = await openShelf();
    const readings = [
      ...(await put("corrected.pdf", corrected)),
      ...(await put("a.pdf", original)),
    ];
    expect(readingsToUse(readings, [], 2025)).toEqual([readings[1], readings[0]]);
  });

  it("a W-2c with one box: waits for its W-2, then changes that box alone", async () => {
    const { add, press, use, put, box, facts } = await openShelf();
    const blank = { box1: 0, box3: 0, box4: 0, box5: 0, box6: 0, box16: 0, box17: 0 };
    const { questions } = await add("w2c.pdf", [
      "ingest-w2-structured",
      { ...W2, ...blank, box2: 5500, corrected: true },
    ]);
    expect(questions[0].question).toMatch(/^It shows nothing in box 1, box 3, .*add that W-2 too/);
    expect(await facts()).toEqual({});
    const next = await use(await put("w2.pdf", ["ingest-w2-structured", W2]), questions);
    expect(next.questions[0].question).toMatch(
      /^This form \(\$5,500\.00, marked CORRECTED\) .*w2\.pdf \(\$52,000\.00; different: box 2\)/,
    );
    await press(next.questions[0], "It corrects that one");
    expect((await box("box1")).filter(Boolean)).toEqual([52000]);
    expect((await box("box2")).filter(Boolean)).toEqual([5500]);
  });

  it("a W-2c that was read without its mark: is asked about before the wages go", async () => {
    const { add, press, box } = await openShelf();
    const blank = { box1: 0, box3: 0, box4: 0, box5: 0, box6: 0, box16: 0, box17: 0 };
    await add("w2.pdf", ["ingest-w2-structured", W2]);
    const { questions } = await add("w2c.pdf", [
      "ingest-w2-structured",
      { ...W2, ...blank, box2: 5500 },
    ]);
    const next = await press(questions[0], "It corrects that one");
    expect(next.questions[0].question).toMatch(/^It shows nothing in box 1, .*amounts there/);
    expect((await box("box1")).filter(Boolean)).toEqual([52000]);
    await press(next.questions[0], "It is a W-2c: those amounts stay");
    expect((await box("box1")).filter(Boolean)).toEqual([52000]);
    expect((await box("box2")).filter(Boolean)).toEqual([5500]);
  });

  it("a record of three savings bonds and its correction with two: one answer", async () => {
    const { add, press, remove, box } = await openShelf();
    const bonds = (...proceeds: number[]) => ({
      bonds: proceeds.map((each, index) => ({
        serialNumber: `L${index}00`,
        series: "EE",
        format: "paper",
        issueDate: "03/2004",
        faceValue: 10000,
        proceeds: each,
        ownerQualifies: true,
      })),
    });
    await add("record.pdf", ["ingest-savings-bond-record", bonds(100, 200, 300)]);
    const { questions } = await add("corrected.pdf", [
      "ingest-savings-bond-record",
      { ...bonds(100, 250), corrected: true },
    ]);
    expect(questions[0].answers.map(({ label }) => label)).toEqual([
      "It corrects that one",
      "It is another form",
    ]);
    await press(questions[0], "It corrects that one");
    expect((await box("proceeds")).filter(Boolean).sort()).toEqual([100, 250]);
    await remove("corrected.pdf");
    expect((await box("proceeds")).sort()).toEqual([100, 200, 300]);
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

  it("a copy of the second account's statement: is asked about with that account", async () => {
    const { add, press, box } = await openShelf();
    const NEW = sale("NEW", 300);
    await add("one.pdf", statement(undefined, ACME, OTHER));
    const { questions } = await add("two.pdf", statement(undefined, ACME, NEW));
    await press(questions[0], "It is another account");
    const two = [4000, 100, 4000, 300];
    expect(await box("costBasis")).toEqual(two);
    const { questions: copy } = await add("two-again.pdf", statement(undefined, ACME, NEW));
    expect(copy[0].question).toMatch(/^Another account on the return has sales like 1 of these 2/);
    await press(copy[0], "It is the same account");
    expect(await box("costBasis")).toEqual(two);
  });

  it("three accounts that sold alike: each one counts", async () => {
    const { add, press, box } = await openShelf();
    await add("one.pdf", statement(undefined, ACME));
    const { questions: second } = await add("two.pdf", statement(undefined, ACME));
    const { questions: third } = await add("three.pdf", statement(undefined, ACME));
    await press(second[0], "It is another account");
    await press(third[0], "It is another account");
    expect(await box("costBasis")).toEqual([4000, 4000, 4000]);
  });

  it("with sales already recorded and new ones: only the new ones are added", async () => {
    const { add, press, box } = await openShelf();
    await add("page-1.pdf", statement("river", ACME));
    const { questions } = await add("whole.pdf", statement("river", ACME, OTHER));
    await press(questions[0], "Add only the other sales");
    expect(await box("costBasis")).toEqual([4000, 100]);
  });

  it.each([false, true])(
    "ignores additionalLots: %s from the shelf but takes the answer",
    async (stale) => {
      const { put, use, add, press, box } = await openShelf();
      await add("one.pdf", statement("river", ACME));
      const [tool, input] = statement("river", ACME);
      const saved = await put("two.pdf", [tool, { ...input, additionalLots: stale }]);
      const available = readingsToUse(saved, [], 2025);
      expect(available[0].input).not.toHaveProperty("additionalLots");
      expect(saved[0].input?.additionalLots).toBe(stale);
      const { questions } = await use(available);
      expect(await box("costBasis")).toEqual([4000]);
      expect(await press(questions[0], "It is another account", questions)).toMatchObject(
        RECORDED_ONCE,
      );
      expect(await box("costBasis")).toEqual([4000, 4000]);
    },
  );

  it("withdraws every reading before checking the accounts against the return", async () => {
    const { put, use, box, remove } = await openShelf();
    const readings = await put("two.pdf", statement("river", ACME), statement("west", OTHER));
    expect((await use(readings)).recorded).toHaveLength(2);
    const revised = readings.map((reading) => ({
      ...reading,
      input: {
        ...reading.input,
        accountSlug: reading.input?.accountSlug === "river" ? "west" : "river",
      },
    }));
    expect(await use(revised)).toMatchObject({ recorded: [{}, {}], questions: [], failed: [] });
    expect((await box("costBasis")).sort()).toEqual([100, 4000]);
    await remove("two.pdf");
    expect(await box("costBasis")).toEqual([]);
  });

  it.each([
    ["This statement corrects them", [100, 4500]],
    ["They are other sales in that account", [100, 4000, 4500]],
    ["It is another account", [100, 4000, 4500]],
  ] as const)(
    "holds the whole file until the second account is answered: %s",
    async (label, bases) => {
      const { add, box, facts, press, offers, remove } = await openShelf();
      await add("one.pdf", statement("river", ACME));
      const earlier = await facts();
      const { recorded, questions } = await add(
        "bundle.pdf",
        ["ingest-1099-int", { payer, box1: 500 }],
        statement("west", OTHER),
        statement("river", FIXED),
      );
      expect(recorded).toEqual([]);
      expect(await facts()).toEqual(earlier);
      expect(await offers()).toHaveLength(3);
      expect(questions).toMatchObject([{ reading: { input: { accountSlug: "river" } } }]);
      expect(await press(questions[0], label, questions)).toMatchObject({
        recorded: [{}, {}, {}],
        questions: [],
        failed: [],
      });
      expect(await offers()).toEqual([]);
      expect((await box("box1")).filter(Boolean)).toEqual([500]);
      expect((await box("costBasis")).filter(Boolean).sort()).toEqual(bases);
      await remove("bundle.pdf");
      expect(await facts()).toEqual(earlier);
    },
  );

  it("asks about a repeated sale under another account before adding either account", async () => {
    const { add, box, press } = await openShelf();
    await add("one.pdf", statement("river", ACME));
    const { recorded, questions } = await add(
      "pair.pdf",
      statement("west", OTHER),
      statement("east", ACME),
    );
    expect(recorded).toEqual([]);
    expect(await box("costBasis")).toEqual([4000]);
    expect(questions).toMatchObject([{ reading: { input: { accountSlug: "east" } } }]);
    expect(await press(questions[0], "It is another account", questions)).toMatchObject({
      recorded: [{}, {}],
      questions: [],
      failed: [],
    });
    expect((await box("costBasis")).sort()).toEqual([100, 4000, 4000]);
  });
});
