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
import type { ModelConfig } from "../src/core/llm";
import { studyStateOf } from "../src/core/returnStudy";
import type { DesktopKernel } from "../src/kernel/types";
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

async function checkBothScreens(
  kernel: DesktopKernel,
  model: ModelConfig,
  guidance: string,
  askDetail: RegExp,
  readingDetail: RegExp,
) {
  await connectCade(kernel);
  connectCanon(kernel, model);
  const question = await askQuestion({
    threadId: null,
    question: "What is the standard deduction?",
    jurisdictions: ["federal"],
    onStage: () => {},
  });
  const [saved] = (await readAskThread(question.id))!.turns;
  for (const turn of [question.turns[0], saved]) {
    expect(turn.error).toMatch(askDetail);
    const html = renderToStaticMarkup(createElement(AskAnswer, { turn, onOpenLaw: () => {} }));
    expect.soft(html.replaceAll("&#x27;", "'")).toContain(guidance);
    expect.soft(html).not.toMatch(/fixture|[{}]/i);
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
  expect(readings[0].problem).toMatch(readingDetail);
  const state = studyStateOf(stored, readings);
  expect(state.kind === "problem" && modelErrorText(state.problem)).toBe(guidance);
}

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
    const raw = status === null ? unreachable : `Provider returned HTTP ${status}: ${body}`;
    const chat = modelErrorText(new Error(raw));
    expect(chat).toContain(guidance);
    expect.soft(chat).not.toMatch(/fixture|[{}]/);

    await checkBothScreens(kernel, model, chat, /fixture/, /fixture/);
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

  const unreadable = "We couldn't read the model's answer, so try again or pick another model.";

  it.each([
    ["anthropic", "wrong shape"],
    ["ollama", "wrong shape"],
    ["anthropic", "plain text"],
    ["ollama", "plain text"],
  ] as const)(
    "explains a successful %s response with %s and keeps the diagnostic",
    async (provider, kind) => {
      const shape = kind === "wrong shape";
      const text = shape
        ? JSON.stringify({ queries: "fixture", pages: "fixture" })
        : "Fixture text";
      const response =
        provider === "anthropic"
          ? { stop_reason: "end_turn", content: [{ type: "text", text }] }
          : { choices: [{ message: { content: text } }] };
      const kernel = await createSqliteKernel({
        onJsonRequest: async () => ({ status: 200, body: JSON.stringify(response) }),
      });
      await checkBothScreens(
        kernel,
        { ...model, provider },
        unreadable,
        shape ? /"queries"/ : /Fixture/,
        shape ? /"pages"/ : /Fixture/,
      );
    },
  );

  it.each([
    '[{"expected":"array","code":"invalid_type","path":["queries"],"message":"fixture"}]',
    '[{"code":"invalid_type","path":["pages"],"message":"fixture"}]',
    `Unexpected token 'F', "Fixture t"... is not valid JSON`,
    "Unexpected token F in JSON at position 0",
    "Expected property name or '}' in JSON at position 1 (line 1 column 2)",
    "Unexpected end of JSON input",
    'JSON Parse error: Unexpected identifier "Fixture"',
    "SyntaxError: JSON Parse error: Unexpected EOF",
  ])("recognizes an older parser diagnostic in Ask or Analyze: %s", (detail) => {
    expect(modelErrorText("The answer failed: " + detail)).toBe(unreadable);
    expect(modelErrorText(detail)).toBe(unreadable);
  });

  it.each([
    "Could not open the file.",
    "The answer failed: The question was not saved.",
    "The settings file is not valid JSON",
    "Unexpected token in the file name.",
    '[{"code":"local","message":"The file could not be opened."}]',
  ])("leaves an app error alone: %s", (message) => expect(modelErrorText(message)).toBe(message));
});
