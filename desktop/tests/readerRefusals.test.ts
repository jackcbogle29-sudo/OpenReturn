import { runInNewContext } from "node:vm";
import { build } from "vite";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { EVALS, startRun } from "../evals/runs";
import { connectCade } from "../src/core/cade";
import { analyzeAsFiledReturn, analyzeDocument } from "../src/core/documentAnalysis";
import { DocumentShelf } from "../src/core/documentShelf";
import { readReturnPdf } from "../src/core/filedReturn";
import { DEFAULT_DESKTOP_SETTINGS, FilingStore } from "../src/core/filingStore";
import { type ModelConfig } from "../src/core/llm";
import { displayPlan, followReadHere } from "../src/core/readHere";
import type { DesktopKernel } from "../src/kernel/types";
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
  kernel.llm.jsonRequest = vi.fn().mockRejectedValue(new Error("Unexpected model request"));
  await connectCade(kernel);
  store = new FilingStore(kernel);
  await store.saveSettings({ ...DEFAULT_DESKTOP_SETTINGS, readHere: true });
});
afterEach(async () => {
  await store.saveSettings(DEFAULT_DESKTOP_SETTINGS);
});

it("stops the shared filed-return reader and its window evaluation before opening a PDF", async () => {
  const explanation = "Reading last year's return is off";
  await expect(readReturnPdf({ kernel, model, filename, bytes: pdfBytes })).rejects.toThrow(
    explanation,
  );
  // An evaluation can start in a fresh page before the settings panel has loaded.
  followReadHere(false);
  const load = vi
    .spyOn(
      EVALS.find((one) => one.id === "prior-year")!,
      "load",
    )
    .mockResolvedValue([]);
  try {
    const run = await startRun({ kernel, model, evalId: "prior-year", scope: "short" });
    expect(run).toMatchObject({ status: "failed", error: expect.stringContaining(explanation) });
    // A change made in the open app wins over an older preference still on disk.
    await store.saveSettings(DEFAULT_DESKTOP_SETTINGS);
    followReadHere(true);
    const again = await startRun({ kernel, model, evalId: "prior-year", scope: "short" });
    expect(again.error).toContain(explanation);
    expect(load).not.toHaveBeenCalled();
  } finally {
    load.mockRestore();
  }
  expect(kernel.llm.jsonRequest).not.toHaveBeenCalled();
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
  expect(kernel.llm.jsonRequest).not.toHaveBeenCalled();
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

/*
 * Vite replaces process.env in a browser build. Exercise the actual setting and Cade's
 * check together in the emitted script. Only the unrelated display dependencies are stubs.
 */
it("keeps the saved switch and the file gate together in the production page", async () => {
  const result = await build({
    configFile: false,
    envFile: false,
    publicDir: false,
    logLevel: "silent",
    build: {
      write: false,
      rollupOptions: {
        input: "src/core/readHere.ts",
        preserveEntrySignatures: "strict",
        external: /@openreturn\/engine|\/idVault$|\/redact\//,
        output: { format: "cjs" },
      },
    },
  });
  if (!("output" in result)) throw new Error("Expected one build of the settings page");
  const [script] = result.output;
  const page = {} as typeof import("../src/core/readHere");
  runInNewContext(script.code, { exports: page, require: () => ({}) });
  expect(page.isReadHere()).toBe(false);
  page.followReadHere(true);
  expect(page.isReadHere()).toBe(true);
  expect(() => page.stopIfReadHere("Reading")).toThrow(/Enter the figures by hand/);
  page.followReadHere(false);
  expect(page.isReadHere()).toBe(false);
  expect(() => page.stopIfReadHere("Reading")).not.toThrow();
});
