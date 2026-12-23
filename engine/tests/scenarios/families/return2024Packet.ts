/*
 * The pages of a 2024 packet that are not IRS forms: a preparer's cover letter
 * and summary of W-2s and 1099-Rs, the payers that did not fit on Schedule B,
 * and the carryovers to 2025.
 */

import { roundDollars, sum } from "../../../src/money.js";
import { drawLine, drawText, drawTextRight, drawWrapped, type Ctx } from "../documents/draw.js";
import type { Packet } from "./return2024.js";
import { sumOf } from "./return2024Documents.js";
import { addPlainPage, amountText, type Book, type Cell } from "./return2024Sheet.js";

/* Fictional, like everyone else in a family. */
export interface Preparer2024 {
  name: string;
  firm: string;
  street: string;
  cityStateZip: string;
  /* 555-01xx */
  phone: string;
}

const LEFT = 54;
const RIGHT = 558;

/* A column's right edge when it holds amounts, else its left edge. */
interface Column {
  title: string;
  at: number;
  amounts?: boolean;
}

function drawCell(ctx: Ctx, [value, field]: Cell, { at, amounts }: Column, top: number): void {
  if (value === undefined) return;
  const text = typeof value === "number" ? amountText(value) : value;
  (amounts ? drawTextRight : drawText)(ctx, text, at, top, { size: 9, field });
}

/* Returns the y below the table. */
function drawTable(ctx: Ctx, columns: Column[], rows: Cell[][], top: number): number {
  for (const { title, at, amounts } of columns) {
    (amounts ? drawTextRight : drawText)(ctx, title, at, top, { size: 8, bold: true });
  }
  drawLine(ctx, LEFT, top + 12, RIGHT, top + 12);
  rows.forEach((row, i) => {
    columns.forEach((column, at) => drawCell(ctx, row[at], column, top + 18 + i * 13));
  });
  return top + 18 + rows.length * 13;
}

/* A plain page's title and the taxpayer's name line. Returns its ctx. */
function openTable(book: Book, packet: Packet, title: string): Ctx {
  const ctx = addPlainPage(book, "table");
  const tin = packet.number(packet.input.taxpayer.ssn);
  drawText(ctx, title, LEFT, 48, { size: 12, bold: true });
  drawText(ctx, packet.names, LEFT, 70, { field: "recipient.name" });
  drawTextRight(ctx, tin, RIGHT, 70, { field: "recipient.tin" });
  return ctx;
}

const LETTER_LINES = {
  line9: "Total income",
  line11: "Adjusted gross income",
  line12: "Deductions",
  line15: "Taxable income",
  line24: "Total tax",
  line33: "Total payments",
  line35a: "Refund",
  line36: "Applied to your 2025 estimated tax",
  line37: "Amount you owe",
} as const;

export function drawCoverLetter(book: Book, packet: Packet, preparer: Preparer2024): void {
  const { input, lines } = packet;
  const { address, taxpayer, spouse } = input;
  const ctx = addPlainPage(book, "letter");
  const say = (text: string, top: number) =>
    drawWrapped(ctx, text, 72, top, 468, { size: 11, lineGap: 4 });
  drawText(ctx, preparer.firm, 72, 60, { size: 16, bold: true, field: "preparer.firm" });
  const office = `${preparer.street}, ${preparer.cityStateZip}  |  ${preparer.phone}`;
  drawText(ctx, office, 72, 80, { size: 9 });
  drawLine(ctx, 72, 96, 540, 96);
  say("March 14, 2025", 116);
  drawText(ctx, packet.names, 72, 146, { size: 11, field: "recipient.name" });
  const street = [address.street, address.apt].filter(Boolean).join(", ");
  drawText(ctx, street, 72, 161, { size: 11, field: "recipient.street" });
  const city = `${address.city}, ${address.state} ${address.zip}`;
  drawText(ctx, city, 72, 176, { size: 11, field: "recipient.cityStateZip" });
  const greeting = [taxpayer, spouse]
    .flatMap((who) => (who ? who.first.split(" ")[0] : []))
    .join(" and ");
  say(`Dear ${greeting}:`, 206);
  let top = say(
    "We prepared your 2024 federal income tax return from the records you gave us. This is your copy. Please read it before you sign the original. The return shows these amounts:",
    230,
  );
  top += 10;
  for (const [line, label] of Object.entries(LETTER_LINES)) {
    const amount = (lines.form1040 as Partial<Record<string, number>>)[line];
    if (amount === undefined) continue;
    drawText(ctx, label, 96, top, { size: 11 });
    const text = `$${amountText(amount)}`;
    drawTextRight(ctx, text, 400, top, { size: 11, field: `form_1040.lines.${line}` });
    top += 16;
  }
  top = say(
    "Social Security and employer numbers are masked in this copy. Please keep it with your records, and bring it next year with your new documents.",
    top + 12,
  );
  say("Sincerely,", top + 12);
  drawText(ctx, preparer.name, 72, top + 70, { size: 11, field: "form_1040.preparerName" });
  drawText(ctx, preparer.firm, 72, top + 85, { size: 11 });
}

const STATEMENTS = {
  interestPayers: { title: "Part I, line 1: interest", number: 1 },
  dividendPayers: { title: "Part II, line 5: ordinary dividends", number: 2 },
};

/* The payers from `first` on, which Schedule B's last row refers to. */
export function drawPayerStatement(
  book: Book,
  packet: Packet,
  list: keyof typeof STATEMENTS,
  first: number,
): void {
  const rest = packet.payers[list].slice(first);
  if (rest.length > 45) throw new Error("2024: one page of statement holds 45 payers");
  const { title, number } = STATEMENTS[list];
  const ctx = openTable(book, packet, `Schedule B (Form 1040) 2024 - Statement ${number}`);
  drawText(ctx, `${title} (continued)`, LEFT, 92);
  const rows = rest.map(({ name, amount }, i): Cell[] => {
    const path = `recurring_sources.${list}.${first + i}`;
    return [
      [name, `${path}.name`],
      [amount, `${path}.amount`],
    ];
  });
  const columns = [
    { title: "Name of payer", at: LEFT },
    { title: "Amount", at: RIGHT, amounts: true },
  ];
  const top = drawTable(ctx, columns, rows, 116);
  drawLine(ctx, LEFT, top + 2, RIGHT, top + 2);
  drawText(ctx, "Total to Schedule B", LEFT, top + 8);
  drawCell(ctx, [sumOf(rest), `schedule_b.${list}.statementAmount`], columns[1], top + 8);
}

/* The forms a preparer keeps with the return, on one page. */
export function drawSummary(book: Book, packet: Packet): void {
  const { documents, payers, number } = packet;
  if (documents.w2s.length + documents.retirement.length === 0) return;
  const ctx = openTable(book, packet, "2024 Forms W-2 and 1099-R");
  let top = 100;
  const section = (title: string, columns: Column[], rows: Cell[][]) => {
    if (rows.length === 0) return;
    drawText(ctx, title, LEFT, top, { size: 10 });
    top = drawTable(ctx, columns, rows, top + 20) + 24;
  };
  const payer = (list: "w2Employers" | "retirementPayers", i: number): Cell[] => {
    const { name, ein, amount } = payers[list][i];
    const path = `recurring_sources.${list}.${i}`;
    return [
      [name, `${path}.name`],
      [ein && number(ein), `${path}.ein`],
      [amount, `${path}.amount`],
    ];
  };
  const amount = (value: number | undefined) =>
    value === undefined ? undefined : roundDollars(value);
  section(
    "Wages (Form W-2)",
    [
      { title: "Employer", at: LEFT },
      { title: "EIN", at: 282 },
      { title: "1 Wages", at: 410, amounts: true },
      { title: "2 Tax", at: 480, amounts: true },
      { title: "5 Medicare", at: RIGHT, amounts: true },
    ],
    documents.w2s.map((w2, i) => [
      ...payer("w2Employers", i),
      [amount(w2.box2), `w2.${i}.box2`],
      [amount(w2.box5), `w2.${i}.box5`],
    ]),
  );
  section(
    "Pensions and IRAs (Form 1099-R)",
    [
      { title: "Payer", at: LEFT },
      { title: "EIN", at: 282 },
      { title: "1 Gross", at: 410, amounts: true },
      { title: "2a Taxable", at: 470, amounts: true },
      { title: "4 Tax", at: 522, amounts: true },
      { title: "7 Code", at: RIGHT, amounts: true },
    ],
    documents.retirement.map((row, i) => [
      ...payer("retirementPayers", i),
      [amount(row.box2a), `1099r.${i}.box2a`],
      [amount(row.box4), `1099r.${i}.box4`],
      [row.box7, `1099r.${i}.box7`],
    ]),
  );
}

/* Amounts above zero, as the prior-year facts hold them. */
export interface Carryovers {
  shortTerm?: number;
  longTerm?: number;
  charitable?: number;
}

export function drawCarryovers(book: Book, packet: Packet, carryovers: Carryovers): void {
  const { shortTerm = 0, longTerm = 0, charitable = 0 } = carryovers;
  if (sum(shortTerm, longTerm, charitable) === 0) return;
  const ctx = openTable(book, packet, "Carryovers from 2024 to 2025");
  const rows: Array<[label: string, amount: number, field: string]> = [
    ["Short-term capital loss", shortTerm, "schedule_d.printedCarryover.shortTerm"],
    ["Long-term capital loss", longTerm, "schedule_d.printedCarryover.longTerm"],
    ["Gifts to charity", charitable, "charitable_carryover.totalCarryover"],
  ];
  drawTable(
    ctx,
    [
      { title: "Carryover", at: LEFT },
      { title: "To 2025", at: RIGHT, amounts: true },
    ],
    rows
      .filter(([, amount]) => amount > 0)
      .map(([label, amount, field]) => [[label], [amount, field]]),
    100,
  );
}
