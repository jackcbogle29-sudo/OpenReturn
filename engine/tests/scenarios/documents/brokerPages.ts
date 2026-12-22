/*
 * Tables that run over several pages, for the statements of a broker or an
 * exchange: a page head on every page, "(continued)" titles, "Page x of y".
 */

import type { PDFFont } from "@cantoo/pdf-lib";
import { PAGE_H, PAGE_W, SHADE, drawText, wrapText, type Ctx } from "./draw.js";

/* A value with its field name is recorded; plain text (a label, a sign) is not. */
export type Part = string | { text: string; field: string };
export type Cell = Part | readonly Part[];
export type Color = typeof SHADE;

export interface CellOpts {
  size: number;
  bold?: boolean;
  right?: boolean;
  color?: Color;
}

/* The font's own width subtracts kerning, which pdf-lib does not draw. */
const inkWidth = (font: PDFFont, text: string, size: number) =>
  [...text].reduce((width, char) => width + font.widthOfTextAtSize(char, size), 0);

const partsOf = (cell: Cell) =>
  (typeof cell === "string" || "text" in cell ? [cell] : cell).map((part) =>
    typeof part === "string" ? { text: part } : part,
  );

export function cellWidth(ctx: Ctx, cell: Cell, size: number, bold = false): number {
  const text = partsOf(cell).map((part) => part.text);
  return inkWidth(bold ? ctx.bold : ctx.reg, text.join(""), size);
}

/* One line, its parts one after the other. A line too long for the width gets smaller type. */
export function drawCell(
  ctx: Ctx,
  cell: Cell,
  xPos: number,
  yPos: number,
  width: number,
  opts: CellOpts,
) {
  const full = cellWidth(ctx, cell, opts.size, opts.bold);
  const size = full > width ? (opts.size * width) / full : opts.size;
  let xPart = opts.right ? xPos + width - Math.min(full, width) : xPos;
  for (const part of partsOf(cell)) {
    drawText(ctx, part.text, xPart, yPos + opts.size - size, { ...opts, ...part, size });
    xPart += cellWidth(ctx, part.text, size, opts.bold);
  }
}

export interface Flow {
  ctx: Ctx;
  /** Where the next line goes, from the top of the page. */
  y: number;
  /** Draws the head of the page that ctx.page now is, and returns where its text starts. */
  head: () => number;
}

const BOTTOM = PAGE_H - 30;

export function startPage(flow: Flow) {
  flow.ctx.page = flow.ctx.page.doc.addPage([PAGE_W, PAGE_H]);
  flow.y = flow.head();
}

/* Starts a page when the height does not fit; true when it did. */
export function makeRoom(flow: Flow, height: number): boolean {
  if (flow.y + height <= BOTTOM) return false;
  startPage(flow);
  return true;
}

/* The number of pages is known only at the end. */
export function numberPages(flow: Flow, draw: (ctx: Ctx, text: string) => void): void {
  const pages = flow.ctx.page.doc.getPages();
  pages.forEach((page, index) =>
    draw({ ...flow.ctx, page }, `Page ${index + 1} of ${pages.length}`),
  );
}

export function paragraph(
  flow: Flow,
  text: string,
  opts: { x: number; width: number; size: number; bold?: boolean },
) {
  const lines = wrapText(opts.bold ? flow.ctx.bold : flow.ctx.reg, text, opts.width, opts.size);
  for (const line of lines) {
    makeRoom(flow, opts.size + 2);
    drawText(flow.ctx, line, opts.x, flow.y, opts);
    flow.y += opts.size + 2;
  }
}

export interface Column {
  /** One line of the head for each line of the text. */
  head: string;
  width: number;
  right?: boolean;
}

export interface Row {
  cells: Cell[];
  /** A line over the cells, as wide as the table. */
  over?: Cell;
  total?: boolean;
}

export interface Look {
  x: number;
  size: number;
  /** Height of a line. */
  lead: number;
  titleSize: number;
  headFill?: Color;
  headColor?: Color;
  /** Fill of every second row. */
  band?: Color;
  /** A line under each row. */
  rule?: Color;
}

export interface TableTitle {
  text: string;
  note?: string;
  /** The head of the lines over the cells. */
  over?: string;
}

const GAP = 4;
const linesOf = (column: Column) => column.head.split("\n");
const widthOfTable = (columns: Column[]) =>
  columns.reduce((total, column) => total + column.width, 0) - GAP;

function drawCells(
  ctx: Ctx,
  look: Look,
  columns: Column[],
  yPos: number,
  cells: Cell[],
  opts: Omit<CellOpts, "right">,
) {
  let xPos = look.x;
  columns.forEach((column, index) => {
    const width = column.width - GAP;
    drawCell(ctx, cells[index] ?? "", xPos, yPos, width, { ...opts, right: column.right });
    xPos += column.width;
  });
}

const drawRule = (
  ctx: Ctx,
  look: Look,
  width: number,
  yPos: number,
  thickness: number,
  color?: Color,
) =>
  ctx.page.drawLine({
    start: { x: look.x, y: PAGE_H - yPos },
    end: { x: look.x + width, y: PAGE_H - yPos },
    thickness,
    color,
  });

const drawFill = (
  ctx: Ctx,
  look: Look,
  width: number,
  yPos: number,
  height: number,
  color: Color,
) =>
  ctx.page.drawRectangle({
    x: look.x - 2,
    y: PAGE_H - yPos - height,
    width: width + 4,
    height,
    color,
  });

function drawHeads(flow: Flow, look: Look, columns: Column[], over: string | undefined) {
  const { ctx } = flow;
  const width = widthOfTable(columns);
  const opts = { size: look.size - 0.5, bold: true, color: look.headColor };
  const step = look.size + 1;
  const count = Math.max(...columns.map((column) => linesOf(column).length));
  const height = (count + (over ? 1 : 0)) * step + 5;
  if (look.headFill) drawFill(ctx, look, width, flow.y, height, look.headFill);
  let yPos = flow.y + 2;
  if (over) {
    drawCell(ctx, over, look.x, yPos, width, opts);
    yPos += step;
  }
  for (let index = 0; index < count; index++) {
    // Heads of fewer lines stand at the bottom.
    const cells = columns.map((column) => {
      const lines = linesOf(column);
      return lines[index - count + lines.length] ?? "";
    });
    drawCells(ctx, look, columns, yPos + index * step, cells, opts);
  }
  flow.y += height;
  if (!look.headFill) drawRule(ctx, look, width, flow.y - 1, 0.8);
  flow.y += 2;
}

function drawRow(flow: Flow, look: Look, columns: Column[], rows: Row[], index: number) {
  const { ctx } = flow;
  const row = rows[index]!;
  const width = widthOfTable(columns);
  const height = rowHeight(look, row);
  if (look.band && index % 2 === 1 && !row.total) {
    drawFill(ctx, look, width, flow.y - 1, height, look.band);
  }
  if (row.total && !rows[index - 1]?.total) drawRule(ctx, look, width, flow.y - 1, 0.5);
  const opts = { size: look.size, bold: row.total };
  // The capitals stand in the middle of their line.
  const yText = flow.y - 0.6;
  if (row.over) drawCell(ctx, row.over, look.x, yText, width, opts);
  drawCells(ctx, look, columns, yText + (row.over ? look.lead : 0), row.cells, opts);
  flow.y += height;
  if (look.rule && !row.total) drawRule(ctx, look, width, flow.y - 1.5, 0.4, look.rule);
}

const rowHeight = (look: Look, row: Row | undefined) =>
  row === undefined ? 0 : look.lead * (row.over ? 2 : 1) + (look.rule ? 1.5 : 0);

/* The title, the heads and the rows. The title and the heads repeat on each new page. */
export function drawTable(
  flow: Flow,
  look: Look,
  title: TableTitle,
  columns: Column[],
  rows: Row[],
) {
  const width = widthOfTable(columns);
  const drawTop = (continued: boolean) => {
    const text = continued ? `${title.text} (continued)` : title.text;
    drawCell(flow.ctx, text, look.x, flow.y, width, { size: look.titleSize, bold: true });
    flow.y += look.titleSize + 3;
    if (title.note && !continued)
      paragraph(flow, title.note, { x: look.x, width, size: look.size });
    flow.y += 2;
    drawHeads(flow, look, columns, title.over);
  };
  makeRoom(flow, 60 + rowHeight(look, rows[0]) + rowHeight(look, rows[1]));
  drawTop(false);
  rows.forEach((row, index) => {
    const next = rows[index + 1];
    // A total stays with the row above it.
    const height = rowHeight(look, row) + (next?.total ? rowHeight(look, next) : 0);
    if (makeRoom(flow, height)) drawTop(true);
    drawRow(flow, look, columns, rows, index);
  });
  flow.y += look.lead;
}
