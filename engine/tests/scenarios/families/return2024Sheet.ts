/*
 * The official 2024 blanks as paper: each value is written where the form has
 * its own fill-in box, and the boxes themselves are left out. So the page is
 * flat, and drawText() records where each value stands.
 */

import {
  PDFDocument,
  PDFName,
  PDFTextField,
  StandardFonts,
  rgb,
  type PDFFont,
  type PDFPage,
} from "@cantoo/pdf-lib";
import { readFile } from "node:fs/promises";
import { formatDollars } from "../../../src/money.js";
import { blankPdfPath } from "../../helpers/formPaths.js";
import {
  BLACK,
  PAGE_H,
  PAGE_W,
  drawText,
  widthOf,
  type Ctx,
  type DrawnValue,
} from "../documents/draw.js";
import { GREY, TEST_MARK } from "../documents/layout.js";
import MAP from "./map2024.json" with { type: "json" };
import type { Form2024 } from "./return2024Lines.js";

export type BoxOf<Form extends Form2024> = keyof (typeof MAP)[Form]["boxes"];

/*
 * The packet being drawn. The IRS form fills in blue Helvetica. A preparer's
 * software prints in black Courier.
 */
export interface Book {
  doc: PDFDocument;
  drawn: DrawnValue[];
  letter: PDFFont;
  letterBold: PDFFont;
  fill: PDFFont;
  color: ReturnType<typeof rgb>;
}

export async function openBook(software: boolean): Promise<Book> {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const printed = new Date(Date.UTC(2025, 2, 14));
  doc.setCreationDate(printed);
  doc.setModificationDate(printed);
  doc.setSubject(TEST_MARK);
  return {
    doc,
    drawn: [],
    letter: await doc.embedFont(StandardFonts.TimesRoman),
    letterBold: await doc.embedFont(StandardFonts.TimesRomanBold),
    fill: await doc.embedFont(software ? StandardFonts.Courier : StandardFonts.Helvetica),
    color: software ? BLACK : rgb(0, 0, 0.5),
  };
}

export async function closeBook(book: Book): Promise<{ pdf: Uint8Array; drawn: DrawnValue[] }> {
  for (const page of book.doc.getPages()) {
    const ctx: Ctx = { page, reg: book.letter, bold: book.letter, italic: book.letter };
    drawText(ctx, TEST_MARK, 36, PAGE_H - 14, { size: 5, color: GREY });
  }
  return { pdf: await book.doc.save(), drawn: book.drawn };
}

/* A page that is no form: a letter, or a table in the font of the amounts. */
export function addPlainPage(book: Book, kind: "letter" | "table"): Ctx {
  const page = book.doc.addPage([PAGE_W, PAGE_H]);
  const [reg, bold] = kind === "letter" ? [book.letter, book.letterBold] : [book.fill, book.fill];
  return { page, reg, bold, italic: reg, drawn: book.drawn };
}

interface Box {
  page: number;
  left: number;
  bottom: number;
  width: number;
  height: number;
  /* The number of digits of a box that is split into one cell for each. */
  cells?: number;
}

function boxesOf(blank: PDFDocument): Map<string, Box> {
  const boxes = new Map<string, Box>();
  for (const field of blank.getForm().getFields()) {
    const name = field.getName();
    const { x: left, y: bottom, width, height } = field.acroField.getWidgets()[0].getRectangle();
    const cells =
      field instanceof PDFTextField && field.isCombed() ? field.getMaxLength() : undefined;
    const page = Number(/\bPage(\d)\[0\]/.exec(name)?.[1]) - 1;
    boxes.set(name, { page, left, bottom, width, height, cells });
  }
  return boxes;
}

/* A checked box. */
export const MARK = "X";

const INSET = 2.5;
const SIZE = 9;

/* The value's baseline, for capitals in the middle of the box, or on the last line of a tall one. */
const baselineOf = (box: Box, size: number): number =>
  box.height > 18 ? box.bottom + 3 : box.bottom + (box.height - size * 0.72) / 2;

/* A value with no field is a printed word that no one has to read back. */
export type Cell = [value: string | number | undefined, field?: string];

export interface Sheet<Form extends Form2024> {
  /* Writes in a named box of the map. `field` is the value's path in the prior-year facts. */
  write(box: BoxOf<Form>, text: string | undefined, field: string): void;
  check(box: BoxOf<Form>, field: string): void;
  /* Writes a row of a list, one cell for each column. An amount goes to the right. */
  row(widgets: readonly string[], cells: ReadonlyArray<Cell | undefined>): void;
  amounts(lines: Partial<Record<string, number>>, path: string): void;
}

export const amountText = (amount: number): string =>
  amount < 0 ? `(${formatDollars(-amount)})` : formatDollars(amount);

/* Adds the form's pages to the book. `pages` (from 1) picks some of them. */
export async function addForm<Form extends Form2024>(
  book: Book,
  form: Form,
  pages?: number[],
): Promise<Sheet<Form>> {
  const map: {
    folder: string;
    lines: Partial<Record<string, string>>;
    negative: readonly string[];
    boxes: Partial<Record<string, string>>;
  } = MAP[form];
  const blank = await PDFDocument.load(
    await readFile(blankPdfPath({ relativeDir: map.folder, taxYear: 2024 })),
    { preserveXFA: true }, // else the library warns that it drops the form data we leave out anyway
  );
  const boxes = boxesOf(blank);
  for (const page of blank.getPages()) page.node.delete(PDFName.of("Annots"));
  const wanted = pages?.map((page) => page - 1) ?? blank.getPageIndices();
  const sheets = new Map<number, PDFPage>();
  for (const [i, page] of (await book.doc.copyPages(blank, wanted)).entries()) {
    sheets.set(wanted[i], book.doc.addPage(page));
  }

  const find = (widget: string): Box => {
    const tail = `.${widget}${widget.endsWith("]") ? "" : "[0]"}`;
    const names = [...boxes.keys()].filter((name) => name.endsWith(tail));
    if (names.length !== 1) throw new Error(`2024 ${form}: ${names.length} boxes for ${widget}`);
    return boxes.get(names[0]) as Box;
  };
  const ctxOf = (box: Box): Ctx => {
    const page = sheets.get(box.page);
    if (page === undefined) throw new Error(`2024 ${form}: page ${box.page + 1} is left out`);
    return { page, reg: book.fill, bold: book.fill, italic: book.fill, drawn: book.drawn };
  };

  function put(
    widget: string,
    text: string,
    field: string | undefined,
    align: "left" | "right" | "center",
  ) {
    const box = find(widget);
    const ctx = ctxOf(box);
    if (box.cells !== undefined) {
      drawCells(book, ctx, box, text, field);
      return;
    }
    const inset = align === "center" ? 0 : INSET;
    const room = box.width - 2 * inset;
    const size = Math.min(SIZE, (SIZE * room) / widthOf(book.fill, text, SIZE));
    const spare = room - widthOf(book.fill, text, size);
    const left =
      box.left + inset + (align === "right" ? spare : align === "center" ? spare / 2 : 0);
    const top = PAGE_H - baselineOf(box, size) - size;
    drawText(ctx, text, left, top, { size, field, color: book.color });
  }

  return {
    write(box, text, field) {
      if (text) put(map.boxes[box as string] as string, text, field, "left");
    },
    check(box, field) {
      put(map.boxes[box as string] as string, MARK, field, "center");
    },
    row(widgets, cells) {
      cells.forEach((cell, i) => {
        const [value, field] = cell ?? [];
        if (typeof value === "number") put(widgets[i], amountText(value), field, "right");
        else if (value) put(widgets[i], value, field, value === MARK ? "center" : "left");
      });
    },
    amounts(lines, path) {
      for (const [line, amount] of Object.entries(lines)) {
        if (amount === undefined) continue;
        const text = map.negative.includes(line) ? formatDollars(-amount) : amountText(amount);
        put(map.lines[line] as string, text, `${path}.${line}`, "right");
      }
    },
  };
}

/* One character in each cell, recorded as one value. */
function drawCells(book: Book, ctx: Ctx, box: Box, digits: string, field?: string): void {
  const cell = box.width / (box.cells as number);
  const top = PAGE_H - baselineOf(box, SIZE) - SIZE;
  const plain: Ctx = { ...ctx, drawn: undefined };
  const lefts = [...digits].map((digit, i) => {
    const left = box.left + i * cell + (cell - widthOf(book.fill, digit, SIZE)) / 2;
    drawText(plain, digit, left, top, { size: SIZE, color: book.color });
    return left;
  });
  const right = (lefts.at(-1) as number) + widthOf(book.fill, digits.slice(-1), SIZE);
  if (field === undefined) return;
  book.drawn.push({
    field,
    text: digits,
    page: book.doc.getPages().indexOf(ctx.page) + 1,
    box: [lefts[0], top + SIZE * 0.28, right - lefts[0], SIZE * 0.72],
  });
}
