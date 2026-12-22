/*
 * An IRA or plan custodian's statement in place of Form 1099-R: one row for each
 * distribution, with the less common boxes under it. A dark band, small type,
 * no grid. The samples it was compared with are in README.md.
 */

import { rgb } from "@cantoo/pdf-lib";
import {
  PAGE_H,
  PAGE_W,
  drawBox,
  drawLine,
  drawText,
  drawTextCenter,
  drawTextRight,
  drawWrapped,
  fmtMoney,
  widthOf,
  type Ctx,
} from "./draw.js";
import type { Distribution, PrintedDistribution } from "./form1099R.js";
import type { DocumentParties, DrawLayout } from "./layout.js";
import { drawFitted, drawParts, maskTin } from "./printing.js";

const NAVY = rgb(0.11, 0.2, 0.36);
const PALE = rgb(0.92, 0.94, 0.97);
const WHITE = rgb(1, 1, 1);

const X_LEFT = 36;
const X_END = 576;
const Y_BOTTOM = 690;

type Column = { xEnd: number; box: string; title: string } & (
  | { kind: "amount"; key: "box1" | "box2a" | "box4" | "box14" | "box16" }
  | { kind: "text"; key: "box7" | "box15" }
  | { kind: "check"; key: "taxableAmountNotDetermined" | "totalDistribution" | "box7IraSepSimple" }
);

const COLUMNS: Column[] = [
  { xEnd: 118, box: "1", title: "Gross distribution", kind: "amount", key: "box1" },
  { xEnd: 182, box: "2a", title: "Taxable amount", kind: "amount", key: "box2a" },
  {
    xEnd: 222,
    box: "2b",
    title: "Taxable amt. not determined",
    kind: "check",
    key: "taxableAmountNotDetermined",
  },
  { xEnd: 258, box: "2b", title: "Total distrib.", kind: "check", key: "totalDistribution" },
  { xEnd: 322, box: "4", title: "Federal tax withheld", kind: "amount", key: "box4" },
  { xEnd: 354, box: "7", title: "Distrib. code(s)", kind: "text", key: "box7" },
  { xEnd: 390, box: "7", title: "IRA/SEP/ SIMPLE", kind: "check", key: "box7IraSepSimple" },
  { xEnd: 446, box: "14", title: "State tax withheld", kind: "amount", key: "box14" },
  { xEnd: 510, box: "15", title: "State/Payer's state no.", kind: "text", key: "box15" },
  { xEnd: X_END, box: "16", title: "State distribution", kind: "amount", key: "box16" },
];

const DETAILS: Array<[key: keyof Distribution, label: string]> = [
  ["planName", "Plan"],
  ["box3", "Box 3 Capital gain (included in box 2a)"],
  ["box5", "Box 5 Employee contributions/Roth contributions/insurance premiums"],
  ["box6", "Box 6 Net unrealized appreciation in employer's securities"],
  ["box8", "Box 8 Other"],
  ["box8Percent", "Box 8 Share of the annuity contract"],
  ["box9a", "Box 9a Your percentage of total distribution"],
  ["box9b", "Box 9b Total employee contributions"],
  ["box10", "Box 10 Amount allocable to IRR within 5 years"],
  ["box11", "Box 11 1st year of designated Roth contributions"],
  ["box12", "Box 12 FATCA filing requirement"],
  ["box13", "Box 13 Date of payment"],
  ["box17", "Box 17 Local tax withheld"],
  ["box18", "Box 18 Name of locality"],
  ["box19", "Box 19 Local distribution"],
];

/* What the codes of box 7 mean, in short. */
const CODES: Record<string, string> = {
  1: "Early distribution, no known exception",
  2: "Early distribution, exception applies",
  3: "Disability",
  4: "Death",
  7: "Normal distribution",
  8: "Excess contributions plus earnings, taxable this year",
  B: "Designated Roth account distribution",
  G: "Direct rollover",
  H: "Direct rollover from a designated Roth account to a Roth IRA",
  J: "Early distribution from a Roth IRA",
  N: "Recharacterized IRA contribution made for this year",
  P: "Excess contributions plus earnings, taxable last year",
  Q: "Qualified distribution from a Roth IRA",
  R: "Recharacterized IRA contribution made for last year",
  S: "Early distribution from a SIMPLE IRA in the first two years",
  T: "Roth IRA distribution, exception applies",
};

const isPercent = (key: string) => key === "box8Percent" || key === "box9a";

function detailText(key: string, value: string | number | boolean): string {
  if (typeof value === "boolean") return "X";
  if (typeof value === "string") return value;
  if (isPercent(key)) return `${value}%`;
  return key === "box11" ? String(value) : fmtMoney(value);
}

function drawBand(ctx: Ctx, payerName: string, taxYear: number) {
  drawBox(ctx, 0, 0, PAGE_W, 46, { fill: NAVY, borderWidth: 0 });
  drawFitted(ctx, payerName, X_LEFT, 15, 350, {
    size: 15,
    bold: true,
    color: WHITE,
    field: "issuer.name",
  });
  drawTextRight(ctx, `${taxYear} Tax Reporting Statement`, X_END, 13, {
    size: 11,
    bold: true,
    color: WHITE,
  });
  drawTextRight(ctx, "Form 1099-R", X_END, 27, { size: 9, color: WHITE });
}

function drawParties(ctx: Ctx, form: PrintedDistribution, parties: DocumentParties) {
  const { issuer, recipient, accountNumber } = parties;
  const block = (xPos: number, title: string, lines: Array<[string | undefined, string]>) => {
    drawText(ctx, title, xPos, 60, { size: 7, bold: true, color: NAVY });
    lines.forEach(([text, field], index) =>
      drawFitted(ctx, text ?? "", xPos, 71 + index * 11.5, 256, { size: 9, field }),
    );
  };
  block(X_LEFT, "RECIPIENT", [
    [recipient.name, "recipient.name"],
    [recipient.street, "recipient.street"],
    [recipient.cityStateZip, "recipient.cityStateZip"],
  ]);
  block(316, "PAYER", [
    [form.payerName, "issuer.name"],
    [issuer.street, "issuer.street"],
    [issuer.cityStateZip, "issuer.cityStateZip"],
    [issuer.phone, "issuer.phone"],
  ]);
  drawBox(ctx, X_LEFT, 122, X_END - X_LEFT, 26, { fill: PALE, borderWidth: 0 });
  const numbers: Array<[xPos: number, label: string, text: string, field: string]> = [
    [X_LEFT + 6, "Account number", accountNumber ?? "", "accountNumber"],
    [230, "Recipient's TIN", maskTin(recipient.tin), "recipient.tin"],
    [316, "Payer's TIN", form.payerTin ?? "", "issuer.tin"],
  ];
  for (const [xPos, label, text, field] of numbers) {
    drawText(ctx, label, xPos, 125, { size: 6.5 });
    drawFitted(ctx, text, xPos, 134, 180, { size: 9.5, bold: true, field });
  }
  drawText(ctx, "CORRECTED (if checked)", 470, 131, { size: 7 });
  drawCheck(ctx, 556, 131, form.corrected, "corrected");
}

function drawCheck(
  ctx: Ctx,
  xPos: number,
  yPos: number,
  checked: boolean | undefined,
  field: string,
) {
  drawBox(ctx, xPos, yPos, 7.5, 7.5);
  if (checked === true) drawText(ctx, "X", xPos + 1.4, yPos + 0.3, { size: 7, bold: true, field });
}

function drawTableHead(ctx: Ctx, yPos: number): number {
  drawText(
    ctx,
    "Distributions From Pensions, Annuities, Retirement or Profit-Sharing Plans, IRAs, Insurance Contracts, etc.",
    X_LEFT,
    yPos,
    { size: 9, bold: true, color: NAVY },
  );
  const note = "OMB No. 1545-0119.  Copy B, for the recipient.  Substitute statement.";
  drawText(ctx, note, X_LEFT, yPos + 12, { size: 7 });
  let xPos = X_LEFT + 14;
  for (const { xEnd, box, title } of COLUMNS) {
    const center = (xPos + xEnd) / 2 + 2;
    drawTextCenter(ctx, `Box ${box}`, center, yPos + 28, { size: 6.5, bold: true });
    const words = title.split(" ");
    const half = Math.ceil(words.length / 2);
    [words.slice(0, half), words.slice(half)].forEach((line, index) =>
      drawTextCenter(ctx, line.join(" "), center, yPos + 36 + index * 7, { size: 5.8 }),
    );
    xPos = xEnd;
  }
  drawLine(ctx, X_LEFT, yPos + 52, X_END, yPos + 52, { thickness: 1.2 });
  return yPos + 54;
}

/* The boxes that have no column, three to a line. */
function detailLines(ctx: Ctx, form: Distribution, path: string) {
  const lines: Array<Array<{ text: string; field?: string }>> = [];
  let width = Infinity;
  for (const [key, label] of DETAILS) {
    const value = form[key] as string | number | boolean | undefined;
    if (value === undefined || value === false) continue;
    const parts = [
      { text: `${label}  ` },
      { text: detailText(key, value), field: `${path}${key}` },
      { text: "      " },
    ];
    const added = parts.reduce((sum, { text }) => sum + widthOf(ctx.reg, text, 7), 0);
    if (width + added > X_END - X_LEFT - 14) {
      lines.push([]);
      width = 0;
    }
    lines[lines.length - 1].push(...parts);
    width += added;
  }
  return lines;
}

function drawDistribution(ctx: Ctx, form: Distribution, path: string, index: number, yPos: number) {
  drawText(ctx, String(index + 1), X_LEFT + 2, yPos + 5, { size: 8.5, bold: true });
  let xPos = X_LEFT + 14;
  for (const column of COLUMNS) {
    const { xEnd, kind, key } = column;
    const center = (xPos + xEnd) / 2 + 2;
    if (kind === "check") {
      const [checked, field] =
        key === "box7IraSepSimple" ? [form[key], key] : [form.box2b?.[key], `box2b.${key}`];
      drawCheck(ctx, center - 4, yPos + 5, checked, `${path}${field}`);
    } else {
      const value = form[key];
      const text = typeof value === "number" ? fmtMoney(value) : (value ?? "");
      const style = { size: 8.5, field: `${path}${key}`, bold: key === "box7" };
      if (key === "box7") drawTextCenter(ctx, text, center, yPos + 5, style);
      else drawFitted(ctx, text, xPos + 4, yPos + 5, xEnd - xPos - 4, { ...style, right: true });
    }
    xPos = xEnd;
  }
}

/* The codes on this statement, each with its meaning. */
function drawLegend(ctx: Ctx, forms: Distribution[], yPos: number) {
  const codes = [...new Set(forms.flatMap(({ box7 }) => box7.split("")))].filter(
    (code) => code in CODES,
  );
  const meanings = codes.map((code) => `${code} = ${CODES[code]}`).join(";  ");
  const width = X_END - X_LEFT;
  let yLine = yPos;
  if (codes.length > 0)
    yLine =
      drawWrapped(ctx, `Box 7 codes on this statement:  ${meanings}.`, X_LEFT, yPos, width, {
        size: 7.5,
      }) + 6;
  const notice =
    "Report this income on your federal tax return. If this statement shows federal income tax withheld in box 4, attach this copy to your return. This information is being furnished to the IRS. Each numbered line is a separate Form 1099-R.";
  drawWrapped(ctx, notice, X_LEFT, yLine, width, { size: 7.5 });
}

export const distributionCustodian: DrawLayout<PrintedDistribution> = (
  ctx,
  form,
  parties,
  taxYear,
) => {
  const forms: Distribution[] = [form, ...(form.more ?? [])];
  drawBand(ctx, form.payerName, taxYear);
  drawParties(ctx, form, parties);
  let yPos = drawTableHead(ctx, 162);
  const newPage = () => {
    ctx.page = ctx.page.doc.addPage([PAGE_W, PAGE_H]);
    drawBand(ctx, form.payerName, taxYear);
  };
  forms.forEach((distribution, index) => {
    const path = index === 0 ? "" : `more.${index - 1}.`;
    const details = detailLines(ctx, distribution, path);
    const height = 20 + details.length * 10;
    if (yPos + height > Y_BOTTOM) {
      newPage();
      yPos = drawTableHead(ctx, 62);
    }
    if (index % 2 === 1)
      drawBox(ctx, X_LEFT, yPos, X_END - X_LEFT, height, { fill: PALE, borderWidth: 0 });
    drawDistribution(ctx, distribution, path, index, yPos);
    details.forEach((parts, line) =>
      drawParts(ctx, parts, X_LEFT + 14, yPos + 18 + line * 10, { size: 7 }),
    );
    yPos += height;
  });
  drawLine(ctx, X_LEFT, yPos + 1, X_END, yPos + 1);
  drawLegend(ctx, forms, yPos + 12);
};
