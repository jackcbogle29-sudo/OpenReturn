/*
 * The pages behind the three Schedule K-1 generators: the section 199A statement
 * (Form 1120-S box 17 code V, Form 1065 box 20 code Z and Form 1041 box 14 code
 * I), and what the entity adds in its own words.
 */

import type { K1FactValue, Section199AStatement } from "../../../src/facts/index.js";
import { drawBox, drawText, drawTextRight, drawWrapped } from "./draw.js";
import { X0, X_END, k1Amount, nextPage, type Ctx, type K1Owner } from "./scheduleK1Draw.js";

/* A state's amounts, a footnote: what the entity adds. The app's fact holds none of it. */
export interface K1Supplement {
  heading: string;
  lines: Array<{ text: string; amount?: number }>;
}
export type PrintedK1<Value> = Value & { supplement?: K1Supplement[] };

/* A statement's line: its label, its value and the value's field. */
export type K1StatementRow = [label: string, value: string, field?: string];

/* The rows a section 199A statement prints: only the values the statement holds. */
export function section199ARows(statement: Section199AStatement): K1StatementRow[] {
  const labels: Array<[keyof Section199AStatement, string]> = [
    ["businessName", "Trade or business"],
    ["specifiedService", "Specified service trade or business (SSTB)"],
    ["qualifiedBusinessIncome", "Qualified business income (loss)"],
    ["w2Wages", "W-2 wages"],
    [
      "qualifiedPropertyUbia",
      "Unadjusted basis immediately after acquisition (UBIA) of qualified property",
    ],
    ["section199ADividends", "Section 199A dividends"],
    ["qualifiedPtpIncome", "Qualified publicly traded partnership (PTP) income"],
  ];
  return labels.flatMap(([key, label]): K1StatementRow[] => {
    const value = statement[key];
    if (value === undefined) return [];
    const word = typeof value === "boolean" ? (value ? "Yes" : "No") : value;
    const text = typeof word === "number" ? k1Amount(word) : word;
    return [[label, text, `section199A.${key}`]];
  });
}

function drawNames(ctx: Ctx, value: K1FactValue, owner: K1Owner, yTop: number): number {
  const pairs: K1StatementRow[] = [
    ["Name of entity", value.entityName, "issuer.name"],
    ["Employer identification number", value.entityEin, "issuer.tin"],
    ["Name of owner", owner.name, "recipient.name"],
    ["Identifying number of owner", owner.tin, "recipient.tin"],
  ];
  pairs.forEach(([label, text, field], i) => {
    drawText(ctx, label, X0, yTop + i * 14, { size: 8 });
    drawText(ctx, text, X0 + 170, yTop + i * 14, { size: 8.5, bold: true, field });
  });
  return yTop + pairs.length * 14 + 10;
}

function drawSection199APage(
  face: Ctx,
  value: K1FactValue,
  owner: K1Owner,
  year: number,
  words: { heading: string; title: string },
) {
  if (!value.section199A) return;
  const ctx = nextPage(face);
  drawText(ctx, `${year} ${words.heading}`, X0, 40, { size: 11, bold: true });
  drawText(ctx, words.title, X0, 56, { size: 10, bold: true });
  let yPos = drawNames(ctx, value, owner, 80);
  drawBox(ctx, X0, yPos, X_END - X0, 16, { borderWidth: 0.8 });
  drawText(ctx, "Description", X0 + 6, yPos + 4, { size: 8, bold: true });
  drawTextRight(ctx, "Amount", X_END - 6, yPos + 4, { size: 8, bold: true });
  yPos += 16;
  for (const [label, text, field] of section199ARows(value.section199A)) {
    drawBox(ctx, X0, yPos, X_END - X0, 18);
    drawText(ctx, label, X0 + 6, yPos + 5, { size: 8.5 });
    drawTextRight(ctx, text, X_END - 6, yPos + 5, { size: 9, field });
    yPos += 18;
  }
}

/* One page for each supplement, with its amounts at the right. */
function drawSupplements(
  face: Ctx,
  value: PrintedK1<K1FactValue>,
  owner: K1Owner,
  heading: string,
) {
  value.supplement?.forEach((supplement, at) => {
    const ctx = nextPage(face);
    const path = `supplement.${at}`;
    drawText(ctx, heading, X0, 40, { size: 11, bold: true });
    drawText(ctx, supplement.heading, X0, 56, {
      ...{ size: 10, bold: true },
      field: `${path}.heading`,
    });
    let yPos = drawNames(ctx, value, owner, 80);
    supplement.lines.forEach(({ text, amount }, index) => {
      const line = `${path}.lines.${index}`;
      const width = X_END - X0 - (amount === undefined ? 12 : 110);
      if (amount !== undefined) {
        drawTextRight(ctx, k1Amount(amount), X_END - 6, yPos, { size: 9, field: `${line}.amount` });
      }
      yPos = drawWrapped(ctx, text, X0 + 6, yPos, width, { size: 9, field: `${line}.text` }) + 6;
    });
  });
}

/* Draws the pages behind the face, when the K-1 has any. */
export function drawStatementPages(
  face: Ctx,
  value: PrintedK1<K1FactValue>,
  owner: K1Owner,
  year: number,
  words: { heading: string; title: string },
) {
  drawSection199APage(face, value, owner, year, words);
  const [form = ""] = words.heading.split(",");
  drawSupplements(face, value, owner, `${year} ${form}`);
}
