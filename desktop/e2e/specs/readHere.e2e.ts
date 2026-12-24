/*
 * "Read documents on this computer" in the real window: the reader's Web Worker, its OCR engine
 * and the request to the model. A scripted server stands in for the model and keeps what it gets.
 */
import { $, browser, expect } from "@wdio/globals";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { invoke, openApp, openNewSampleReturn, screenshot } from "../support/app.ts";
import { desktopDir } from "../support/paths.ts";

/* A made-up W-2, and what of it no model may see. */
const W2 = join(desktopDir, "../cade/tests/fixtures/halvorsen_ng_2024/pdfs/fw2.pdf");
const PRIVATE = /3826|2917463|halvorsen|magnus|pinnacle|greenwood|2847|stuart|denver|80212|148273/i;
/* A file in a request: base64 of a PDF, a PNG or a JPEG, or a part that carries one. */
const FILE = /JVBERi0|iVBORw0|\/9j\/|image_url|"document"/;

interface Asked {
  messages: { role: string; content: unknown }[];
}

/* Records the SSN by the token that stands in the box of the W-2, and then says so. */
const requests: string[] = [];
let turns = 0;
function answerTo(body: string): object {
  requests.push(body);
  const { messages } = JSON.parse(body) as Asked;
  const [token] = /\[SSN-\d+\]/.exec(JSON.stringify(messages.at(-1))) ?? ["[SSN-1]"];
  if (messages.at(-1)!.role === "tool")
    return { content: `Recorded ${token}, turn ${(turns += 1)}.` };
  const input = {
    year: 2025,
    facts: [{ category: "identity", key: "identity.ssn", value: token, sourceNote: "W-2 box a" }],
  };
  const call = { name: "record-tax-facts", arguments: JSON.stringify(input) };
  return { tool_calls: [{ index: 0, id: `call-${requests.length}`, function: call }] };
}
const server = createServer((request, response) => {
  const chunks: Buffer[] = [];
  request.on("data", (chunk: Buffer) => chunks.push(chunk));
  request.on("end", () => {
    const delta = answerTo(Buffer.concat(chunks).toString());
    response.setHeader("content-type", "text/event-stream");
    response.end(`data: ${JSON.stringify({ choices: [{ delta }] })}\n\ndata: [DONE]\n\n`);
  });
});

const setting = (key: string, value: string) =>
  invoke("db_execute", {
    sql: `INSERT INTO desktop_settings (key, value) VALUES (?, ?)
          ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    params: [key, value],
  });

/* Attaches the W-2 as the person does, as it is or as a picture of its page. */
const attach = (kind: "pdf" | "png") =>
  browser.executeAsync(
    (base64: string, type: string, done: (problem?: string) => void) => {
      void (async () => {
        const bytes = Uint8Array.from(atob(base64), (byte) => byte.charCodeAt(0));
        let file = new File([bytes], "w2-halvorsen.pdf", { type: "application/pdf" });
        if (type === "png") {
          const modulePath = "/src/core/pdfjs.ts";
          const pdfjs = await (await import(modulePath)).loadPdfjs();
          const page = await (await pdfjs.getDocument({ data: bytes }).promise).getPage(1);
          const viewport = page.getViewport({ scale: 300 / 72 });
          const canvas = document.createElement("canvas");
          Object.assign(canvas, { width: viewport.width, height: viewport.height });
          const canvasContext = canvas.getContext("2d");
          await page.render({ canvas, canvasContext, viewport }).promise;
          const blob = await new Promise<Blob | null>((made) => canvas.toBlob(made, "image/png"));
          file = new File([blob!], "w2-halvorsen.png", { type: "image/png" });
        }
        const data = new DataTransfer();
        data.items.add(file);
        const input = document.querySelector<HTMLInputElement>('form input[type="file"]')!;
        input.files = data.files;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      })().then(
        () => done(),
        (error: unknown) => done(String(error)),
      );
    },
    readFileSync(W2).toString("base64"),
    kind,
  );

describe("Read documents on this computer", () => {
  let filingId = "";

  before(async () => {
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    await openApp();
    const { port } = server.address() as AddressInfo;
    await setting("provider", "custom");
    await setting("model", "scripted");
    await setting("customUrl", `http://127.0.0.1:${port}/v1`);
    filingId = await openNewSampleReturn();
  });
  after(async () => {
    await setting("readHere", "false");
    server.close();
  });

  /* How often the number on the W-2 was stored: as it is printed there, and no token. */
  const timesStored = async () => {
    const facts = await invoke<{ fact_value: string }[]>("db_query", {
      sql: "SELECT fact_value FROM tax_facts WHERE filing_id = ? AND fact_key = 'identity.ssn'",
      params: [filingId],
    });
    return facts.filter(({ fact_value }) => fact_value === '"666 47 3826"').length;
  };

  it("is off until the person turns it on, and says what it does not cover", async () => {
    await $('button[title^="Settings"]').click();
    const box = await $('#settings-documents input[type="checkbox"]');
    expect(await box.isSelected()).toBe(false);
    await box.click();
    await browser.waitUntil(async () => (await box.isSelected()) === true);
    await box.scrollIntoView();
    await screenshot("read-here-setting");
  });

  for (const kind of ["pdf", "png"] as const) {
    it(`gives the model the text of a ${kind}, and a tool the real number`, async () => {
      requests.length = 0;
      const answer = `turn ${turns + 1}.`;
      await $("nav").$("button*=Talk to Cade").click();
      await attach(kind);
      await $("button=Send").click();
      await browser.waitUntil(async () => (await $("main").getText()).includes(answer), {
        timeout: 90_000,
        timeoutMsg: "Cade did not answer.",
      });
      await screenshot(`read-here-${kind}`);
      expect(requests).toHaveLength(2);
      for (const request of requests) {
        expect(request).toContain("148,500.");
        expect(request).not.toMatch(FILE);
        expect(request).not.toMatch(PRIVATE);
      }
      expect(await timesStored()).toBe(turns);
    });
  }
});
