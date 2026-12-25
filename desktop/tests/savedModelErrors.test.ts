/* Ask and Analyze save a different error from chat's, even on the same model server. */
import { PDFDocument } from "@cantoo/pdf-lib";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { connectCanon } from "../src/canonHost";
import { askQuestion, readAskThread } from "../src/core/askTurn";
import { connectCade } from "../src/core/cade";
import { analyzeAsFiledReturn } from "../src/core/documentAnalysis";
import { DocumentShelf } from "../src/core/documentShelf";
import { studyStateOf } from "../src/core/returnStudy";
import { AskAnswer } from "../src/ui/AskAnswer";
import { modelErrorText } from "../src/ui/format";
import { createSqliteKernel } from "./support/sqliteKernel";

/* The synthetic PDF has one blank page. Node has no canvas. */
vi.mock("../src/core/pdfRasterizer", () => ({
  renderPdfPages: async () => [{ pageNumber: 1, pngBase64: "picture" }],
}));

const model = { provider: "ollama" as const, model: "test-model" };
const unreachable = "error sending request for url (https://example.invalid:9000/fixture)";
const body = JSON.stringify({ error: { message: "fixture detail" } });

describe("model failures when a person reopens a question or a return", () => {
  it.each([
    [401, "did not accept the API key"],
    [402, "no credit left"],
    [503, "Try again in a few minutes"],
    [413, "too large for this model"],
    [null, "https://example.invalid:9000 did not answer"],
  ] as const)("gives the same guidance as chat for status %s", async (status, guidance) => {
    const kernel = await createSqliteKernel({
      onJsonRequest: async () => {
        if (status === null) throw new Error(unreachable);
        return { status, body };
      },
    });
    await connectCade(kernel);
    connectCanon(kernel, model);
    const raw = status === null ? unreachable : `Provider returned HTTP ${status}: ${body}`;
    const chat = modelErrorText(new Error(raw));
    expect(chat).toContain(guidance);
    expect.soft(chat).not.toMatch(/fixture|[{}]/);

    const question = await askQuestion({
      threadId: null,
      question: "What is the standard deduction?",
      jurisdictions: ["federal"],
      onStage: () => {},
    });
    const [saved] = (await readAskThread(question.id))!.turns;
    for (const turn of [question.turns[0], saved]) {
      expect(turn.error).toContain("fixture");
      const html = renderToStaticMarkup(createElement(AskAnswer, { turn, onOpenLaw: () => {} }));
      expect.soft(html.replaceAll("&#x27;", "'")).toContain(chat);
      expect.soft(html).not.toMatch(/fixture|[{}]/);
    }

    const shelf = new DocumentShelf(kernel);
    const pdf = await PDFDocument.create();
    pdf.addPage();
    const { document } = await shelf.addFile({
      profile: "study",
      filename: "blank.pdf",
      bytes: await pdf.save(),
    });
    await analyzeAsFiledReturn({ kernel, shelf, document, model });
    const [stored] = await shelf.listDocuments("study");
    const readings = await shelf.listReadings("study");
    expect(readings[0].problem).toContain("fixture");
    const state = studyStateOf(stored, readings);
    expect(state.kind === "problem" && modelErrorText(state.problem)).toBe(chat);
  });

  it.each([
    "The answer failed: Judge failed",
    "Anthropic judge failed",
    "The answer failed: Ask — Answerer",
    "prior-year-federal_core",
  ])("recognizes a clipped body saved by %s", (name) => {
    const saved = `${name} (429): {"error":{"type":"insufficient_quota","message":"fixture`;
    expect(modelErrorText(saved)).toBe(modelErrorText("Provider returned HTTP 402: "));
  });

  it("omits the model's words saved with an older scan", () => {
    const problem = 'The model did not return a reading. It said: "fixture detail"';
    expect(modelErrorText(problem)).toBe("The model did not return a reading.");
  });

  it("shows just the origin of an unreachable server", () => {
    const address = "https://label@example.invalid:9000/fixture?mode=test#page";
    expect(modelErrorText(`error sending request for url (${address})`)).toBe(
      modelErrorText(unreachable),
    );
  });

  it("omits the address when the server URL is unreadable", () => {
    expect(modelErrorText("error sending request for url (fixture)")).toMatch(
      /^The model server did not answer\./,
    );
  });

  it.each(["Could not open the file.", "The answer failed: The question was not saved."])(
    "leaves an app error alone: %s",
    (message) => expect(modelErrorText(message)).toBe(message),
  );
});
