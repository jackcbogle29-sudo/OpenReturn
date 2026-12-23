import { PDFDocument } from "@cantoo/pdf-lib";
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import type { FilingInfo } from "../../src/filingInfo.js";
import type { LaterCopyPages } from "../../src/formSpec.js";
import { catalog, getFormSpec } from "../../src/registry.js";
import { renderFormCopies } from "../../src/render/renderCopies.js";
import { blankPdfPath } from "../helpers/formPaths.js";
import { scenarioHarness } from "../helpers/scenarioHarness.js";
import { loadScenario } from "../scenarios/index.js";

const FORM = "schedule-e";

const base = await loadScenario("lan");
const { result } = scenarioHarness(base, { formId: FORM }).evaluate();
const spec = getFormSpec(FORM);

/* The pages of Schedule E (two in the blank form) printed as three copies. */
async function pagesOfThreeCopies(laterCopyPages?: LaterCopyPages<FilingInfo>): Promise<number> {
  const { pdfBytes, copies } = await renderFormCopies({
    spec: {
      ...spec,
      copies: { count: () => 3, select: (info) => info, laterCopyPages },
    },
    form: result.forms.get(FORM)!,
    ctx: result.ctx,
    catalog,
    blankPdfBytes: await readFile(
      blankPdfPath({ relativeDir: spec.relativeDir, taxYear: base.taxYear }),
    ),
    forms: result.forms,
  });
  expect(copies).toBe(3);
  return (await PDFDocument.load(pdfBytes)).getPageCount();
}

describe("the pages a later copy appends", () => {
  it("are every page, the pages of one list, or each copy's own", async () => {
    expect(await pagesOfThreeCopies()).toBe(6);
    expect(await pagesOfThreeCopies([1])).toBe(4);
    const asked: Array<[string | undefined, number]> = [];
    const own = (info: FilingInfo | undefined, index: number) => {
      asked.push([info?.filingStatus, index]);
      return index === 1 ? [0, 1] : [1];
    };
    expect(await pagesOfThreeCopies(own)).toBe(5);
    expect(asked).toEqual([
      ["married_filing_jointly", 1],
      ["married_filing_jointly", 2],
    ]);
  });
});
