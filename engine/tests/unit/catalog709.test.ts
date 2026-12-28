import { PDFCheckBox, PDFDocument, PDFTextField } from "@cantoo/pdf-lib";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { buildCatalogFromFixtures, fixtureFileSchema } from "../../src/catalog.js";
import raw from "../../src/federal/709/catalog.json";
import { fillFromCatalog } from "../../src/render/fillFromCatalog.js";
import { ok, type AnyFormField } from "../../src/types.js";

it("writes and reads every real widget on the 2026 blank, including unused sections", async () => {
  const blankPdfBytes = await readFile(
    resolve(__dirname, "../../../sources/2026/forms/federal/709/blank.pdf"),
  );
  const blank = await PDFDocument.load(blankPdfBytes);
  const fieldsOnPaper = blank.getForm().getFields();
  const actual = fieldsOnPaper.filter((field) => !field.isReadOnly());
  const locked = fieldsOnPaper.filter((field) => field.isReadOnly());
  expect(locked).toHaveLength(87);
  const fixture = fixtureFileSchema.parse(raw);
  const catalog = buildCatalogFromFixtures([fixture]);
  const inventory = catalog.getFields("form-709");
  expect(inventory.length).toBe(1142);
  expect(new Set(inventory.map((row) => row.pdfWidgetName))).toEqual(
    new Set(actual.map((field) => field.getName())),
  );
  const fields = inventory.map((row, index) => {
    const value =
      row.valueType === "boolean"
        ? true
        : row.valueType === "numeric"
          ? 1
          : index === 6
            ? "TX"
            : String((index % 9) + 1);
    return {
      ...row,
      formFieldKind: row.formId + "." + row.valueType,
      result: ok(value, "synthetic widget test", []),
    } satisfies AnyFormField;
  });
  const filled = await fillFromCatalog({
    blankPdfBytes,
    form: { ...fixture.form, fields, mustFile: ok(true, "synthetic", []), missingInputs: [] },
    catalog,
    flatten: false,
  });
  expect(filled.warnings).toEqual([]);
  const pdf = (await PDFDocument.load(filled.pdfBytes)).getForm();
  for (const original of locked) {
    const field = pdf.getField(original.getName());
    expect(field.isReadOnly()).toBe(true);
    if (field instanceof PDFCheckBox && original instanceof PDFCheckBox)
      expect(field.isChecked()).toBe(original.isChecked());
    if (field instanceof PDFTextField && original instanceof PDFTextField)
      expect(field.getText()).toBe(original.getText());
  }
  for (const [index, row] of inventory.entries()) {
    const field = pdf.getField(row.pdfWidgetName!);
    const expected = fields[index]!.result;
    if (!expected.ok) throw new Error("bad field");
    if (field instanceof PDFCheckBox) expect(field.isChecked(), row.fieldId).toBe(true);
    else if (field instanceof PDFTextField)
      expect(field.getText(), row.fieldId).toBe(String(expected.value));
    else throw new Error(row.fieldId);
  }
}, 90000);
