/* Documents → shelf → Cade → the desktop engine. Only the model is scripted. */
import { PDFDocument } from "@cantoo/pdf-lib";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { connectCade, readingRegistry } from "../src/core/cade";
import { analyzeDocument, recordReadingsInFiling } from "../src/core/documentAnalysis";
import { DocumentShelf, readingsToUse } from "../src/core/documentShelf";
import { FilingStore } from "../src/core/filingStore";
import { handleEngineRequest } from "../src/engine/engine.worker";
import type { LlmStreamChunk } from "../src/kernel/types";
import { createSqliteKernel } from "./support/sqliteKernel";

/* Node has no WebView canvas. The image-only provider gets the first 12 pages. */
vi.mock("../src/core/pdfRasterizer", () => ({
  rasterizePdfInWebView: async (bytes: Uint8Array, limit: number) => {
    const pages = (await PDFDocument.load(bytes)).getPageCount();
    return Array.from({ length: Math.min(limit, pages) }, (_, i) => ({
      pngBase64: btoa(String(i)),
    }));
  },
}));

const payer = { name: "Example Broker", tin: "00-0000002" };
const form = { reader: "ingest-1099-b", label: "Form 1099-B", taxYear: 2025, issuer: payer.name };
const account = (number: number) => `TEST-${1000 + number}`;
/* Rows 1 and 2 are identical. So are 20 and 21, on opposite sides of a call boundary. */
const sale = (rowNumber: number) => ({
  rowNumber,
  description: `Sample Fund ${[2, 21].includes(rowNumber) ? rowNumber - 1 : rowNumber}`,
  quantity: 1,
  dateAcquired: "01/03/25",
  dateSold: "07/02/25",
  proceeds: 100,
  costBasis: 40,
  term: "short_term",
  basisReported: false,
});

function statementSale(accountIndex: number, rowNumber: number, fault?: Fault) {
  const trade = sale(rowNumber);
  if (fault !== "distinct sales") return trade;
  return {
    ...trade,
    description: `Fund ${accountIndex}-${rowNumber}`,
    proceeds: 100 * accountIndex + rowNumber,
  };
}

function pageIdentity(index: number, later: boolean, fault?: Fault) {
  let accountNumber = account(index);
  let payerTin = payer.tin;
  if (later) {
    if (fault === "mask") accountNumber = "XXXX-1001";
    if (fault === "different prefix") accountNumber = "ELSE-1001";
    if (fault === "another TIN") payerTin = "00-0100002";
    if (fault === "TIN format") payerTin = "000000002";
    if (fault === "account") accountNumber = account(1);
    if (fault === "payer") payerTin = "00-0000003";
  }
  return { accountNumber, payerTin };
}

async function statement(counts: number[], fault?: Fault) {
  const perPage = fault === "clipped" ? 3 : 40;
  const pdf = await PDFDocument.create();
  for (const [i, count] of counts.entries()) {
    for (let start = 0; start < count; start += perPage) {
      const page = pdf.addPage();
      const header = pageIdentity(i + 1, start > 0, fault);
      page.drawText(
        `Example Broker ${header.payerTin} 2025 Form ${fault === "digital" ? "1099-DA" : "1099-B"} ${header.accountNumber}`,
        {
          x: 10,
          y: 790,
          size: 12,
        },
      );
      if (fault === "futures") {
        page.drawText("Section 1256. Box 11: 200", { x: 10, y: 750, size: 10 });
        continue;
      }
      if (!start && fault !== "no totals" && fault !== "undercount" && fault !== "distinct sales")
        page.drawText(`${count} sales, proceeds ${count * 100}, basis ${count * 40}`, {
          x: 10,
          y: 775,
          size: 10,
        });
      for (let row = start; row < Math.min(start + perPage, count); row++) {
        const trade = statementSale(i + 1, row + 1, fault);
        page.drawText(
          `${row + 1} ${trade.description} 1 01/03/25 07/02/25 ${trade.proceeds} 40 short-term noncovered`,
          { x: 10, y: 750 - (row - start) * 15, size: 10 },
        );
      }
    }
  }
  return pdf.save();
}

function reply(
  emit: (event: LlmStreamChunk) => void,
  name: string,
  input: unknown,
  native: boolean,
  cut = false,
  stopped = false,
) {
  const json = cut ? '{"trades":[' : JSON.stringify(input);
  const chunks = native
    ? [
        {
          type: "content_block_start",
          index: 0,
          content_block: { type: "tool_use", id: "t", name },
        },
        {
          type: "content_block_delta",
          index: 0,
          delta: { type: "input_json_delta", partial_json: json },
        },
        { type: "content_block_stop", index: 0 },
        {
          type: "message_delta",
          delta: { stop_reason: cut || stopped ? "max_tokens" : "tool_use" },
        },
      ]
    : [
        {
          choices: [
            { delta: { tool_calls: [{ index: 0, id: "t", function: { name, arguments: json } }] } },
          ],
        },
      ];
  for (const chunk of chunks) emit({ type: "data", chunk: `data: ${JSON.stringify(chunk)}\n\n` });
}

type Fault =
  | "futures"
  | "digital"
  | "undercount"
  | "distinct sales"
  | "mask"
  | "different prefix"
  | "TIN format"
  | "another TIN"
  | "payer"
  | "early"
  | "repeat"
  | "cut"
  | "limit"
  | "missing account"
  | "proceeds"
  | "basis"
  | "account"
  | "no totals"
  | "clipped";

async function open(
  counts: number[],
  fault?: Fault,
  provider: "anthropic" | "openai" = "anthropic",
) {
  const calls: string[] = [];
  const kernel = await createSqliteKernel({
    onStreamRequest: ({ body }, emit) => {
      const native = provider === "anthropic";
      const { tools, messages } = JSON.parse(body);
      const name: string = native ? tools[0].name : tools[0].function.name;
      calls.push(name);
      const send = (input: unknown, cut = false, stopped = false) =>
        reply(emit, name, input, native, cut, stopped);
      if (name === "describe_document") {
        if (fault === "futures")
          return send({ forms: [{ ...form, reader: "ingest-1099-b-futures" }] });
        return send({
          forms: counts.map(() =>
            fault === "digital" ? { ...form, label: "Form 1099-DA" } : form,
          ),
        });
      }
      if (name === "ingest-1099-b-futures") return send({ year: 2025, payer, box11: 200 });
      if (name === "count_1099_b")
        return send({
          accounts: counts
            .slice(0, fault === "missing account" ? 1 : counts.length)
            .map((saleCount, i) => ({
              year: 2025,
              payer,
              accountNumber: account(i + 1),
              saleCount: fault === "undercount" ? 20 : saleCount,
              ...(fault === "no totals" || fault === "undercount" || fault === "distinct sales"
                ? {}
                : { totalProceeds: saleCount * 100, totalBasis: saleCount * 40 }),
            })),
        });
      /* The old one-call reader would get a valid first part, then stop. */
      if (name === "ingest-1099-b")
        return send({
          year: 2025,
          payer,
          accountNumber: account(1),
          form: fault === "digital" ? "1099-DA" : "1099-B",
          trades: Array.from({ length: Math.min(20, counts[0]) }, (_, i) => sale(i + 1)),
        });
      const prompt = messages
        .at(-1)
        .content.find((entry: { type: string }) => entry.type === "text").text;
      const [, index, from, to] = /account (\d+).*rows (\d+) through (\d+)/i.exec(prompt) ?? [];
      if (name !== "read_1099_b_rows" || !from) throw new Error("Unexpected request");
      const next = Number(from) > 20;
      const start = fault === "repeat" && next ? 1 : Number(from);
      const trades = Array.from({ length: Number(to) - Number(from) + 1 }, (_, i) =>
        statementSale(Number(index), start + i, fault),
      );
      if (fault === "early" && next) trades.length = 0;
      if (fault === "proceeds" && next) trades[0].proceeds += 0.01;
      if (fault === "basis" && next) trades[0].costBasis -= 0.01;
      send(
        {
          ...pageIdentity(
            Number(index),
            Number(from) > 40 || (next && (fault === "account" || fault === "payer")),
            fault,
          ),
          moreSales: Number(to) < counts[Number(index) - 1],
          trades,
        },
        fault === "cut" && next,
        fault === "limit" && next,
      );
    },
  });
  await connectCade(kernel);
  const shelf = new DocumentShelf(kernel);
  const store = new FilingStore(kernel);
  const filing = await store.seedAlexDemoFiling();
  const { document } = await shelf.addFile({
    profile: "demo",
    filename: "sales.pdf",
    bytes: await statement(counts, fault),
  });
  const readAndUse = async (chatAccount?: number, chatSlug?: string) => {
    await analyzeDocument({ kernel, shelf, document, model: { provider, model: "test-model" } });
    let readings = await shelf.listReadings("demo");
    if (chatAccount === 2) {
      // An earlier version saved this flag before knowing which return the file would go into.
      readings[1].input!.additionalLots = true;
      await shelf.replaceReadings(document.id, readings);
      readings = await shelf.listReadings("demo");
    }
    if (chatAccount) {
      // The reading can sit on the shelf while the person gives Cade these sales in chat.
      const tool = readingRegistry().getTool("ingest-1099-b")!;
      const input = tool.inputSchema.parse({
        form: "1099-B",
        year: filing.taxYear,
        payer,
        accountNumber: account(chatAccount),
        accountSlug: chatSlug,
        trades: Array.from({ length: 5 }, (_, i) => statementSale(chatAccount, i + 1, fault)),
      });
      await tool.execute(input, {
        userId: filing.ownerId,
        filingId: filing.id,
        taxYear: filing.taxYear,
      });
    }
    const available = readingsToUse(readings, await shelf.listUses(filing.id), filing.taxYear);
    const used = await recordReadingsInFiling({
      shelf,
      store,
      filing,
      readings: available,
      filenameOf: () => document.filename,
    });
    const sales = (await store.listFacts(filing.id)).filter(({ key }) => key.includes(".trades."));
    return { readings, used, sales, uses: await shelf.listUses(filing.id) };
  };
  const lines = async () => {
    const result = await handleEngineRequest({
      id: 1,
      type: "evaluate",
      inputs: {
        filing: { id: filing.id, taxYear: filing.taxYear },
        facts: await store.listFacts(filing.id),
        decisions: await store.listDecisions(filing.id),
      },
    });
    if (!result.ok || result.type !== "evaluate") throw new Error("Evaluation failed");
    const { forms } = result.summary;
    const field = (id: string) =>
      forms.flatMap((form) => form.fields).find((line) => line.fieldId === id)?.value;
    return {
      listed: forms.find((entry) => entry.formId === "form-8949")?.required,
      proceeds: field("schedule-d.0.line.2_proceeds"),
      basis: field("schedule-d.0.line.2_cost"),
      gain: field("form-1040.line.7a"),
    };
  };
  return { readAndUse, lines, calls };
}

describe("1099-B sales in Documents", () => {
  it.each(
    [1, 20, 21, 45, 200].flatMap((count) =>
      [[count], [count, count]].map((counts) => ({ counts })),
    ),
  )(
    "records every sale once for accounts with $counts sales",
    async ({ counts }) => {
      const { readAndUse, lines, calls } = await open(counts);
      const { readings, used, sales } = await readAndUse();
      const totalSales = counts.reduce((total, count) => total + count, 0);
      expect(readings.map((reading) => reading.problem)).toEqual(counts.map(() => null));
      expect(used.failed).toEqual([]);
      expect(used.recorded).toHaveLength(counts.length);
      expect(new Set(sales.map((row) => row.key)).size).toBe(totalSales);
      const actual = sales.map(({ value }) => (value as { description: string }).description);
      const wanted = counts.flatMap((count) =>
        Array.from({ length: count }, (_, i) => sale(i + 1).description),
      );
      expect(actual.sort()).toEqual(wanted.sort());
      expect(await lines()).toEqual({
        listed: true,
        proceeds: 100 * totalSales,
        basis: 40 * totalSales,
        gain: 60 * totalSales,
      });
      expect(calls.filter((call) => call === "read_1099_b_rows")).toHaveLength(
        counts.length * Math.ceil(counts[0] / 20),
      );
    },
    20000,
  );

  it("counts separately when no totals are printed, even when read and used again", async () => {
    const { readAndUse, lines } = await open([45], "no totals", "openai");
    for (let pass = 0; pass < 2; pass++) {
      const { used, sales } = await readAndUse();
      expect(used.recorded).toHaveLength(1);
      expect(sales).toHaveLength(45);
      expect(await lines()).toEqual({ listed: true, proceeds: 4500, basis: 1800, gain: 2700 });
    }
    // 45 sales need five copies of the two-page form (11 short-term rows each).
    const rendered = await handleEngineRequest({
      id: 2,
      type: "renderForm",
      formId: "form-8949",
      blankPdfBytes: readFileSync(
        new URL("../../sources/2025/forms/federal/8949/blank.pdf", import.meta.url),
      ),
    });
    if (!rendered.ok || rendered.type !== "renderForm") throw new Error("Rendering failed");
    expect(rendered.warnings).toEqual([]);
    expect((await PDFDocument.load(rendered.pdfBytes)).getPageCount()).toBe(10);
  }, 20000);

  it("keeps both accounts and their identical sales once when read and used twice", async () => {
    const { readAndUse, lines } = await open([21, 21]);
    let first: Map<string, unknown> | undefined;
    for (let pass = 0; pass < 2; pass++) {
      const { sales, used } = await readAndUse();
      expect(used.recorded).toHaveLength(2);
      const values = new Map(sales.map(({ key, value }) => [key, value]));
      expect(values.size).toBe(42);
      for (const suffix of [1001, 1002]) {
        const rows = sales.filter(({ key }) =>
          key.startsWith(`account.example-broker-${suffix}.trades.`),
        );
        expect(rows).toHaveLength(21);
        for (const { value } of rows)
          expect(value).toMatchObject({ quantity: 1, proceeds: 100, costBasis: 40 });
      }
      if (first) expect(values).toEqual(first);
      first = values;
    }
    expect(await lines()).toEqual({ listed: true, proceeds: 4200, basis: 1680, gain: 2520 });
  }, 20000);

  it.each([1, 2, 3])(
    "checks account %i against chat before using any part of the file",
    async (accountIndex) => {
      const { readAndUse, lines } = await open(
        accountIndex === 3 ? [5, 5, 5] : [5, 5],
        "distinct sales",
      );
      const { used, sales, uses } = await readAndUse(accountIndex);
      // $515 + $1,015 is $1,530. The second account must not add another $1,015 under a new slug.
      expect(used.failed[0]?.problem).toMatch(/already|another account/);
      expect(used.recorded).toHaveLength(0);
      expect(uses).toHaveLength(0);
      expect(sales).toHaveLength(5);
      expect(sales.every(({ key }) => key.startsWith("account.example-broker.trades."))).toBe(true);
      const proceeds = 500 * accountIndex + 15;
      expect(await lines()).toEqual({ listed: true, proceeds, basis: 200, gain: proceeds - 200 });
    },
  );

  it("keeps a repeat under the right account once and adds the other account", async () => {
    const { readAndUse, lines } = await open([5, 5], "distinct sales");
    const { used, sales } = await readAndUse(2, "example-broker-1002");
    expect(used.failed).toEqual([]);
    expect(new Set(sales.map(({ key }) => key)).size).toBe(10);
    expect(await lines()).toEqual({ listed: true, proceeds: 1530, basis: 400, gain: 1130 });
  });

  it("adds both distinct accounts when neither is already on the return", async () => {
    const { readAndUse, lines } = await open([5, 5], "distinct sales");
    const { used, sales } = await readAndUse();
    expect(used.failed).toEqual([]);
    expect(sales).toHaveLength(10);
    expect(await lines()).toEqual({ listed: true, proceeds: 1530, basis: 400, gain: 1130 });
  });

  it.each(["mask", "TIN format"] as const)(
    "keeps all 45 sales across a later page's %s",
    async (variant) => {
      const { readAndUse, lines } = await open([45], variant);
      const { readings, used, sales } = await readAndUse();
      expect(readings[0].problem).toBeNull();
      expect(readings[0].input).toMatchObject({ payer, accountNumber: account(1) });
      expect(used.recorded).toHaveLength(1);
      expect(sales).toHaveLength(45);
      expect(await lines()).toEqual({ listed: true, proceeds: 4500, basis: 1800, gain: 2700 });
    },
  );

  it("leaves section 1256 totals on the futures reader with no sale rows", async () => {
    const { readAndUse, calls } = await open([1], "futures");
    const { readings, used, sales } = await readAndUse();
    expect(sales).toHaveLength(0);
    expect(readings[0].input?.box11).toBe(200);
    expect(used.recorded).toHaveLength(1);
    expect(calls).toEqual(["describe_document", "ingest-1099-b-futures"]);
  });

  it("leaves Form 1099-DA on its existing reader", async () => {
    const { readAndUse, calls } = await open([1], "digital");
    const { readings, used } = await readAndUse();
    expect(readings[0].input?.form).toBe("1099-DA");
    expect(used.recorded).toHaveLength(1);
    expect(calls).toEqual(["describe_document", "ingest-1099-b"]);
  });

  it.each([
    ["early", "anthropic", /20 of 45 sales/],
    ["undercount", "anthropic", /20.*sales.*more/],
    ["payer", "anthropic", /20 of 45 sales/],
    ["different prefix", "anthropic", /40 of 45 sales/],
    ["another TIN", "anthropic", /40 of 45 sales/],
    ["repeat", "anthropic", /20 of 45 sales/],
    ["limit", "anthropic", /20 of 45 sales/],
    ["missing account", "anthropic", /0 sales.*account/],
    ["cut", "anthropic", /20 of 45 sales/],
    ["cut", "openai", /20 of 45 sales/],
    ["proceeds", "anthropic", /45 of 45 sales.*proceeds/],
    ["basis", "anthropic", /45 of 45 sales.*basis/],
    ["account", "anthropic", /21 of 46 sales/],
    ["clipped", "openai", /0 sales.*pages/],
  ] as Array<[Fault, "anthropic" | "openai", RegExp]>)(
    "rejects the whole reading on %s (%s)",
    async (fault, provider, message) => {
      const { readAndUse, calls } = await open(
        fault === "account" || fault === "missing account" ? [1, 45] : [45],
        fault,
        provider,
      );
      const { readings, used, sales } = await readAndUse();
      expect(sales).toHaveLength(0);
      expect(used.recorded).toHaveLength(0);
      expect(readings).toHaveLength(1);
      expect(readings[0].input).toBeNull();
      expect(readings[0].problem).toMatch(message);
      if (fault === "cut")
        expect(calls.filter((call) => call === "read_1099_b_rows")).toHaveLength(
          provider === "anthropic" ? 3 : 2,
        );
    },
  );
});
