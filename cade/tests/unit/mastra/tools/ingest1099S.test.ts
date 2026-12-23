import { makeForm1099SFactKey, makeRealEstateSaleFactKey } from "@openreturn/engine/facts";
import { loadScenario } from "@openreturn/engine/scenarios";
import { describe, expect, it } from "vitest";
import {
  form1099SFact,
  ingest1099S,
  saleIdOfForm,
  type Form1099SInput,
} from "../../../../src/mastra/tools/ingest/ingest1099S";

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

/* Two revisions of the form number the boxes differently, so each field names its box by the title. */
it("names each box by its title", () => {
  const fields = Object.entries(ingest1099S.inputSchema?.shape ?? {}) as Array<
    [string, { description?: string }]
  >;
  const boxes = fields.filter(([name]) => name.startsWith("box"));
  expect(boxes).toHaveLength(6);
  for (const [name, { description }] of boxes) expect(description, name).not.toMatch(/box \d/i);
});
