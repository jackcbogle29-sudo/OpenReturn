/*
 * Drawing helpers the three Schedule K-1 generators share (Forms 1120-S, 1065
 * and 1041). Each 2025 K-1 has the same shape: the header across the top,
 * Part I (the entity) and Part II (the owner) as a stack of lettered cells on
 * the left, Part III (the boxes) as a grid of numbered boxes on the right, and
 * attached statements on pages of their own. The layouts follow the IRS forms
 * (irs.gov/pub/irs-pdf/f1120ssk.pdf, f1065sk1.pdf, f1041sk1.pdf).
 */

import { PDFDocument, StandardFonts, rgb, type PDFFont } from "@cantoo/pdf-lib";
import type { K1Box } from "../../../src/facts/index.js";
import {
  PAGE_H,
  PAGE_W,
  drawBox,
  drawText,
  drawTextRight,
  drawWrapped,
  type Ctx as PlainCtx,
} from "./draw.js";
import { fitSize } from "./irsGrid.js";
import type { DocumentParties } from "./layout.js";

/* With `typed`, the page is a print of tax software: values in capitals in that font, black part tabs. */
export interface Ctx extends PlainCtx {
  typed?: PDFFont;
}

export const X0 = 36;
export const X_END = 576;
/* The left half holds Parts I and II; Part III starts at PART_III_X. */
export const LEFT_W = 272;
export const PART_III_X = X0 + LEFT_W + 4;
const PART_III_W = X_END - PART_III_X;
const SUB_W = PART_III_W / 2;
const STRIP = 18; // the box-number strip of each Part III column
export const BOX_ROW = 24;
export const PART_III_TOP = 52;
export const GRID_TOP = PART_III_TOP + 22;

/* A name and an address as Part I or Part II prints them. */
export interface K1Party {
  name: string;
  street: string;
  cityStateZip: string;
}

/* The owner of the K-1 (shareholder, partner or beneficiary), as Part II prints it. */
export interface K1Owner extends K1Party {
  /* The identifying number as printed, often masked ("XXX-XX-2072"). */
  tin: string;
  /* "Individual" for a person. */
  entityType?: string;
  /* The domestic box; a foreign owner is not modeled. */
  domestic?: boolean;
}

const WHOLE = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const PERCENT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 });

/* An amount as a K-1 prints it: whole dollars, a loss in parentheses. */
export const k1Amount = (amount: number): string =>
  amount < 0 ? `(${WHOLE.format(-amount)})` : WHOLE.format(amount);

export const optionalAmount = (amount: number | undefined): string =>
  amount === undefined ? "" : k1Amount(amount);

export const optionalPercent = (percent: number | undefined): string =>
  percent === undefined ? "" : PERCENT.format(percent);

export const partyLines = (party: K1Party): string[] => [
  party.name,
  party.street,
  party.cityStateZip,
];
export const ENTITY_FIELDS = ["issuer.name", "issuer.street", "issuer.cityStateZip"];
export const OWNER_FIELDS = ["recipient.name", "recipient.street", "recipient.cityStateZip"];

/* The owner as a layout gets it: a person. */
export const ownerOf = (parties: DocumentParties): K1Owner => ({
  ...parties.recipient,
  entityType: "Individual",
  domestic: true,
});

/* The PDF of what `draw` puts on a first page and on the pages it adds. */
export async function k1Pdf(draw: (ctx: Ctx) => void): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fonts = {
    reg: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    italic: await doc.embedFont(StandardFonts.HelveticaOblique),
  };
  draw({ ...fonts, page: doc.addPage([PAGE_W, PAGE_H]) });
  return doc.save();
}

export const nextPage = (ctx: Ctx): Ctx => ({
  ...ctx,
  page: ctx.page.doc.addPage([PAGE_W, PAGE_H]),
});

type ValueOpts = { size: number; bold?: boolean; field?: string };

/* The ctx and the text of a value: tax software types it in capitals. */
const typing = (ctx: Ctx, text: string): [Ctx, string] =>
  ctx.typed ? [{ ...ctx, reg: ctx.typed, bold: ctx.typed }, text.toUpperCase()] : [ctx, text];

export function drawValue(ctx: Ctx, text: string, xPos: number, yPos: number, opts: ValueOpts) {
  const [pen, typed] = typing(ctx, text);
  drawText(pen, typed, xPos, yPos, opts);
}

export function drawValueRight(
  ctx: Ctx,
  text: string,
  xRight: number,
  yPos: number,
  opts: ValueOpts,
) {
  const [pen, typed] = typing(ctx, text);
  drawTextRight(pen, typed, xRight, yPos, opts);
}

export interface K1Check {
  checked?: boolean;
  /* The key in the value object. */
  field?: string;
}

/* A small square box, with an X when checked. */
export function checkbox(ctx: Ctx, xPos: number, yPos: number, check: K1Check = {}) {
  drawBox(ctx, xPos, yPos, 7, 7);
  if (!check.checked) return;
  drawText(ctx, "X", xPos + 1.3, yPos + 0.2, { size: 7, bold: true, field: check.field });
}

const WHITE = rgb(1, 1, 1);
const GREY = rgb(0.75, 0.75, 0.75);

/* The part's tab: black on the official form and in a software print. */
function drawTab(ctx: Ctx, part: string, xPos: number, yPos: number, size: [number, number]) {
  const [width, height] = size;
  const text = { size: 8.5, bold: true };
  drawBox(ctx, xPos, yPos, width, height, { borderWidth: 0.8, fill: ctx.typed && rgb(0, 0, 0) });
  drawText(ctx, part, xPos + 4, yPos + height / 2 - 4, {
    ...text,
    ...(ctx.typed && { color: WHITE }),
  });
}

/* The "Part I" tab and its title. */
export function partBanner(
  ctx: Ctx,
  xPos: number,
  yPos: number,
  width: number,
  part: string,
  title: string,
) {
  drawBox(ctx, xPos, yPos, width, 16, { borderWidth: 0.8, fill: ctx.typed && GREY });
  drawTab(ctx, part, xPos, yPos, [36, 16]);
  drawText(ctx, title, xPos + 42, yPos + 4, { size: 9, bold: true });
}

export interface K1Header {
  form: string; // "1120-S"
  year: number;
  omb: string;
  title: [string, string]; // "Shareholder's Share of Income, Deductions," / "Credits, etc."
  partIIITitle: [string, string];
  finalK1?: boolean;
  amendedK1?: boolean;
  /* A fiscal year's dates, printed in the "beginning" and "ending" boxes (MM/DD/YYYY); blank for a calendar year. */
  fiscalYear?: { beginning: string; ending: string };
}

export function drawK1Header(ctx: Ctx, header: K1Header) {
  drawText(ctx, "Schedule K-1", X0, 46, { size: 10, bold: true });
  drawText(ctx, `(Form ${header.form})`, X0, 58, { size: 10, bold: true });
  drawText(ctx, "Department of the Treasury", X0, 72, { size: 6.5 });
  drawText(ctx, "Internal Revenue Service", X0, 80, { size: 6.5 });
  drawTextRight(ctx, String(header.year), X0 + LEFT_W, 46, { size: 18, bold: true });
  drawTextRight(ctx, `For calendar year ${header.year}, or tax year`, X0 + LEFT_W, 80, {
    size: 6.5,
  });
  drawText(ctx, "beginning", X0 + 30, 98, { size: 6.5 });
  drawBox(ctx, X0 + 70, 94, 70, 12);
  drawText(ctx, "ending", X0 + 160, 98, { size: 6.5 });
  drawBox(ctx, X0 + 190, 94, 70, 12);
  if (header.fiscalYear) {
    drawValue(ctx, header.fiscalYear.beginning, X0 + 74, 97, { size: 7 });
    drawValue(ctx, header.fiscalYear.ending, X0 + 194, 97, { size: 7 });
  }
  drawText(ctx, header.title[0], X0, 112, { size: 11, bold: true });
  drawText(ctx, header.title[1], X0, 126, { size: 11, bold: true });
  drawTextRight(ctx, "See separate instructions.", X0 + LEFT_W, 130, { size: 6.5, bold: true });
  checkbox(ctx, PART_III_X + 2, 38, { checked: header.finalK1, field: "finalK1" });
  drawText(ctx, "Final K-1", PART_III_X + 12, 38, { size: 7 });
  checkbox(ctx, PART_III_X + 82, 38, { checked: header.amendedK1, field: "amendedK1" });
  drawText(ctx, "Amended K-1", PART_III_X + 92, 38, { size: 7 });
  drawTextRight(ctx, `OMB No. ${header.omb}`, X_END, 38, { size: 6.5 });
  const bar = { borderWidth: 0.8, fill: ctx.typed && GREY };
  drawBox(ctx, PART_III_X, PART_III_TOP, PART_III_W, 22, bar);
  drawTab(ctx, "Part III", PART_III_X, PART_III_TOP, [40, 22]);
  drawText(ctx, header.partIIITitle[0], PART_III_X + 46, PART_III_TOP + 3, {
    size: 8.5,
    bold: true,
  });
  drawText(ctx, header.partIIITitle[1], PART_III_X + 46, PART_III_TOP + 12, {
    size: 8.5,
    bold: true,
  });
}

/* A lettered Part I or Part II cell. */
export interface K1Cell {
  letter: string;
  /* The printed label; it wraps. An empty label puts the content at the top. */
  label: string;
  height: number;
  /* A value on the label's line, at the right ("Ogden, UT"). */
  inlineValue?: string;
  inlineField?: string;
  /* A check box at the right of the label ("Check if this is a publicly traded partnership"). */
  rightCheck?: K1Check;
  /* Text lines under the label: a number, a name and an address; and each line's field. */
  lines?: string[];
  lineFields?: Array<string | undefined>;
  /* Check boxes in one row under the label. */
  checks?: Array<K1Check & { label: string }>;
  /* Rows with a label and values in columns (beginning, ending), right-aligned; and each value's field. */
  rows?: Array<{ label: string; values: string[]; fields?: Array<string | undefined> }>;
  columns?: string[];
}

export type K1LeftItem = K1Cell | { part: string; title: string };

const isBanner = (item: K1LeftItem): item is { part: string; title: string } => "part" in item;

const COLUMN_W = 82;
const CELL_RIGHT = X0 + LEFT_W - 6;
const columnRight = (count: number, index: number) => CELL_RIGHT - (count - 1 - index) * COLUMN_W;

function drawCellRows(ctx: Ctx, cell: K1Cell, yStart: number) {
  let yPos = yStart;
  const columns = cell.columns ?? [];
  columns.forEach((heading, i) =>
    drawTextRight(ctx, heading, columnRight(columns.length, i), yPos, { size: 6.5, bold: true }),
  );
  if (columns.length > 0) yPos += 10;
  for (const row of cell.rows ?? []) {
    drawText(ctx, row.label, X0 + 22, yPos, { size: 6.5 });
    row.values.forEach((value, i) => {
      const right = columnRight(row.values.length, i);
      if (value) drawValueRight(ctx, value, right, yPos - 1, { size: 8.5, field: row.fields?.[i] });
    });
    yPos += 11;
  }
}

/* Check boxes side by side; a long label wraps under itself. */
function drawCellChecks(ctx: Ctx, cell: K1Cell, yPos: number): number {
  const bottoms = (cell.checks ?? []).map((check, i) => {
    const xPos = X0 + 22 + i * 124;
    checkbox(ctx, xPos, yPos, check);
    return drawWrapped(ctx, check.label, xPos + 10, yPos, 110, { size: 6.5, lineGap: 1.5 });
  });
  return bottoms.length > 0 ? Math.max(...bottoms) + 2 : yPos;
}

function drawCell(ctx: Ctx, cell: K1Cell, yTop: number) {
  drawBox(ctx, X0, yTop, LEFT_W, cell.height);
  drawText(ctx, cell.letter, X0 + 3, yTop + 3, { size: 7, bold: true });
  const labelWidth = LEFT_W - 26 - (cell.inlineValue !== undefined ? 60 : cell.rightCheck ? 16 : 0);
  let yPos = cell.label
    ? drawWrapped(ctx, cell.label, X0 + 22, yTop + 3, labelWidth, { size: 6.5, lineGap: 1.5 }) + 2
    : yTop + 3;
  if (cell.rightCheck) checkbox(ctx, X0 + LEFT_W - 12, yTop + 3, cell.rightCheck);
  if (cell.inlineValue) {
    const opts = { size: 8.5, field: cell.inlineField };
    drawValueRight(ctx, cell.inlineValue, CELL_RIGHT, yTop + 2, opts);
  }
  cell.lines?.forEach((line, index) => {
    const size = fitSize(ctx.typed ?? ctx.reg, line, LEFT_W - 32);
    drawValue(ctx, line, X0 + 26, yPos, { size, field: cell.lineFields?.[index] });
    yPos += 11;
  });
  drawCellRows(ctx, cell, drawCellChecks(ctx, cell, yPos));
}

/* Parts I and II on the left, top to bottom; returns the bottom edge. */
export function drawLeftStack(ctx: Ctx, items: K1LeftItem[], yTop: number): number {
  let yPos = yTop;
  for (const item of items) {
    if (isBanner(item)) {
      partBanner(ctx, X0, yPos, LEFT_W, item.part, item.title);
      yPos += 16;
    } else {
      drawCell(ctx, item, yPos);
      yPos += item.height;
    }
  }
  return yPos;
}

/* One box of Part III: its number, label and how many rows of amounts it holds. */
export interface K1BoxSlot {
  box: string;
  label: string;
  rows: number;
  /* The box takes codes: each amount prints with its code in the number strip. */
  coded?: boolean;
  /* A check box (box 14 "Schedule K-3 is attached"), not an amount. */
  check?: boolean;
  /* The grey block under the last box. */
  grey?: boolean;
}

/* Part III: two columns of boxes, each column top to bottom. */
export type K1Grid = [K1BoxSlot[], K1BoxSlot[]];

/* An amount and its place in the fact's boxes. */
export interface PlacedK1Box extends K1Box {
  at?: number;
}

function drawEntry(ctx: Ctx, entry: PlacedK1Box, xPos: number, yPos: number) {
  const place = `boxes.${entry.at}`;
  if (entry.code) {
    const field = entry.at === undefined ? undefined : `${place}.code`;
    drawValue(ctx, entry.code, xPos + 3, yPos, { size: 8.5, bold: true, field });
  }
  if (entry.amount === undefined) {
    drawValueRight(ctx, "* STMT", xPos + SUB_W - 5, yPos, { size: 9 });
  } else {
    const opts = { size: 9, field: `${place}.amount` };
    drawValueRight(ctx, k1Amount(entry.amount), xPos + SUB_W - 5, yPos, opts);
  }
}

function drawSlot(
  ctx: Ctx,
  slot: K1BoxSlot,
  entries: PlacedK1Box[],
  xPos: number,
  yTop: number,
  check?: K1Check,
) {
  if (slot.grey) return drawBox(ctx, xPos, yTop, SUB_W, slot.rows * BOX_ROW, { fill: GREY });
  for (let row = 0; row < slot.rows; row += 1) {
    drawBox(ctx, xPos, yTop + row * BOX_ROW, STRIP, BOX_ROW);
    drawBox(ctx, xPos + STRIP, yTop + row * BOX_ROW, SUB_W - STRIP, BOX_ROW);
  }
  drawText(ctx, slot.box, xPos + 3, yTop + 3, { size: 7, bold: true });
  drawWrapped(ctx, slot.label, xPos + STRIP + 3, yTop + 3, SUB_W - STRIP - 6, {
    size: 6.3,
    lineGap: 1,
  });
  if (slot.check) checkbox(ctx, xPos + SUB_W - 12, yTop + 13, check);
  entries.forEach((entry, row) => drawEntry(ctx, entry, xPos, yTop + row * BOX_ROW + 12));
}

/* The fact's entries for one box, in the order printed; an entry with no slot or no room throws. */
function entriesFor(slot: K1BoxSlot, boxes: PlacedK1Box[]): PlacedK1Box[] {
  const entries = boxes.filter((entry) => entry.box === slot.box);
  if (entries.length > slot.rows) throw new Error(`Box ${slot.box} has more amounts than rows.`);
  if (!slot.coded && entries.some((entry) => entry.code)) {
    throw new Error(`Box ${slot.box} takes no code.`);
  }
  return entries;
}

/* Draws Part III with the fact's boxes; `checks` holds the check-box slots' values by box. */
export function drawPartIIIGrid(
  ctx: Ctx,
  grid: K1Grid,
  boxes: K1Box[],
  checks: Record<string, K1Check> = {},
): number {
  const known = new Set(grid.flat().map((slot) => slot.box));
  const unknown = boxes.find((entry) => !known.has(entry.box));
  if (unknown) throw new Error(`Box ${unknown.box} is not on this K-1.`);
  const placed = boxes.map((entry, at): PlacedK1Box => ({ at, ...entry }));
  const bottoms = grid.map((column, col) => {
    let yPos = GRID_TOP;
    for (const slot of column) {
      const xPos = PART_III_X + col * SUB_W;
      drawSlot(ctx, slot, entriesFor(slot, placed), xPos, yPos, checks[slot.box]);
      yPos += slot.rows * BOX_ROW;
    }
    return yPos;
  });
  return Math.max(...bottoms);
}

/*
 * The "more than one activity" check boxes under the grid: boxes 18 and 19, or
 * 22 and 23. A K-1 of a trust has none.
 */
export function drawActivityChecks(
  ctx: Ctx,
  yTop: number,
  [atRiskBox, passiveBox]: [atRisk: string, passive: string],
  value: { moreThanOneAtRiskActivity?: boolean; moreThanOnePassiveActivity?: boolean },
): number {
  const rows = [
    [atRiskBox, "at-risk", "moreThanOneAtRiskActivity"],
    [passiveBox, "passive activity", "moreThanOnePassiveActivity"],
  ] as const;
  rows.forEach(([box, purpose, field], index) => {
    const yPos = yTop + index * 14;
    drawBox(ctx, PART_III_X, yPos, PART_III_W, 14);
    drawText(ctx, box, PART_III_X + 3, yPos + 4, { size: 7, bold: true });
    checkbox(ctx, PART_III_X + 22, yPos + 3.5, { checked: value[field], field });
    const label = `More than one activity for ${purpose} purposes*`;
    drawText(ctx, label, PART_III_X + 34, yPos + 4, { size: 7 });
  });
  return drawStatementNote(ctx, yTop + rows.length * 14);
}

export function drawStatementNote(ctx: Ctx, yTop: number): number {
  const note = "* See attached statement for additional information.";
  drawText(ctx, note, PART_III_X + 22, yTop + 5, { size: 7.5 });
  return yTop + 16;
}

export function drawK1Footer(ctx: Ctx, form: string, year: number, catalog: string) {
  const text = `For Paperwork Reduction Act Notice, see the Instructions for Form ${form}.`;
  drawText(ctx, text, X0, 760, { size: 6.5, bold: true });
  drawText(ctx, `Cat. No. ${catalog}`, 360, 760, { size: 6.5 });
  drawTextRight(ctx, `Schedule K-1 (Form ${form}) ${year}`, X_END, 760, { size: 6.5, bold: true });
}
