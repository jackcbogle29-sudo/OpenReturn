import { PDFCheckBox, PDFTextField, StandardFontEmbedder, type PDFFont } from "@cantoo/pdf-lib";
import type { Catalog } from "../../catalog.js";
import { openPdf, savePdf } from "../../render/pdfIo.js";
import type { EvaluatedForm } from "../../types.js";
import { amount } from "./tax.js";
import type { Form709 } from "./types.js";

export class PrintStop extends Error {}

// pdf-lib substitutes a question mark for a letter outside its Helvetica encoding.
const helvetica = StandardFontEmbedder.for(
  "Helvetica" as Parameters<typeof StandardFontEmbedder.for>[0],
);
const supported = new Set(helvetica.encoding.supportedCodePoints);

export function unprintable(paper: Partial<Form709>) {
  for (const [name, value] of Object.entries(paper))
    if (
      typeof value === "string" &&
      [...value].some((glyph) => !supported.has(glyph.codePointAt(0)!))
    )
      return name;
}

/*
 * The PDF draws individual glyphs without kerning. Also measure the kerned
 * string: pdf-lib wraps on that width when it writes the appearance.
 */
function width(text: string, font: PDFFont) {
  const glyphs = [...text].reduce((total, glyph) => total + font.widthOfTextAtSize(glyph, 1), 0);
  return Math.max(glyphs, font.widthOfTextAtSize(text, 1));
}

function wrap(text: string, room: number, font: PDFFont) {
  let best;
  let limit = 6;
  for (const match of text.matchAll(/[ -]/g)) {
    const split = match.index! + 1;
    const first = text.slice(0, split).trimEnd();
    const second = text.slice(split);
    if (!first || !second) continue;
    const size = room / Math.max(width(first, font), width(second, font));
    if (size < limit) continue;
    best = { lines: first + "\n" + second, size };
    limit = size;
  }
  return best;
}

function fit(field: PDFTextField, font: PDFFont, label: string) {
  const text = field.getText();
  if (!text) return;
  const box = field.acroField.getWidgets()[0]!.getRectangle();
  const room = box.width - 5;
  const size = Math.min(9, room / width(text, font));
  // The 18-point rows have two baselines, 1.2 font heights apart, plus descenders.
  const twoLines = Math.min(6.5, (box.height - 3) / (2.4 * font.heightAtSize(1)));
  if (size < twoLines && twoLines >= 6 && size >= 3) {
    const layout = wrap(text, room, font);
    if (layout) {
      field.enableMultiline();
      field.setText(layout.lines);
      field.setFontSize(Math.min(layout.size, twoLines));
      return;
    }
  }
  if (size < 6) throw new PrintStop(label + " cannot fit at 6 points. Have a preparer finish.");
  field.setFontSize(size);
}

export async function finishPdf(
  bytes: Uint8Array,
  evaluated: EvaluatedForm,
  catalog: Catalog,
  flatten = true,
) {
  const pdf = await openPdf(bytes);
  if (pdf.getPageCount() !== 10 || pdf.getTitle() !== "2026 Form 709")
    throw new Error("Wrong Form 709 revision");
  const form = pdf.getForm();
  const font = form.getDefaultFont();
  const inventory = new Map(
    catalog.getFields("form-709").map((item) => [item.pdfWidgetName, item]),
  );
  for (const field of form.getFields()) {
    if (field.isReadOnly()) continue;
    // The IRS uses a font glyph some print viewers omit. Draw the check instead.
    if (field instanceof PDFCheckBox && field.isChecked()) field.defaultUpdateAppearances();
    if (!(field instanceof PDFTextField) || !field.getText()) continue;
    const item = inventory.get(field.getName())!;
    // The shared filler may have stripped the decimal point for the 12-character Schedule A total.
    if (item.valueType === "numeric" && item.maxLength) {
      const result = evaluated.fields.find((entry) => entry.fieldId === item.fieldId)!.result;
      if (result.ok && typeof result.value === "number") {
        const text = amount(result.value);
        if (text.length > item.maxLength) {
          field.setMaxLength(text.length);
          field.setText(text);
        }
      }
    }
    fit(field, font, item.label);
  }
  if (flatten) form.flatten();
  return savePdf(pdf);
}
