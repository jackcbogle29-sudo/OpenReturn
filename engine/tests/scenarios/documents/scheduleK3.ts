/*
 * Schedule K-3 (Form 1065), Partner's Share of Income, Deductions, Credits,
 * etc.—International (2025), as extra pages after the partner's Schedule K-1.
 * Items, parts, lines, columns and labels follow the IRS form
 * (irs.gov/pub/irs-prior/f1065sk3--2025.pdf), which has 20 pages: this prints the
 * first page and the parts that hold an amount, Part II Section 1 (gross income)
 * and Part III Section 4 (foreign taxes).
 */

import { PDFDocument } from "@cantoo/pdf-lib";
import type { PartnershipK1FactValue } from "../../../src/facts/index.js";
import { drawBox, drawText, drawTextRight, drawWrapped, type Ctx } from "./draw.js";
import {
  addPage,
  checkbox,
  embedK1Fonts,
  k1Amount,
  partyLines,
  X0,
  X_END,
  type K1Owner,
  type K1Party,
} from "./scheduleK1Draw.js";

/* One country's amount on a line of Part II Section 1: U.S. source in column (a), foreign in column (c), passive. */
export interface K3Row {
  line: string;
  /* The two-letter code, "US" for U.S. source. */
  country: string;
  amount: number;
}

export interface ScheduleK3 {
  k1: PartnershipK1FactValue;
  partnership: Omit<K1Party, "name">;
  partner: K1Owner;
  grossIncome: K3Row[];
  /* Part III Section 4 line 1: tax withheld or paid, passive category, by country. */
  foreignTaxes?: Array<{ country: string; amount: number }>;
}

const PARTS = [
  "Partner’s share of partnership’s other current year international information",
  "Foreign tax credit limitation",
  "Other information for preparation of Form 1116 or 1118",
  "Information on partner’s section 250 deduction with respect to foreign-derived intangible income (FDII)",
  "Distributions from foreign corporations to partnership",
  "Information on partner’s section 951(a)(1) and section 951A inclusions",
  "Information regarding passive foreign investment companies (PFICs)",
  "Partnership’s interest in foreign corporation income (section 960)",
  "Partner’s information for base erosion and anti-abuse tax (section 59A)",
  "Foreign partner’s character and source of income and deductions",
  "Section 871(m) covered partnerships",
  "Reserved for future use",
  "Foreign partner’s distributive share of deemed sale items on transfer of partnership interest",
];

const GROSS_INCOME: Array<[line: string, label: string]> = [
  ["1", "Sales"],
  ["2", "Gross income from performance of services"],
  ["3", "Gross rental real estate income"],
  ["4", "Other gross rental income"],
  ["5", "Guaranteed payments"],
  ["6", "Interest income"],
  ["7", "Ordinary dividends (exclude amount on line 8)"],
  ["8", "Qualified dividends"],
  ["9", "Reserved for future use"],
  ["10", "Royalties and license fees"],
  ["11", "Net short-term capital gain"],
  ["12", "Net long-term capital gain"],
  ["13", "Collectibles (28%) gain"],
  ["14", "Unrecaptured section 1250 gain"],
  ["15", "Net section 1231 gain"],
  ["16", "Section 986(c) gain"],
  ["17", "Section 987 gain"],
  ["18", "Section 988 gain"],
  ["19", "Reserved for future use"],
  ["20", "Other income (see instructions)"],
  ["21", "Reserved for future use"],
  ["22", "Reserved for future use"],
  ["23", "Reserved for future use"],
];

const COLUMN_W = 50;
const ROW_H = 15;

interface Column {
  heading: string;
  /* The amount this column prints for a row, if any. */
  amountOf: (row: { country: string; amount: number }) => number | undefined;
}

const usOnly: Column["amountOf"] = ({ country, amount }) => (country === "US" ? amount : undefined);
const foreignOnly: Column["amountOf"] = ({ country, amount }) =>
  country === "US" ? undefined : amount;
const none: Column["amountOf"] = () => undefined;
const every: Column["amountOf"] = ({ amount }) => amount;

const INCOME_COLUMNS: Column[] = [
  { heading: "(a) U.S. source", amountOf: usOnly },
  { heading: "(b) Foreign branch category income", amountOf: none },
  { heading: "(c) Passive category income", amountOf: foreignOnly },
  { heading: "(d) General category income", amountOf: none },
  { heading: "(e) Other (category code)", amountOf: none },
  { heading: "(f) Sourced by partner", amountOf: none },
  { heading: "(g) Total", amountOf: every },
];

const TAX_COLUMNS: Column[] = [
  { heading: "(b) Section 951A category income", amountOf: none },
  { heading: "(c) Foreign branch category income", amountOf: none },
  { heading: "(d) Passive category income", amountOf: foreignOnly },
  { heading: "(e) General category income", amountOf: none },
  { heading: "(f) Other (category code)", amountOf: none },
  { heading: "(g) Total", amountOf: every },
];

function drawHeading(ctx: Ctx, k3: ScheduleK3, year: number, page: string) {
  drawText(ctx, `Schedule K-3 (Form 1065) ${year}`, X0, 36, { size: 8.5, bold: true });
  drawTextRight(ctx, page, X_END, 36, { size: 8.5, bold: true });
  drawText(ctx, `${k3.k1.entityName}   ${k3.k1.entityEin}`, X0, 50, { size: 8 });
  drawTextRight(ctx, `${k3.partner.name}   ${k3.partner.tin}`, X_END, 50, { size: 8 });
}

function drawFirstPage(ctx: Ctx, k3: ScheduleK3, year: number) {
  drawText(ctx, "Schedule K-3", X0, 36, { size: 11, bold: true });
  drawText(ctx, "(Form 1065)", X0, 50, { size: 9, bold: true });
  drawText(ctx, "Partner’s Share of Income, Deductions,", X0 + 120, 36, { size: 11, bold: true });
  drawText(ctx, "Credits, etc.—International", X0 + 120, 50, { size: 11, bold: true });
  drawTextRight(ctx, String(year), X_END, 36, { size: 18, bold: true });
  const party = (
    xPos: number,
    letters: [string, string],
    who: string,
    lines: string[],
    tin: string,
  ) => {
    drawBox(ctx, xPos, 72, 268, 26);
    drawText(ctx, `${letters[0]}  ${who}’s identifying number`, xPos + 4, 75, { size: 6.5 });
    drawText(ctx, tin, xPos + 10, 84, { size: 9 });
    drawBox(ctx, xPos, 98, 268, 50);
    const label = `${letters[1]}  ${who}’s name, address, city, state, and ZIP code`;
    drawText(ctx, label, xPos + 4, 101, { size: 6.5 });
    lines.forEach((line, i) => drawText(ctx, line, xPos + 10, 111 + i * 12, { size: 9 }));
  };
  const partnership = partyLines({ name: k3.k1.entityName, ...k3.partnership });
  party(X0, ["A", "B"], "Partnership", partnership, k3.k1.entityEin);
  party(X0 + 272, ["C", "D"], "Partner", partyLines(k3.partner), k3.partner.tin);
  drawText(ctx, "E  Check to indicate the parts of Schedule K-3 that apply.", X0, 162, {
    size: 8.5,
    bold: true,
  });
  drawText(ctx, "Yes", X_END - 52, 162, { size: 8, bold: true });
  drawText(ctx, "No", X_END - 18, 162, { size: 8, bold: true });
  PARTS.forEach((label, i) => {
    const yPos = 180 + i * 20;
    const applies = i === 1 || (i === 2 && k3.foreignTaxes !== undefined);
    drawText(ctx, `${i + 1}   ${label}`, X0 + 10, yPos, { size: 7.5 });
    checkbox(ctx, X_END - 48, yPos, applies);
    checkbox(ctx, X_END - 16, yPos, !applies);
  });
}

/* The column headings, right-aligned to the page's edge; returns each column's left edge. */
function drawColumns(ctx: Ctx, columns: Column[], first: string, yPos: number): number[] {
  const left = columns.map((_, i) => X_END - (columns.length - i) * COLUMN_W);
  drawBox(ctx, X0, yPos, left[0] - X0, 34);
  drawText(ctx, first, X0 + 4, yPos + 12, { size: 7.5, bold: true });
  columns.forEach(({ heading }, i) => {
    drawBox(ctx, left[i], yPos, COLUMN_W, 34);
    drawWrapped(ctx, heading, left[i] + 2, yPos + 3, COLUMN_W - 4, { size: 6, lineGap: 1 });
  });
  return left;
}

/* One row of a table: its label and the amount of each column that has one. */
function drawRow(
  ctx: Ctx,
  label: string,
  left: number[],
  yPos: number,
  amounts: Array<number | undefined> = [],
) {
  drawBox(ctx, X0, yPos, left[0] - X0, ROW_H);
  drawText(ctx, label, X0 + 4, yPos + 4, { size: 7 });
  left.forEach((xPos, i) => {
    drawBox(ctx, xPos, yPos, COLUMN_W, ROW_H);
    const amount = amounts[i];
    if (amount) drawTextRight(ctx, k1Amount(amount), xPos + COLUMN_W - 3, yPos + 4, { size: 8 });
  });
}

const LETTERS = ["A", "B", "C"];

/* Part II Section 1: a line's amounts by country on rows A to C under it, and line 24, the totals. */
function drawGrossIncome(ctx: Ctx, k3: ScheduleK3) {
  drawText(ctx, "Part II   Foreign Tax Credit Limitation", X0, 68, { size: 10, bold: true });
  drawText(ctx, "Section 1—Gross Income", X0, 82, { size: 9, bold: true });
  const left = drawColumns(ctx, INCOME_COLUMNS, "Description", 96);
  let yPos = 130;
  for (const [line, label] of GROSS_INCOME) {
    drawRow(ctx, `${line}   ${label}`, left, yPos);
    yPos += ROW_H;
    k3.grossIncome
      .filter((row) => row.line === line)
      .forEach((row, i) => {
        const amounts = INCOME_COLUMNS.map(({ amountOf }) => amountOf(row));
        drawRow(ctx, `        ${LETTERS[i]}   ${row.country}`, left, yPos, amounts);
        yPos += ROW_H;
      });
  }
  const totals = INCOME_COLUMNS.map(({ amountOf }) =>
    k3.grossIncome.reduce((total, row) => total + (amountOf(row) ?? 0), 0),
  );
  const stated = k3.k1.scheduleK3?.totalGrossIncome;
  if (totals[6] !== stated)
    throw new Error(`Line 24 is ${totals[6]}, and the fact says ${stated}.`);
  drawRow(ctx, "24   Total gross income (combine lines 1 through 23)", left, yPos, totals);
}

function drawForeignTaxes(ctx: Ctx, taxes: Array<{ country: string; amount: number }>) {
  const title = "Part III   Other Information for Preparation of Form 1116 or 1118";
  drawText(ctx, title, X0, 68, { size: 10, bold: true });
  drawText(ctx, "Section 4—Foreign Taxes", X0, 82, { size: 9, bold: true });
  const left = drawColumns(ctx, TAX_COLUMNS, "Description                    (a) Type of tax", 96);
  drawRow(ctx, "1   Direct (section 901 or 903) foreign taxes: paid", left, 130);
  taxes.forEach((row, i) => {
    const amounts = TAX_COLUMNS.map(({ amountOf }) => amountOf(row));
    const label = `        ${LETTERS[i]}   ${row.country}                               WHTD`;
    drawRow(ctx, label, left, 130 + (i + 1) * ROW_H, amounts);
  });
}

/* The partner's K-1 with its Schedule K-3 behind it, as one package. */
export async function withScheduleK3(
  k1Pdf: Uint8Array,
  k3: ScheduleK3,
  year: number,
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(k1Pdf);
  const fonts = await embedK1Fonts(doc);
  drawFirstPage(addPage(doc, fonts), k3, year);
  const income = addPage(doc, fonts);
  drawHeading(income, k3, year, "Part II");
  drawGrossIncome(income, k3);
  if (k3.foreignTaxes) {
    const taxes = addPage(doc, fonts);
    drawHeading(taxes, k3, year, "Part III");
    drawForeignTaxes(taxes, k3.foreignTaxes);
  }
  return await doc.save();
}
