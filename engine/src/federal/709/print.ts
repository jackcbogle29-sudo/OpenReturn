import { PDFCheckBox, PDFTextField, type PDFFont } from "@cantoo/pdf-lib";
import { openPdf, savePdf } from "../../render/pdfIo.js";

/*
 * The 709's name and address column is narrow. The width of the font's
 * kerned pairs understates the width drawn by the PDF's single Tj operator.
 * Measure each printed glyph instead so the last ZIP digit stays inside.
 */
function fit(field: PDFTextField, font: PDFFont) {
  const text = field.getText();
  if (!text || field.isCombed()) return;
  const size = Number(field.acroField.getDefaultAppearance()?.match(/([\d.]+)\s+Tf/)?.[1]);
  const box = field.acroField.getWidgets()[0]!.getRectangle();
  const width = [...text].reduce((total, glyph) => total + font.widthOfTextAtSize(glyph, 1), 0);
  const limit = (box.width - 5) / width;
  if (size > limit) field.setFontSize(limit);
}

export async function finishPdf(bytes: Uint8Array, flatten = true) {
  const pdf = await openPdf(bytes);
  if (pdf.getPageCount() !== 10 || pdf.getTitle() !== "2026 Form 709")
    throw new Error("Wrong Form 709 revision");
  const form = pdf.getForm();
  const font = form.getDefaultFont();
  for (const field of form.getFields()) {
    if (field.isReadOnly()) continue;
    // The IRS uses a font glyph some print viewers omit. Draw the check instead.
    if (field instanceof PDFCheckBox && field.isChecked()) field.defaultUpdateAppearances();
    if (field instanceof PDFTextField) fit(field, font);
  }
  if (flatten) form.flatten();
  return savePdf(pdf);
}
