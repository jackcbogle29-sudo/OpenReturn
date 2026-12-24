/*
 * Schedule K-1 (Form 1065) as a partnership's tax software prints it: values
 * typed in capitals on the official face, "STMT" where the amount is on a
 * statement, and statement pages with tables and notes. The value object is the
 * one scheduleK1Form1065.ts prints, and the statements hold only its values.
 */

import { StandardFonts } from "@cantoo/pdf-lib";
import type { K1Box, PartnershipK1FactValue } from "../../../src/facts/index.js";
import { rowFor } from "../../../src/federal/passThrough/boxTable.js";
import { PARTNERSHIP_BOXES } from "../../../src/federal/passThrough/partnershipBoxes.js";
import { drawBox, drawLine, drawText, drawTextCenter, drawTextRight, wrapText } from "./draw.js";
import { drawFitted } from "./irsGrid.js";
import type { DocumentParties, DrawLayout } from "./layout.js";
import {
  PART_III_X,
  X0,
  X_END,
  k1Amount,
  nextPage,
  type Ctx,
  type K1Grid,
  type PlacedK1Box,
} from "./scheduleK1Draw.js";
import {
  PARTNERSHIP_GRID,
  capitalRows,
  drawK1Form1065Face,
  partnershipParties,
  type PrintedPartnershipK1,
} from "./scheduleK1Form1065.js";
import { section199ARows, type PrintedK1 } from "./scheduleK1Statement.js";

/* The rows the official face has. The other layout has more, so that it never needs a statement. */
const OFFICIAL_ROWS: Record<string, number> = { "11": 2, "13": 3, "20": 5, "21": 1 };
const [LEFT, RIGHT] = PARTNERSHIP_GRID.map((column) =>
  column.map((slot) => ({ ...slot, rows: OFFICIAL_ROWS[slot.box] ?? slot.rows })),
);
const FACE_GRID: K1Grid = [LEFT, [...RIGHT, { box: "", label: "", rows: 3, grey: true }]];
const SLOTS = FACE_GRID.flat();

/* An item the instructions want explained prints its amount on the statement only. */
const onStatementOnly = (entry: K1Box) => entry.code === "ZZ";

/* What fits on the face; the last row of a full box says "STMT" for the rest. */
function faceBoxes(boxes: K1Box[]): PlacedK1Box[] {
  const placed = boxes.map((entry, at) => ({
    ...entry,
    at,
    amount: onStatementOnly(entry) ? undefined : entry.amount,
  }));
  const more: PlacedK1Box[] = [];
  const left = SLOTS.flatMap(({ box, rows }) => {
    const entries = placed.filter((entry) => entry.box === box);
    if (entries.length <= rows) return [];
    more.push({ box, at: undefined });
    return entries.slice(rows - 1);
  });
  return [...placed.filter((entry) => !left.includes(entry)), ...more];
}

/* One line of a statement: a heading, a note, or an item with its code and amount. */
interface Line {
  heading?: string;
  onNewPage?: boolean;
  text?: string;
  /* Of the heading or the text, when it is a value of the K-1. */
  field?: string;
  /* A note stands apart from the items above it. */
  note?: boolean;
  code?: [text: string, field: string];
  amount?: [text: string, field?: string];
}

const NOTES: Record<string, string> = {
  "13A":
    "Cash contributions the partnership made to public charities. Report your share on Schedule A (Form 1040), line 11.",
  "13H":
    "Investment interest expense. Your deduction may be limited. Report this amount on Form 4952, line 1.",
  "13AE":
    "Deductions related to portfolio income. An individual partner cannot deduct this amount on a federal return. Some states allow it.",
  "20A":
    "Investment income. This amount is included in the portfolio income reported elsewhere on this Schedule K-1: do not report it again. Use it on Form 4952, line 4a, if you deduct investment interest.",
  "20B": "Investment expenses included in box 13. Use this amount on Form 4952, line 5.",
};

/* Each box with codes: a table of its items, then the notes on them. */
function boxLines(value: PartnershipK1FactValue): Line[] {
  const items = value.boxes.map((entry, at) => ({ ...entry, at }));
  return SLOTS.filter((slot) => slot.coded).flatMap(({ box, label }) => {
    const entries = items.filter((entry) => entry.box === box && entry.code !== undefined);
    if (entries.length === 0) return [];
    const rows = entries.map(({ code = "", amount, at }): Line => ({
      code: [code, `boxes.${at}.code`],
      text: rowFor(PARTNERSHIP_BOXES, box, code).label,
      amount: amount === undefined ? ["Statement"] : [k1Amount(amount), `boxes.${at}.amount`],
    }));
    const notes = entries.flatMap(({ code, amount, at }): Line[] => {
      const text = NOTES[`${box}${code}`];
      if (text === undefined || amount === undefined) return [];
      const field = `boxes.${at}.amount`;
      return [{ text: `Code ${code}: ${text}`, note: true, amount: [k1Amount(amount), field] }];
    });
    return [{ heading: `Schedule K-1, box ${box} - ${label}` }, ...rows, ...notes];
  });
}

function section199ALines(value: PartnershipK1FactValue): Line[] {
  if (!value.section199A) return [];
  return [
    {
      heading: "Statement A - QBI pass-through entity reporting (box 20, code Z)",
      onNewPage: true,
    },
    {
      note: true,
      text: "The information below is your share of the partnership’s qualified trade or business. You need it to figure your deduction under section 199A on Form 8995 or Form 8995-A. It is not income in addition to the amounts on Schedule K-1.",
    },
    ...section199ARows(value.section199A).map(([text, amount, field]): Line => ({
      text,
      amount: [amount, field],
    })),
  ];
}

function capitalLines(value: PartnershipK1FactValue): Line[] {
  const rows = capitalRows(value).filter((row) => row.values[0] !== "");
  if (rows.length === 0) return [];
  return [
    { heading: "Schedule K-1, item L - partner’s capital account analysis" },
    ...rows.map(({ label, values, fields }): Line => ({
      text: label,
      amount: [values[0], fields[0]],
    })),
    {
      note: true,
      text: "The partnership reports your capital account on the tax basis method. It is not your basis in the partnership interest: that also counts your share of liabilities. You must keep your own record of your basis.",
    },
  ];
}

const k3Lines = (value: PartnershipK1FactValue): Line[] => [
  { heading: "Schedule K-3 notice (box 16)" },
  {
    note: true,
    text: value.scheduleK3Attached
      ? "Schedule K-3 reports your share of the partnership’s items of international tax relevance. You need it to claim a foreign tax credit. It is provided separately from this statement."
      : "You will not receive Schedule K-3 from the partnership unless you request it. If you need the information on Schedule K-3 to complete your return, please notify the partnership.",
  },
];

const supplementLines = ({ supplement = [] }: PrintedK1<object>): Line[] =>
  supplement.flatMap(({ heading, lines }, at) => [
    { heading, field: `supplement.${at}.heading` },
    ...lines.map(({ text, amount }, index): Line => {
      const line = `supplement.${at}.lines.${index}`;
      return {
        text,
        field: `${line}.text`,
        ...(amount !== undefined && { amount: [k1Amount(amount), `${line}.amount`] }),
      };
    }),
  ]);

const TOP = 98;
const BOTTOM = 740;
const SIZE = 8.5;
const STEP = 11.5;

function startPage(
  face: Ctx,
  value: PartnershipK1FactValue,
  parties: DocumentParties,
  year: number,
) {
  const { doc } = face.page;
  const ctx = {
    ...nextPage(face),
    reg: doc.embedStandardFont(StandardFonts.Courier),
    bold: doc.embedStandardFont(StandardFonts.CourierBold),
  };
  const { name, tin } = parties.recipient;
  drawFitted(ctx, value.entityName.toUpperCase(), [X0, 480], 40, "issuer.name");
  drawTextRight(ctx, value.entityEin, X_END, 40, { field: "issuer.tin" });
  drawFitted(ctx, name.toUpperCase(), [X0, 480], 53, "recipient.name");
  drawTextRight(ctx, tin, X_END, 53, { field: "recipient.tin" });
  const title = `SCHEDULE K-1 (FORM 1065) ${year}   SUPPLEMENTAL INFORMATION`;
  drawTextCenter(ctx, title, (X0 + X_END) / 2, 76, { size: 9.5, bold: true });
  drawLine(ctx, X0, 92, X_END, 92);
  drawTextRight(ctx, `STATEMENT(S) ${doc.getPageCount() - 1}`, X_END, 752, { size: SIZE });
  return ctx;
}

/* Draws one line of a statement; returns where the next one starts. */
function drawStatementLine(ctx: Ctx, line: Line, yStart: number): number {
  const gap = line.note ? 4 : 0;
  const yPos = yStart + gap;
  if (line.heading) {
    drawText(ctx, line.heading.toUpperCase(), X0, yPos + 8, {
      ...{ size: SIZE, bold: true },
      field: line.field,
    });
    drawLine(ctx, X0, yPos + 20, X_END, yPos + 20, { thickness: 0.3 });
    return yPos + 26;
  }
  if (line.code) drawText(ctx, line.code[0], X0 + 6, yPos, { size: SIZE, field: line.code[1] });
  const texts = wrapText(ctx.reg, line.text ?? "", 400, SIZE);
  texts.forEach((text, i) =>
    drawText(ctx, text.toUpperCase(), X0 + (line.code ? 36 : 6), yPos + i * STEP, {
      size: SIZE,
      field: line.field,
    }),
  );
  const yLast = yPos + (texts.length - 1) * STEP;
  const [amount = "", field] = line.amount ?? [];
  drawTextRight(ctx, amount.toUpperCase(), X_END - 4, yLast, { size: SIZE, field });
  return yLast + STEP + gap;
}

export const scheduleK1SoftwareLayout: DrawLayout<PrintedPartnershipK1> = (
  page,
  value,
  parties,
  year,
) => {
  const face: Ctx = { ...page, typed: page.page.doc.embedStandardFont(StandardFonts.Courier) };
  const partIII = { grid: FACE_GRID, boxes: faceBoxes(value.boxes) };
  const bottom = drawK1Form1065Face(
    face,
    value,
    partnershipParties(parties, "E-FILE"),
    year,
    partIII,
  );
  drawBox(face, PART_III_X, bottom, X_END - PART_III_X, 742 - bottom);
  drawText(face, "For IRS Use Only", PART_III_X + 6, bottom + 6, { size: 7 });
  let ctx = startPage(face, value, parties, year);
  let yPos = TOP;
  const lines = [
    ...boxLines(value),
    ...section199ALines(value),
    ...capitalLines(value),
    ...supplementLines(value),
    ...k3Lines(value),
  ];
  for (const line of lines) {
    if (line.onNewPage || yPos > BOTTOM - (line.heading ? 80 : 40)) {
      ctx = startPage(face, value, parties, year);
      yPos = TOP;
    }
    yPos = drawStatementLine(ctx, line, yPos);
  }
};
