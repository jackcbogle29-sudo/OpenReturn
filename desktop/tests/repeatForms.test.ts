/*
 * Two copies of one form on the document shelf. The shelf removes a document
 * with the facts that its reading wrote, so each copy has to write its own.
 */
import { describe, expect, it } from "vitest";
import { connectCade } from "../src/core/cade";
import { recordReadingsInFiling } from "../src/core/documentAnalysis";
import { DocumentShelf, type ShelfDocument } from "../src/core/documentShelf";
import { FilingStore } from "../src/core/filingStore";
import { createSqliteKernel } from "./support/sqliteKernel";

const W2 = {
  year: 2025,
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
const KEYS = ["employer.example-bakery", "identity.name.first", "identity.ssn"];

async function twoCopies() {
  const kernel = await createSqliteKernel();
  await connectCade(kernel);
  const store = new FilingStore(kernel);
  const filing = await store.createFiling(2025, "2025 Return");
  const shelf = new DocumentShelf(kernel);
  const documents: ShelfDocument[] = [];
  const add = async (filename: string) => {
    const bytes = new TextEncoder().encode(filename);
    const { document } = await shelf.addFile({ profile: "you", filename, bytes });
    documents.push(document);
    await shelf.replaceReadings(document.id, [
      {
        toolName: "ingest-w2-structured",
        label: "Form W-2",
        issuer: W2.employer.name,
        taxYear: 2025,
        input: W2,
        problem: null,
      },
    ]);
    const readings = (await shelf.listReadings("you")).filter(
      ({ documentId }) => documentId === document.id,
    );
    const args = { shelf, store, filing, readings, filenameOf: String };
    expect((await recordReadingsInFiling(args)).failed).toEqual([]);
  };
  const latest = async () => {
    const facts = await store.listFacts(filing.id);
    return Object.fromEntries(
      KEYS.flatMap((key) => {
        const fact = facts.find((each) => each.key === key);
        return fact ? [[key, fact.value]] : [];
      }),
    );
  };
  return { shelf, documents, add, latest };
}

describe("two copies of a W-2 on the shelf", () => {
  it.each([[[0, 1]], [[1, 0]]])(
    "the wages and the name stay until both are removed (%j)",
    async ([first, second]) => {
      const { shelf, documents, add, latest } = await twoCopies();
      await add("mailed.pdf");
      const recorded = await latest();
      expect(Object.keys(recorded)).toEqual(KEYS);
      await add("downloaded.pdf");
      expect(await latest()).toEqual(recorded);
      await shelf.remove(documents[first]);
      expect(await latest()).toEqual(recorded);
      await shelf.remove(documents[second]);
      expect(await latest()).toEqual({});
    },
  );
});
