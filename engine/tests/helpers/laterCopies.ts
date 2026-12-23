/*
 * A form's later copies on an evaluated return (render/renderCopies.ts): the
 * values one of them figures, and the pages the whole form prints.
 */

import { PDFDocument } from "@cantoo/pdf-lib";
import { readFile } from "node:fs/promises";
import { evaluateForm } from "../../src/engine.js";
import type { EvaluatedScenario } from "../../src/index.js";
import { catalog, getFormSpec } from "../../src/registry.js";
import { renderFormCopies } from "../../src/render/renderCopies.js";
import { blankPdfPath } from "./formPaths.js";

/* Reads a line of copy `index` (1 for the first later copy) by its key without the form's id. */
export function laterCopy(result: EvaluatedScenario, formId: string, index: number) {
  const { forms, ctx, filingInfo } = result;
  const others = [...forms].filter(([id]) => id !== formId);
  const { fields } = evaluateForm(
    formId,
    { ...ctx, filingInfo: getFormSpec(formId).copies?.select(filingInfo, index) },
    catalog,
    {
      fieldResults: new Map(
        others.flatMap(([, form]) => form.fields.map((each) => [each.fieldId, each.result])),
      ),
      formMustFiles: new Map([...forms].map(([id, form]) => [id, form.mustFile])),
      settling: true,
    },
  );
  return (id: string): unknown => {
    const found = fields.find((each) => each.fieldId === `${formId}.${id}`)?.result;
    return found?.ok ? found.value : undefined;
  };
}

/* The number of pages the form prints with all its copies. */
export async function pagesOf(result: EvaluatedScenario, formId: string): Promise<number> {
  const spec = getFormSpec(formId);
  const { ctx, forms } = result;
  const { pdfBytes } = await renderFormCopies({
    spec,
    form: forms.get(formId)!,
    ctx,
    catalog,
    blankPdfBytes: await readFile(
      blankPdfPath({ relativeDir: spec.relativeDir, taxYear: ctx.taxYear }),
    ),
    forms,
  });
  return (await PDFDocument.load(pdfBytes)).getPageCount();
}
