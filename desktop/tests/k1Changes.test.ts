/* The ledger, the shelf and Cade's filing status decision must agree about stale answers. */
import { describe, expect, it } from "vitest";
import { recordDecision } from "../../cade/src/mastra/db/aiDecisions";
import { connectCade } from "../src/core/cade";
import { recordReadingsInFiling } from "../src/core/documentAnalysis";
import { DocumentShelf } from "../src/core/documentShelf";
import { FilingStore } from "../src/core/filingStore";
import { createSqliteKernel } from "./support/sqliteKernel";

const paper = {
  year: 2025,
  form: "1120-S",
  entityName: "Elm Works",
  entityEin: "00-0008423",
  boxes: [{ box: "1", amount: 90000 }],
};
const credit = "ca_pte_elective_credit.elm-works";
const payment = "ca_payments.k1_estimated_tax";
const withholding = "ca_withholding.form_592b";

async function setup() {
  const kernel = await createSqliteKernel();
  await connectCade(kernel);
  const store = new FilingStore(kernel);
  const filing = await store.createFiling(2025, "Elm");
  const shelf = new DocumentShelf(kernel);
  const put = (key: string, category: string, value: unknown, id = filing.id) =>
    store.recordFact(id, 2025, { key, category, value, sourceNote: "Owner confirmed" });
  const value = async (key: string, id = filing.id) =>
    (await store.listFacts(id)).find((row) => row.key === key)?.value;
  const status = (decision: string) => {
    const scope = { userId: filing.ownerId, filingId: filing.id };
    return recordDecision(scope, {
      ...scope,
      id: crypto.randomUUID(),
      decisionKey: "decisions.scope.filing_status",
      decision,
      taxYear: 2025,
      rationale: "Owner confirmed",
      supportingFactKeys: [],
      confidence: "high",
    });
  };
  await status("married_filing_jointly");
  const { document } = await shelf.addFile({
    profile: "you",
    filename: "elm.pdf",
    bytes: new TextEncoder().encode("Elm K-1"),
  });
  await shelf.replaceReadings(document.id, [
    {
      toolName: "ingest-schedule-k1",
      label: "K-1",
      issuer: paper.entityName,
      taxYear: 2025,
      input: paper,
      problem: null,
    },
  ]);
  const readings = await shelf.listReadings("you");
  const result = await recordReadingsInFiling({
    shelf,
    store,
    filing,
    readings,
    filenameOf: () => "elm.pdf",
  });
  expect(result.recorded).toHaveLength(1);
  await put("k1.holding.elm-works", "k1", { owner: "spouse" });
  await put(credit, "state_local_tax", {
    entityName: paper.entityName,
    entityId: paper.entityEin,
    credit: 8000,
  });
  await put(payment, "estimated_payments", 3000);
  await put(withholding, "estimated_payments", 5250);
  const other = await store.createFiling(2025, "Separate test");
  await put(withholding, "estimated_payments", 90, other.id);
  return { store, shelf, document, reading: readings[0], filing, other, put, status, value };
}

describe("California payments and a spouse's Schedule K-1", () => {
  it("a number corrected in the ledger reopens California's sale basis", async () => {
    const { put, value } = await setup();
    const carry = "ca_passive.prior_year_unallowed_loss.k1.s_corporation.elm-works";
    const sale = "account.broker.trades.elm";
    await put("k1.holding.elm-works", "k1", {
      owner: "spouse",
      disposedOfEntirely: true,
      dispositionSaleKeys: [sale],
    });
    await put(carry, "rental", 10000);
    await put(`${sale}.california_basis`, "capital_gains", 497200);
    await put(carry, "rental", 4000);
    expect(await value(`${sale}.california_basis`)).toBeNull();
    expect(await value(credit)).toMatchObject({ credit: 8000 });
  });

  it("checks a ledger amendment and keeps payments by the same S corporation", async () => {
    const { put, value, other } = await setup();
    await put("k1.s_corporation.elm-works", "k1", {
      ...paper,
      boxes: [{ box: "1", amount: 20000 }],
    });
    expect(await value(credit)).toBeNull();
    expect(await value(withholding)).toBeNull();
    expect(await value(payment)).toBe(3000);
    expect(await value(withholding, other.id)).toBe(90);
  });

  it("does not restore 592-B when a corrected second K-1 outlives its document", async () => {
    const { store, shelf, filing, other, put, value } = await setup();
    const second = { ...paper, entityName: "Pine Mill", entityEin: "00-0008424" };
    const { document } = await shelf.addFile({
      profile: "you",
      filename: "pine.pdf",
      bytes: new TextEncoder().encode("Pine K-1"),
    });
    await shelf.replaceReadings(document.id, [
      {
        toolName: "ingest-schedule-k1",
        label: "K-1",
        issuer: second.entityName,
        taxYear: 2025,
        input: second,
        problem: null,
      },
    ]);
    const readings = (await shelf.listReadings("you")).filter(
      (row) => row.documentId === document.id,
    );
    const result = await recordReadingsInFiling({
      shelf,
      store,
      filing,
      readings,
      filenameOf: () => document.filename,
    });
    expect(result.recorded).toHaveLength(1);
    expect(await value(withholding)).toBeNull();
    const key = "k1.s_corporation.pine-mill";
    expect(await value(key)).toMatchObject({ entityName: second.entityName });
    const corrected = { ...second, boxes: [{ box: "1", amount: 20_000 }] };
    await put(key, "k1", corrected);
    await shelf.remove(document);
    expect(await value(key)).toEqual(corrected);
    const answers = (await store.listFacts(filing.id)).filter((row) => row.key === withholding);
    expect(answers.map((row) => row.value)).toEqual([null, 5250]);
    expect(await value(withholding, other.id)).toBe(90);
    await put(withholding, "estimated_payments", 0);
    expect(await value(withholding)).toBe(0);
  });

  it("deleting the withdrawal of a credit cannot confirm the earlier $8,000", async () => {
    const { store, filing, put, value } = await setup();
    await put("k1.s_corporation.elm-works", "k1", {
      ...paper,
      boxes: [{ box: "1", amount: 20_000 }],
    });
    const credits = async () =>
      (await store.listFacts(filing.id)).filter((row) => row.key === credit);
    const [empty, original] = await credits();
    expect(empty.value).toBeNull();
    await store.deleteFact(empty.id);
    expect(await value(credit)).toBeNull();
    expect((await credits())[1]).toEqual(original);
    await put(credit, "state_local_tax", {
      entityName: paper.entityName,
      entityId: paper.entityEin,
      credit: 1600,
    });
    expect(await value(credit)).toMatchObject({ credit: 1600 });
  });

  it("deleting a partly cleared holding cannot restore its withdrawn California adjustment", async () => {
    const { store, filing, put, value } = await setup();
    const key = "k1.holding.elm-works";
    const owner = { owner: "spouse", materiallyParticipated: false };
    await put(key, "k1", { ...owner, californiaScheduleEAdjustment: 600 });
    await put("k1.s_corporation.elm-works", "k1", {
      ...paper,
      boxes: [{ box: "1", amount: 20_000 }],
    });
    const held = (await store.listFacts(filing.id)).find((row) => row.key === key);
    expect(held?.value).toEqual(owner);
    await store.deleteFact(held!.id);
    expect(await value(key)).toEqual(owner);
    await put(key, "k1", { ...owner, californiaScheduleEAdjustment: 0 });
    expect(await value(key)).toEqual({ ...owner, californiaScheduleEAdjustment: 0 });
  });

  it.each(["decision", "shelf", "withdraw", "ledger"])(
    "takes answers back on a change from %s, only in that return",
    async (change) => {
      const { store, shelf, document, reading, filing, other, status, value } = await setup();
      expect(await value(payment)).toBe(3000);
      if (change === "decision") await status("married_filing_separately");
      if (change === "shelf") await shelf.remove(document);
      if (change === "withdraw") await shelf.withdraw(reading, filing.id);
      if (change === "ledger") {
        const row = (await store.listFacts(filing.id)).find(
          (fact) => fact.key === "k1.s_corporation.elm-works",
        );
        await store.deleteFact(row!.id);
      }
      if (change === "decision") {
        const entity = { entityName: paper.entityName, entityId: paper.entityEin };
        expect(await value(credit)).toEqual(entity);
        await shelf.remove(document);
        expect(await value(credit)).toEqual(entity);
      } else expect(await value(credit)).toBeNull();
      expect(await value(payment)).toBeNull();
      expect(await value(withholding)).toBeNull();
      expect(await value(withholding, other.id)).toBe(90);
    },
  );
});
