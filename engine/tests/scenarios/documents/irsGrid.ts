/*
 * One drawer for the simple IRS information returns (1099-NEC, 1099-MISC,
 * 1099-G, 1098-E, 1099-Q, W-2G), Copy B. A form is a list of boxes and a few
 * texts; everything the forms share is drawn here.
 *
 * All of them sit on one grid: the same column edges, and rows of 12 points
 * counted from the top line. Both were measured on the official PDFs.
 */

import { rgb, type PDFFont } from "@cantoo/pdf-lib";
import {
  drawBox,
  drawLine,
  drawText,
  drawTextCenter,
  drawTextRight,
  drawWrapped,
  fmtMoney,
  widthOf,
  wrapText,
  type Ctx,
} from "./draw.js";
import type { DocumentParties, DrawLayout, Revision } from "./layout.js";

/* Column edges, left to right. */
export const COL = {
  left: 49,
  tin2: 172,
  boxes: 295,
  name: 396,
  nameEnd: 468,
  right: 497,
  end: 576,
};
const TOP = 34.5;
export const rowY = (count: number) => TOP + count * 12;
const GREY = rgb(0.75, 0.75, 0.75);
const LABEL = 6;
const VALUE = 9;

export interface GridBox {
  /* Left and right edge in points, first and last row line. */
  at: [x0: number, x1: number, row0: number, row1: number];
  /* "1 Rents": the number prints in bold. */
  label?: string;
  /* The value: a key of the value object, or "issuer.tin", "recipient.name" and the like. */
  field?: string;
  /* A name and an address, one line each. */
  block?: string[];
  kind?: "money" | "check" | "grey";
  /* Box 4, "Federal income tax withheld", has a heavy frame and a bold label. */
  heavy?: boolean;
  /* A state box has two lines, for two states. A fact holds one state: it prints on the first line. */
  states?: boolean;
  /* Check boxes in a list under the label. */
  choices?: Array<[letter: string, text: string, field: string]>;
  /* No lines around it. */
  open?: boolean;
}

export interface GridForm {
  form: string; // "1099-NEC"
  revision?: Revision;
  omb: string;
  title: string[];
  /* Who keeps Copy B: "Recipient". */
  reader: string;
  notice?: string;
  noticeRow?: number;
  /* Printed under the form, in small print. */
  instructions: string;
  boxes: GridBox[];
  /* The cell with the form's name and year, when it is not the usual one. */
  drawName?: (ctx: Ctx, form: GridForm, taxYear: number) => void;
}

export const NOTICE =
  "This is important tax information and is being furnished to the IRS. If you are required to file a return, a negligence penalty or other sanction may be imposed on you if this income is taxable and the IRS determines that it has not been reported.";

/* A numbered box: "10a State" holds the value's box10a. */
export const numbered = (
  at: GridBox["at"],
  label: string,
  more: Partial<GridBox> = {},
): GridBox => ({ at, label, field: `box${label.split(" ")[0]}`, ...more });

export const money = (at: GridBox["at"], label: string, more: Partial<GridBox> = {}): GridBox =>
  numbered(at, label, { kind: "money", ...more });

export const check = (at: GridBox["at"], label: string): GridBox =>
  numbered(at, label, { kind: "check" });

/*
 * The left half: the payer, the two TINs and the recipient, each named as the
 * form names it. `rows` are the last rows of the five cells.
 */
export function partyBoxes(
  { payer, payerTin = payer, recipient }: { payer: string; payerTin?: string; recipient: string },
  rows: [payer: number, tins: number, name: number, street: number, city: number],
  ruled = true,
): GridBox[] {
  const [end, tins, name, street, city] = rows;
  const cell = (row0: number, row1: number, label: string, field: string): GridBox => ({
    at: [COL.left, COL.boxes, row0, row1],
    label,
    field,
    open: !ruled,
  });
  return [
    {
      at: [COL.left, COL.boxes, 0, end],
      label: `${payer} name, street address, city or town, state or province, country, ZIP or foreign postal code, and telephone no.`,
      block: ["issuer.name", "issuer.street", "issuer.cityStateZip", "issuer.phone"],
    },
    { at: [COL.left, COL.tin2, end, tins], label: `${payerTin} TIN`, field: "issuer.tin" },
    { at: [COL.tin2, COL.boxes, end, tins], label: `${recipient} TIN`, field: "recipient.tin" },
    { at: [COL.left, COL.boxes, tins, city] },
    cell(tins, name, `${recipient} name`, "recipient.name"),
    cell(name, street, "Street address (including apt. no.)", "recipient.street"),
    cell(
      street,
      city,
      "City or town, state or province, country, and ZIP or foreign postal code",
      "recipient.cityStateZip",
    ),
  ];
}

export const accountBox = (row0: number, row1: number): GridBox => ({
  at: [COL.left, COL.boxes, row0, row1],
  label: "Account number (see instructions)",
  field: "accountNumber",
});

/* Fields of a fact that the taxpayer tells: no form prints them. */
export const NOT_PRINTED: readonly string[] = [
  "businessId",
  "farmId",
  "farmRentalId",
  "rentalPropertyId",
  "personalPropertyRental",
];

/* The issuer's name and TIN are the value object's; the other party values are not. */
const PARTY_OF: Record<string, string> = {
  payerName: "issuer.name",
  payerTin: "issuer.tin",
  lenderName: "issuer.name",
  lenderTin: "issuer.tin",
};

type Values = Record<string, string | number | boolean | undefined>;

/* Every value the boxes can print, by its field. A value with no box throws: it would be lost. */
function valuesByField(boxes: GridBox[], value: object, parties: DocumentParties): Values {
  const known = new Set(
    boxes.flatMap((box) => [
      ...(box.field ? [box.field] : []),
      ...(box.block ?? []),
      ...(box.choices ?? []).map(([, , field]) => field),
    ]),
  );
  const values: Values = {
    accountNumber: parties.accountNumber,
    "issuer.street": parties.issuer.street,
    "issuer.cityStateZip": parties.issuer.cityStateZip,
    "issuer.phone": parties.issuer.phone,
    "recipient.name": parties.recipient.name,
    "recipient.tin": parties.recipient.tin,
    "recipient.street": parties.recipient.street,
    "recipient.cityStateZip": parties.recipient.cityStateZip,
  };
  for (const [key, entry] of Object.entries(value)) {
    if (entry === undefined || NOT_PRINTED.includes(key)) continue;
    const field = PARTY_OF[key] ?? key;
    if (!known.has(field)) throw new Error(`The form has no place for ${key}.`);
    values[field] = entry;
  }
  return values;
}

/* The largest size, 9 points or less by default, at which the text fits. */
export const fitSize = (font: PDFFont, text: string, width: number, size = VALUE): number =>
  Math.min(size, (size * width) / Math.max(widthOf(font, text, size), 1));

/* A value in one line that never leaves its cell: a long name prints smaller. */
export function drawFitted(
  ctx: Ctx,
  text: string,
  [x0, x1]: [number, number],
  yPos: number,
  field?: string,
) {
  const size = fitSize(ctx.reg, text, x1 - x0);
  drawText(ctx, text, x0, yPos + VALUE - size, { size, field });
}

export function drawCheck(ctx: Ctx, xPos: number, yPos: number, checked: boolean, field: string) {
  drawBox(ctx, xPos, yPos, 8, 8);
  if (checked) drawText(ctx, "X", xPos + 1.4, yPos + 0.4, { size: 8, bold: true, field });
}

/* A cell of two rows has room for one line of label, so a long label prints smaller there. */
function drawLabel(ctx: Ctx, box: GridBox, yPos: number) {
  const [x0, x1, row0, row1] = box.at;
  const [, number = "", text = ""] = /^(\d+[a-z]?)? ?(.*)$/.exec(box.label ?? "") ?? [];
  if (number) drawText(ctx, number, x0 + 3, yPos, { size: LABEL + 0.5, bold: true });
  const indent = number ? widthOf(ctx.bold, number, LABEL + 0.5) + 6 : 4;
  const low = row1 - row0 === 2;
  const width = x1 - x0 - indent - (low && box.kind === "check" ? 14 : 2);
  const font = box.heavy ? ctx.bold : ctx.reg;
  const oneLine = box.states || (low && box.kind !== "check");
  const size = oneLine ? Math.min(LABEL, (LABEL * width) / widthOf(font, text, LABEL)) : LABEL;
  drawWrapped(ctx, text, x0 + indent, yPos + 0.4, width + 0.1, {
    size,
    bold: box.heavy,
    lineGap: 1,
  });
}

function drawChoices(ctx: Ctx, box: GridBox, values: Values) {
  box.choices?.forEach(([letter, text, field], index) => {
    const [xPos, yPos] = [box.at[0] + 8, rowY(box.at[2]) + 12 + index * 11.5];
    drawText(ctx, letter, xPos, yPos + 1, { size: LABEL + 0.5, bold: true });
    drawCheck(ctx, xPos + 13, yPos, values[field] === true, field);
    drawText(ctx, text, xPos + 27, yPos + 1, { size: LABEL + 0.5 });
  });
}

function drawGridBox(ctx: Ctx, box: GridBox, values: Values) {
  const [x0, x1, row0, row1] = box.at;
  const [yTop, yBottom] = [rowY(row0), rowY(row1)];
  const lines = {
    fill: box.kind === "grey" ? GREY : undefined,
    borderWidth: box.heavy ? 1.5 : 0.5,
  };
  if (!box.open) drawBox(ctx, x0, yTop, x1 - x0, yBottom - yTop, lines);
  if (box.label) drawLabel(ctx, box, yTop + 3);
  drawChoices(ctx, box, values);
  box.block?.forEach((field, index) => {
    drawFitted(ctx, String(values[field] ?? ""), [x0 + 8, x1 - 4], yTop + 20 + index * 11, field);
  });
  const value = box.field === undefined ? undefined : values[box.field];
  const yValue = (box.states ? yBottom - 12 : yBottom) - 11.8;
  if (box.states) drawLine(ctx, x0, yBottom - 12, x1, yBottom - 12, { thickness: 0.25 });
  if (box.kind === "check") drawCheck(ctx, x1 - 13, yBottom - 12, value === true, box.field ?? "");
  if (box.kind === "money") {
    drawText(ctx, "$", x0 + 3, yValue, { size: VALUE });
    if (box.states) drawText(ctx, "$", x0 + 3, yBottom - 11.8, { size: VALUE });
  }
  if (typeof value === "number") {
    drawTextRight(ctx, fmtMoney(value), x1 - 4, yValue, { size: VALUE, field: box.field });
  } else if (typeof value === "string") {
    drawFitted(ctx, value, [x0 + 8, x1 - 4], yValue, box.field);
  }
}

export function drawBoxes(ctx: Ctx, boxes: GridBox[], value: object, parties: DocumentParties) {
  const values = valuesByField(boxes, value, parties);
  for (const box of boxes) drawGridBox(ctx, box, values);
}

/* Lines that end at the page's right edge, as in the forms' right column. */
export function drawRightLines(
  ctx: Ctx,
  lines: string[],
  yPos: number,
  opts: { size: number; bold?: boolean },
) {
  lines.forEach((line, index) =>
    drawTextRight(ctx, line, COL.end, yPos + index * (opts.size + 1.5), opts),
  );
}

export const drawNotice = (ctx: Ctx, notice: string, yPos: number) =>
  drawRightLines(ctx, wrapText(ctx.reg, notice, COL.end - COL.right - 3, 5.8), yPos, { size: 5.8 });

export const drawTitle = (ctx: Ctx, form: GridForm) =>
  drawRightLines(ctx, form.title, rowY(3) - form.title.length * 6, { size: 10, bold: true });

export function drawCopyFor(ctx: Ctx, form: GridForm) {
  drawLine(ctx, COL.nameEnd, rowY(6), COL.end, rowY(6));
  drawRightLines(ctx, ["Copy B"], rowY(6) + 2, { size: 9.5, bold: true });
  drawRightLines(ctx, [`For ${form.reader}`], rowY(6) + 15, { size: 8, bold: true });
  drawNotice(ctx, form.notice ?? NOTICE, rowY(form.noticeRow ?? 8.2));
}

function drawName(ctx: Ctx, form: GridForm, taxYear: number) {
  const width = COL.nameEnd - COL.name;
  drawBox(ctx, COL.name, rowY(0), width, 48);
  drawBox(ctx, COL.name, rowY(4), width, 24);
  drawText(ctx, `OMB No. ${form.omb}`, COL.name + 4, rowY(0) + 4, { size: 6.5 });
  drawText(ctx, "Form", COL.name + 4, rowY(0) + 22, { size: 6 });
  drawText(ctx, form.form, COL.name + 19, rowY(0) + 19, { size: 9.5, bold: true });
  const revision = `(${form.revision?.[0]})`;
  drawTextCenter(ctx, revision, COL.name + width / 2, rowY(0) + 37, { size: 6.5 });
  drawText(ctx, "For calendar year", COL.name + 10, rowY(4) + 3, { size: 6.5 });
  drawText(ctx, String(taxYear), COL.name + 26, rowY(4) + 12, { size: 9 });
  drawTitle(ctx, form);
  drawCopyFor(ctx, form);
}

function drawFooter(ctx: Ctx, form: GridForm, yPos: number) {
  drawLine(ctx, COL.left, yPos, COL.end, yPos);
  drawText(ctx, "Form", COL.left, yPos + 5, { size: 6.5 });
  drawText(ctx, form.form, COL.left + 17, yPos + 3, { size: 9, bold: true });
  const xNext = COL.left + 20 + widthOf(ctx.bold, form.form, 9);
  if (form.revision) drawText(ctx, `(${form.revision[1]})`, xNext, yPos + 5, { size: 6.5 });
  drawText(ctx, "(keep for your records)", 183, yPos + 5, { size: 7 });
  const page = `www.irs.gov/Form${form.form.replace("-", "")}`;
  drawText(ctx, page, COL.boxes + 6, yPos + 5, { size: 6.5 });
  const agency = "Department of the Treasury - Internal Revenue Service";
  drawTextRight(ctx, agency, COL.end, yPos + 5, { size: 6.5 });
}

/* A form whose boxes or revision differ between two years is a function of the tax year. */
export function gridLayout<Value extends object>(
  formOf: GridForm | ((taxYear: number) => GridForm),
): DrawLayout<Value> {
  return (ctx, value, parties, taxYear) => {
    const form = typeof formOf === "function" ? formOf(taxYear) : formOf;
    const bottom = Math.max(...form.boxes.map((box) => box.at[3]));
    drawBox(ctx, 244, TOP - 11, 9, 9);
    drawText(ctx, "CORRECTED (if checked)", 258, TOP - 11, { size: 9 });
    drawBoxes(ctx, form.boxes, value, parties);
    (form.drawName ?? drawName)(ctx, form, taxYear);
    drawFooter(ctx, form, rowY(bottom));
    const yText = rowY(bottom) + 40;
    drawText(ctx, `Instructions for ${form.reader}`, COL.left, yText, { size: 10, bold: true });
    drawWrapped(ctx, form.instructions, COL.left, yText + 16, COL.end - COL.left, {
      size: 7,
      lineGap: 2,
    });
  };
}
