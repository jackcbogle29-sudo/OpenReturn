/*
 * A return with every answer in that the engine could not figure: Home, Overview and the
 * inspector must not show it as ready for review, and a PDF filled from it says so.
 */
import { decodePDFRawStream, PDFDocument, PDFRawStream, type PDFPage } from "@cantoo/pdf-lib";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { withEveryAnswer } from "../../cade/tests/integration/everyReturnFixtures";
import { loadScenario } from "../../engine/tests/scenarios/index";
import { draftFilename } from "../src/core/draftStatus";
import { handleEngineRequest } from "../src/engine/engine.worker";
import { returnStatus } from "../src/ui/format";

const BLANK_1040 = resolve(__dirname, "../../sources/2025/forms/federal/1040/blank.pdf");

async function summaryOf(name: string, without: (key: string) => boolean = () => false) {
  const { taxYear, facts, decisions } = withEveryAnswer(await loadScenario(name));
  const response = await handleEngineRequest({
    id: 1,
    type: "evaluate",
    inputs: {
      filing: { id: name, taxYear },
      facts: facts.filter(({ key }) => !without(key)),
      decisions: decisions.filter(({ decisionKey }) => !without(decisionKey)),
    },
  });
  if (!response.ok || response.type !== "evaluate") throw new Error("evaluate failed");
  return response.summary;
}

/* pdf-lib draws a text as the hex of its bytes. */
const STAMP = Buffer.from("UNFINISHED DRAFT. NOT FOR FILING.").toString("hex").toUpperCase();

function isStamped(page: PDFPage): boolean {
  const contents = page.node.normalizedEntries().Contents?.asArray() ?? [];
  return contents.some((ref) => {
    const stream = page.doc.context.lookup(ref);
    if (!(stream instanceof PDFRawStream)) return false;
    return Buffer.from(decodePDFRawStream(stream).decode()).includes(STAMP);
  });
}

/* Whether each page of Form 1040, filled from the return evaluated last, has the stamp. */
async function stampedPages(): Promise<boolean[]> {
  const response = await handleEngineRequest({
    id: 2,
    type: "renderForm",
    formId: "form-1040",
    blankPdfBytes: new Uint8Array(readFileSync(BLANK_1040)),
  });
  if (!response.ok || response.type !== "renderForm") throw new Error("render failed");
  return (await PDFDocument.load(response.pdfBytes)).getPages().map(isStamped);
}

describe("a return the engine could not figure", () => {
  it("is unfinished, not ready for review, and names why", async () => {
    const summary = await summaryOf("nesta");
    expect(summary).toMatchObject({
      readyToFile: false,
      pendingFactCount: 0,
      pendingDecisionCount: 0,
      notHandled: [{ reason: expect.stringContaining("uncollected social security tax") }],
    });
    expect(returnStatus(summary)).toBe("Unfinished");
    expect(draftFilename(summary, "form-1040")).toBe("2025-form-1040-unfinished.pdf");
    expect(await stampedPages()).toEqual([true, true]);
  }, 30_000);
});

describe("other returns", () => {
  it("are ready for review with every answer in and a result, with no mark on the PDF", async () => {
    const summary = await summaryOf("alex");
    expect(summary.notHandled).toEqual([]);
    expect(returnStatus(summary)).toBe("Ready for review");
    expect(draftFilename(summary, "form-1040")).toBe("2025-form-1040.pdf");
    expect(await stampedPages()).toEqual([false, false]);
  }, 30_000);

  it("are in progress while an answer is missing, and before the first calculation", async () => {
    const summary = await summaryOf("alex", () => true);
    expect(summary.notHandled).toEqual([]);
    expect(returnStatus(summary)).toBe("In progress");
    expect(returnStatus(null)).toBe("In progress");
  }, 30_000);

  it("are in progress, and marked, while a question that every return gets is open", async () => {
    for (const name of ["alex", "nesta"]) {
      const summary = await summaryOf(name, (key) => key.startsWith("estimated_tax."));
      expect(summary.pendingFacts).toContain("estimated_tax.payment.total");
      expect(summary.notHandled).toEqual([]);
      expect(returnStatus(summary)).toBe("In progress");
      expect(await stampedPages()).toEqual([true, true]);
    }
  }, 30_000);
});
