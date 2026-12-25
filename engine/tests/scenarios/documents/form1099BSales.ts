/*
 * A one-page substitute Form 1099-B for sales of stock, as a broker prints it:
 * one section for each Form 8949 box, a row for each sale with the form's box
 * numbers over its columns, and a total. Each broker lays out its own; the
 * column names are those of Form 1099-B, Copy B
 * (https://www.irs.gov/pub/irs-pdf/f1099b.pdf).
 */

import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import type { TradeFactValue } from "../../../src/facts/index.js";
import {
  PAGE_H,
  PAGE_W,
  SHADE,
  drawBox,
  drawLine,
  drawText,
  drawTextRight,
  drawWrapped,
  fmtMoney,
  type Ctx,
} from "./draw.js";

/* The covered sections: their basis is reported to the IRS (box 12). */
const SECTIONS = {
  "partI.boxA": "SHORT-TERM COVERED SECURITIES: report on Form 8949, Part I, with box A checked",
  "partII.boxD": "LONG-TERM COVERED SECURITIES: report on Form 8949, Part II, with box D checked",
} as const;

export type CoveredBox = keyof typeof SECTIONS;

export interface Form1099BStatement {
  taxYear: number;
  payer: { name: string; tin: string; addressLines: string[]; phone: string };
  recipient: { name: string; tin: string; addressLines: string[] };
  accountNumber: string;
  sales: ReadonlyArray<{ box: CoveredBox; trade: TradeFactValue }>;
  /* The broker's own notes under the sales. */
  notes?: string[];
}

const X0 = 40;
const X_END = 572;
const SMALL = { size: 7.5 };

/* Right edges of the number columns; the first three columns start at their left edges. */
const X_ACQUIRED = 216;
const X_SOLD = 268;
const X_QUANTITY = 352;
const X_PROCEEDS = 424;
const X_BASIS = 496;

function drawHeader(ctx: Ctx, statement: Form1099BStatement): number {
  const { payer, recipient, taxYear, accountNumber } = statement;
  drawText(ctx, payer.name, X0, 36, { size: 13, bold: true });
  [...payer.addressLines, payer.phone].forEach((line, index) =>
    drawText(ctx, line, X0, 54 + index * 11, SMALL),
  );
  drawTextRight(ctx, `${taxYear} FORM 1099-B`, X_END, 36, { size: 13, bold: true });
  const right = [
    "Proceeds From Broker and Barter Exchange Transactions",
    "Substitute statement. OMB No. 1545-0715",
    "Copy B, for recipient",
  ];
  right.forEach((line, index) => drawTextRight(ctx, line, X_END, 54 + index * 11, SMALL));
  drawBox(ctx, X0, 100, X_END - X0, 62, { fill: SHADE });
  drawText(ctx, "RECIPIENT’S name and address", X0 + 6, 106, { size: 6.5 });
  [recipient.name, ...recipient.addressLines].forEach((line, index) =>
    drawText(ctx, line, X0 + 6, 118 + index * 12),
  );
  const ids = [
    ["PAYER’S TIN", payer.tin],
    ["RECIPIENT’S TIN", recipient.tin],
    ["Account number", accountNumber],
  ];
  ids.forEach(([label, text], index) => {
    drawText(ctx, label!, 330, 112 + index * 15, SMALL);
    drawText(ctx, text!, 420, 111 + index * 15);
  });
  return 182;
}

function drawColumnHeads(ctx: Ctx, yPos: number): number {
  const heads: Array<[number, string, string, "left" | "right"]> = [
    [X0, "1a Description of property", "CUSIP / symbol", "left"],
    [X_ACQUIRED, "1b Date", "acquired", "left"],
    [X_SOLD, "1c Date sold", "or disposed", "left"],
    [X_QUANTITY, "", "Quantity", "right"],
    [X_PROCEEDS, "1d", "Proceeds", "right"],
    [X_BASIS, "1e Cost or", "other basis", "right"],
    [X_END, "1g Wash sale", "loss disallowed", "right"],
  ];
  for (const [xPos, first, second, side] of heads) {
    const draw = side === "left" ? drawText : drawTextRight;
    draw(ctx, first, xPos, yPos, { size: 7, bold: true });
    draw(ctx, second, xPos, yPos + 9, { size: 7, bold: true });
  }
  drawLine(ctx, X0, yPos + 20, X_END, yPos + 20);
  return yPos + 26;
}

function drawSale(ctx: Ctx, trade: TradeFactValue, yPos: number): number {
  drawText(ctx, trade.description, X0, yPos, SMALL);
  drawText(ctx, `${trade.cusip ?? ""} / ${trade.symbol ?? ""}`, X0, yPos + 10, SMALL);
  drawText(ctx, trade.dateAcquired ?? "", X_ACQUIRED, yPos, SMALL);
  drawText(ctx, trade.dateSold, X_SOLD, yPos, SMALL);
  drawTextRight(ctx, `${trade.quantity ?? ""}`, X_QUANTITY, yPos, SMALL);
  drawTextRight(ctx, fmtMoney(trade.proceeds), X_PROCEEDS, yPos, SMALL);
  const basis = trade.costBasis === undefined ? "" : fmtMoney(trade.costBasis);
  drawTextRight(ctx, basis, X_BASIS, yPos, SMALL);
  const washSale = trade.adjustmentCode === "W" ? (trade.adjustmentAmount ?? 0) : 0;
  drawTextRight(ctx, fmtMoney(washSale), X_END, yPos, SMALL);
  return yPos + 24;
}

function drawSection(
  ctx: Ctx,
  box: CoveredBox,
  sales: readonly TradeFactValue[],
  yStart: number,
): number {
  drawBox(ctx, X0, yStart, X_END - X0, 16, { fill: SHADE });
  drawText(ctx, SECTIONS[box], X0 + 6, yStart + 4, { size: 8, bold: true });
  let yPos = drawColumnHeads(ctx, yStart + 24);
  for (const trade of sales) yPos = drawSale(ctx, trade, yPos);
  drawLine(ctx, X0, yPos, X_END, yPos);
  const total = (amounts: Array<number | undefined>) =>
    fmtMoney(amounts.reduce((soFar: number, amount) => soFar + (amount ?? 0), 0));
  const bold = { ...SMALL, bold: true };
  drawText(ctx, "TOTALS", X0, yPos + 5, bold);
  drawTextRight(ctx, total(sales.map((sale) => sale.proceeds)), X_PROCEEDS, yPos + 5, bold);
  drawTextRight(ctx, total(sales.map((sale) => sale.costBasis)), X_BASIS, yPos + 5, bold);
  return yPos + 34;
}

export async function form1099BSalesPdf(statement: Form1099BStatement): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const ctx: Ctx = {
    page: doc.addPage([PAGE_W, PAGE_H]),
    reg: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    italic: await doc.embedFont(StandardFonts.HelveticaOblique),
  };
  let yPos = drawHeader(ctx, statement);
  for (const box of Object.keys(SECTIONS) as CoveredBox[]) {
    const sales = statement.sales.filter((sale) => sale.box === box).map((sale) => sale.trade);
    if (sales.length > 0) yPos = drawSection(ctx, box, sales, yPos);
  }
  const notes = [
    "Box 6: gross proceeds are reported to the IRS. Box 12: basis is reported to the IRS for every sale on this statement. Box 4: no federal income tax was withheld.",
    ...(statement.notes ?? []),
  ];
  for (const note of notes) {
    yPos = drawWrapped(ctx, note, X0, yPos, X_END - X0, { size: 7.5, lineGap: 2 }) + 6;
  }
  return doc.save();
}
