import { evaluateScenario } from "@openreturn/engine";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { connectCade } from "../src/core/cade";
import { analyzeAsFiledReturn, analyzeDocument } from "../src/core/documentAnalysis";
import { DocumentShelf } from "../src/core/documentShelf";
import { DEFAULT_DESKTOP_SETTINGS, FilingStore } from "../src/core/filingStore";
import { type ModelConfig } from "../src/core/llm";
import { extractPriorYearReturn, ingestPriorYearReturnPdf } from "../src/core/priorYearIngest";
import { displayPlan } from "../src/core/readHere";
import { serializeEvaluation } from "../src/engine/engine.worker";
import type { DesktopKernel } from "../src/kernel/types";
import { OverviewView } from "../src/ui/OverviewView";
import { createSqliteKernel } from "./support/sqliteKernel";

let kernel: DesktopKernel;
let store: FilingStore;
const model: ModelConfig = {
  provider: "custom",
  model: "scripted",
  baseUrl: "http://127.0.0.1/v1",
};
const filename = "synthetic.pdf";
const pdfBytes = new TextEncoder().encode("%PDF-1.7");
beforeEach(async () => {
  kernel = await createSqliteKernel();
  kernel.llm.streamRequest = vi.fn().mockRejectedValue(new Error("Unexpected model request"));
  await connectCade(kernel);
  store = new FilingStore(kernel);
  await store.saveSettings({ ...DEFAULT_DESKTOP_SETTINGS, readHere: true });
});
afterEach(async () => {
  await store.saveSettings(DEFAULT_DESKTOP_SETTINGS);
});

it("keeps the refusal visible for a prior-year PDF dropped on the return", async () => {
  const filing = await store.createFiling(2025, "Synthetic return");
  const filingId = filing.id;
  await expect(
    ingestPriorYearReturnPdf({
      kernel,
      store,
      model,
      filingId,
      filingTaxYear: 2025,
      filename,
      pdfBytes,
    }),
  ).rejects.toThrow("Reading last year's return is off");
  const [failed] = await store.listPriorYearRuns(filingId);
  expect(failed).toMatchObject({
    status: "failed",
    error: expect.stringContaining("Read documents on this computer"),
    factsWritten: [],
  });
  const summary = serializeEvaluation(
    evaluateScenario({
      filing: { id: filingId, taxYear: 2025 },
      facts: [],
      decisions: [],
    }),
    0,
  );
  for (const hasPriorYearReturn of [false, true]) {
    const page = renderToStaticMarkup(
      createElement(OverviewView, {
        filing,
        summary: { ...summary, priorYear: { ...summary.priorYear, hasPriorYearReturn } },
        openQuestions: [],
        documentsToUse: 0,
        priorYearRuns: [failed],
        priorYearBusyStage: null,
        onUploadPriorYearPdf: vi.fn(),
        onAttachRequiredDoc: vi.fn(),
        onNavigate: vi.fn(),
        onSelectForm: vi.fn(),
      }),
    );
    expect(page).toContain("Read documents on this computer");
    expect(page.includes("from the previous upload")).toBe(hasPriorYearReturn);
  }
  expect(kernel.llm.streamRequest).not.toHaveBeenCalled();
});
it("refuses a prior return before trying to extract the pages", async () => {
  await expect(extractPriorYearReturn({ kernel, model, filename, pdfBytes })).rejects.toThrow(
    "Reading last year's return is off",
  );
  expect(kernel.llm.streamRequest).not.toHaveBeenCalled();
});
it.each([
  ["The Documents page", analyzeDocument],
  ["Analyze a Return", analyzeAsFiledReturn],
] as const)("explains why %s is off", async (name, analyze) => {
  const shelf = new DocumentShelf(kernel);
  const { document } = await shelf.addFile({ profile: "you", filename, bytes: pdfBytes });
  await analyze({ kernel, model, shelf, document });
  const [failed] = await shelf.listDocuments("you");
  expect(failed).toMatchObject({
    status: "failed",
    error: expect.stringContaining(name + " is off"),
  });
  expect(kernel.llm.streamRequest).not.toHaveBeenCalled();
});
it("displays the current return's words without changing stored plan text", () => {
  const raw = [
    { id: "1", title: "Review [NAME-1]", status: "doing" as const, note: "Verify [SSN-1]" },
  ];
  const display = (name: string) =>
    displayPlan(raw, (text) => text.replace("[NAME-1]", name).replace("[SSN-1]", "…0091"));
  expect(display("Willow")[0]).toMatchObject({ title: "Review Willow", note: "Verify …0091" });
  expect(display("Elm")[0].title).toBe("Review Elm");
  expect(raw[0]).toMatchObject({ title: "Review [NAME-1]", note: "Verify [SSN-1]" });
});
