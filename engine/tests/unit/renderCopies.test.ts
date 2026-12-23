import { PDFDocument } from "@cantoo/pdf-lib";
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import type { FormSpec } from "../../src/formSpec.js";
import { catalog, getFormSpec } from "../../src/registry.js";
import { renderFormCopies } from "../../src/render/renderCopies.js";
import { blankPdfPath } from "../helpers/formPaths.js";
import { scenarioHarness } from "../helpers/scenarioHarness.js";
import { loadScenario } from "../scenarios/index.js";

const FORM = "schedule-e";

const base = await loadScenario("lan");
const { result } = scenarioHarness(base, { formId: FORM }).evaluate();
const spec = getFormSpec(FORM);

/* Schedule E (two pages in the blank form) printed as three copies. */
async function threeCopies(later: Partial<NonNullable<FormSpec["copies"]>>) {
  const { pdfBytes, copies } = await renderFormCopies({
    spec: { ...spec, copies: { count: () => 3, select: (info) => info, ...later } },
    form: result.forms.get(FORM)!,
    ctx: result.ctx,
    catalog,
    blankPdfBytes: await readFile(
      blankPdfPath({ relativeDir: spec.relativeDir, taxYear: base.taxYear }),
    ),
    forms: result.forms,
  });
  return { copies, pages: (await PDFDocument.load(pdfBytes)).getPageCount() };
}

/* lan has one S corporation K-1: line 28 row A on page 2, and nothing on page 1. */
describe("the pages a later copy appends", () => {
  it("are every page, or the pages of the form's list", async () => {
    expect(await threeCopies({})).toEqual({ copies: 3, pages: 6 });
    expect(await threeCopies({ laterCopyPages: [1] })).toEqual({ copies: 3, pages: 4 });
  });

  it("are the ones on which a line of laterCopyLines has a value", async () => {
    const lines = (part: string) => ({ laterCopyLines: (id: string) => id.includes(part) });
    expect(await threeCopies(lines(".28_row_a_"))).toEqual({ copies: 3, pages: 4 });
    expect(await threeCopies(lines(".28_row_d_"))).toEqual({ copies: 1, pages: 2 });
  });
});
