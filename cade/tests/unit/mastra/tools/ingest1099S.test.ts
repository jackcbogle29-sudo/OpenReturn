import { makeForm1099SFactKey, makeRealEstateSaleFactKey } from "@openreturn/engine/facts";
import { loadScenario } from "@openreturn/engine/scenarios";
import { describe, expect, it } from "vitest";
import { saleIdOfForm } from "../../../../src/mastra/tools/entities/realEstateSaleIdentity";
import {
  form1099SFact,
  form1099SInput,
  form1099SRows,
  type Form1099SInput,
} from "../../../../src/mastra/tools/ingest/ingest1099S";
import { row } from "./realEstateSaleFixtures";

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

  it("keeps the two forms of a couple apart", () => {
    const hers = form1099SFact({ ...LAKESHORE, transferor: "taxpayer" });
    const theirs = form1099SFact({ ...LAKESHORE, transferor: "spouse" });
    expect(hers.key).toBe(form1099SFact(LAKESHORE).key);
    expect(theirs.key).toBe(`${hers.key}-spouse`);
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

describe("form1099SRows", () => {
  const { key: KEY } = form1099SFact(LAKESHORE);
  const first = recorded(LAKESHORE);

  it.each<[string, Partial<Form1099SInput>]>([
    ["the same amounts (a couple's other form)", {}],
    ["another amount", { box2: 600_000 }],
  ])("never takes the place of a form in silence: %s", (_, change) => {
    expect(() => form1099SRows({ ...LAKESHORE, ...change }, [first])).toThrow(
      /already recorded as .*1520000.*correctedCopyOf.*transferor "spouse".*accountNumber/,
    );
  });

  it("records the other spouse's form and the form of another property on their own keys", () => {
    for (const more of [{ transferor: "spouse" as const }, { accountNumber: "Escrow 77-B" }]) {
      const { key, rows } = form1099SRows({ ...LAKESHORE, ...more }, [first]);
      expect(rows.map((each) => each.key)).toEqual([key]);
      expect(key).not.toBe(KEY);
    }
  });

  it("replaces a form with its corrected copy, on the same key or another", () => {
    const amount = { ...LAKESHORE, box2: 600_000, correctedCopyOf: KEY };
    expect(form1099SRows(amount, [first]).rows).toMatchObject([
      { key: KEY, value: { box2: 600_000 } },
    ]);
    const address = form1099SRows({ ...amount, box3: "4419 Fremont Ave N" }, [first]);
    expect(address.rows).toMatchObject([
      { key: address.key, value: { box2: 600_000 } },
      { key: KEY, value: { replacedBy: address.key } },
    ]);
    expect(() => form1099SRows(amount, [])).toThrow(/No Form 1099-S is recorded/);
    // The copy was already recorded as one more form.
    const asCopy = { ...amount, box3: "4419 Fremont Ave N" };
    const both = [first, recorded(asCopy)];
    expect(form1099SRows(asCopy, both).rows).toEqual(address.rows);
    expect(() => form1099SRows({ ...asCopy, box2: 1 }, both)).toThrow(/already recorded/);
  });

  it("takes back every sale recorded on the first copy: a rental's holds its price", () => {
    const saleKeys = ["lake-house", "lot-10"].map(makeRealEstateSaleFactKey);
    const sales = saleKeys.map((key) => row("capital_gains", key, { form1099SKey: KEY }));
    const facts = [first, ...sales];
    const corrected = { ...LAKESHORE, correctedCopyOf: KEY };
    const copy = form1099SRows({ ...corrected, box2: 600_000 }, facts);
    expect(copy.salesTakenBack).toEqual(["lake-house", "lot-10"]);
    expect(copy.rows.slice(1)).toMatchObject(
      saleKeys.map((key) => ({ key, value: { replacedBy: "nothing" } })),
    );
    // A closing in another year: the first copy and its sales come off this return by hand.
    expect(() => form1099SRows({ ...corrected, box1: "2024-12-31" }, facts)).toThrow(
      `take back lake-house, then lot-10, then ${KEY} with take-back-real-estate-sale. Nothing was recorded.`,
    );
    expect(() => form1099SRows({ ...LAKESHORE, box1: "2024-12-31" }, facts)).toThrow(
      "goes on that year's return, not on the 2025 return. Nothing was recorded.",
    );
  });
});

/* Two revisions of the form number the boxes differently, so each field names its box by the title. */
it("names each box by its title", () => {
  const boxes = Object.entries(form1099SInput.shape).filter(([name]) => name.startsWith("box"));
  expect(boxes).toHaveLength(6);
  for (const [name, { description }] of boxes) expect(description, name).not.toMatch(/box \d/i);
});
