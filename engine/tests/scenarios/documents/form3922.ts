/*
 * Form 3922, Transfer of Stock Acquired Through an Employee Stock Purchase Plan
 * Under Section 423(c), Copy B. The layout, box numbers and labels follow the
 * official form (Rev. April 2025): https://www.irs.gov/pub/irs-pdf/f3922.pdf
 */

import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import type { EsppPurchaseFactValue } from "../../../src/facts/index.js";
import {
  PAGE_H,
  PAGE_W,
  drawBox,
  drawText,
  drawTextCenter,
  drawTextRight,
  wrapText,
  type Ctx,
} from "./draw.js";
import {
  LABEL,
  X_BOXES,
  X_GRID_END,
  X_LEFT,
  X_NAME_CELL,
  X_NAME_CELL_END,
  X_PAGE_END,
  Y_ACCOUNT,
  Y_BOX_2,
  Y_BOX_5,
  Y_BOX_6,
  Y_EMPLOYEE,
  Y_END,
  Y_ROW_2,
  Y_TOP,
  cell,
  drawRightLines,
  value,
  type Form3921Parties,
} from "./form3921.js";

export interface Form3922Parties extends Form3921Parties {
  accountNumber?: string;
}

/* Row edges that Form 3921's grid does not have. */
const Y_CITY = 192;
const Y_BOX_8 = 204;

/* A price for one share prints with cents, or with more decimals when it has them: $ 37.4025. */
const price = (amount: number): string => {
  const [whole, decimals = ""] = String(amount).split(".");
  return `$ ${Number(whole).toLocaleString("en-US")}.${decimals.padEnd(2, "0")}`;
};

function drawParties(ctx: Ctx, espp: EsppPurchaseFactValue, parties: Form3922Parties) {
  cell(
    ctx,
    X_LEFT,
    Y_TOP,
    X_BOXES,
    Y_ROW_2,
    "CORPORATION’S name, street address, city or town, state or province, country, and ZIP " +
      "or foreign postal code",
  );
  [espp.employerName, parties.employerStreet, parties.employerCityStateZip].forEach((line, index) =>
    value(ctx, line, X_LEFT, Y_TOP + 26 + index * 12),
  );
  const xTinSplit = X_LEFT + 122;
  const row = (yPos: number, yEnd: number, label: string, text: string) => {
    cell(ctx, X_LEFT, yPos, X_BOXES, yEnd, label);
    value(ctx, text, X_LEFT, yEnd - 12);
  };
  cell(ctx, X_LEFT, Y_ROW_2, xTinSplit, Y_EMPLOYEE, "");
  drawText(ctx, "CORPORATION’S federal identification number", X_LEFT + 4, Y_ROW_2 + 4, {
    size: 5.4,
  });
  value(ctx, espp.employerTin ?? "", X_LEFT, Y_ROW_2 + 13);
  cell(ctx, xTinSplit, Y_ROW_2, X_BOXES, Y_EMPLOYEE, "EMPLOYEE’S identification number");
  value(ctx, parties.employeeTin, xTinSplit, Y_ROW_2 + 13);
  row(Y_EMPLOYEE, Y_BOX_6, "EMPLOYEE’S name", parties.employeeName);
  row(Y_BOX_6, Y_CITY, "Street address (including apt. no.)", parties.employeeStreet);
  row(
    Y_CITY,
    Y_ACCOUNT,
    "City or town, state or province, country, and ZIP or foreign postal code",
    parties.employeeCityStateZip,
  );
  row(Y_ACCOUNT, Y_END, "Account number (see instructions)", parties.accountNumber ?? "");
}

function drawBoxes(ctx: Ctx, espp: EsppPurchaseFactValue) {
  const box = (
    [xPos, xEnd]: readonly [number, number],
    [yPos, yEnd]: readonly [number, number],
    label: string,
    text: string,
  ) => {
    cell(ctx, xPos, yPos, xEnd, yEnd, label);
    value(ctx, text, text.startsWith("$") ? xPos - 6 : xPos, yEnd - 12);
  };
  const left = [X_BOXES, X_NAME_CELL] as const;
  const right = [X_NAME_CELL, X_GRID_END] as const;
  const both = [X_BOXES, X_GRID_END] as const;
  box(left, [Y_TOP, Y_BOX_2], "1 Date option granted", espp.box1);
  box(left, [Y_BOX_2, Y_ROW_2], "2 Date option exercised", espp.box2);
  const values = [Y_ROW_2, Y_BOX_5] as const;
  box(left, values, "3 Fair market value per share on grant date", price(espp.box3));
  box(right, values, "4 Fair market value per share on exercise date", price(espp.box4));
  const paid = [Y_BOX_5, Y_BOX_6] as const;
  box(left, paid, "5 Exercise price paid per share", price(espp.box5));
  box(right, paid, "6 No. of shares transferred", espp.box6.toLocaleString("en-US"));
  box(both, [Y_BOX_6, Y_BOX_8], "7 Date legal title transferred", espp.box7 ?? "");
  box(
    both,
    [Y_BOX_8, Y_END],
    "8 Exercise price per share determined as if the option was exercised on the date shown in box 1",
    espp.box8 === undefined ? "$" : price(espp.box8),
  );
}

function drawFormName(ctx: Ctx) {
  drawBox(ctx, X_NAME_CELL, Y_TOP, X_NAME_CELL_END - X_NAME_CELL, Y_ROW_2 - Y_TOP);
  const xCenter = (X_NAME_CELL + X_NAME_CELL_END) / 2;
  drawTextCenter(ctx, "OMB No. 1545-2129", xCenter, Y_TOP + 4, { size: 6.5 });
  drawTextCenter(ctx, "Form 3922", xCenter, Y_TOP + 22, { size: 14, bold: true });
  drawTextCenter(ctx, "(Rev. April 2025)", xCenter, Y_TOP + 56, { size: 7 });
  const title = [
    "Transfer of Stock",
    "Acquired Through",
    "an Employee",
    "Stock Purchase",
    "Plan Under",
    "Section 423(c)",
  ];
  drawRightLines(ctx, title, Y_TOP + 2, { size: 9.5, bold: true });
}

function drawCopyB(ctx: Ctx) {
  drawRightLines(ctx, ["Copy B"], Y_ROW_2 + 2, { size: 10, bold: true });
  drawRightLines(ctx, ["For Employee"], Y_ROW_2 + 18, { size: 8, bold: true });
  const size = 7;
  const notice =
    "This is important tax information and is being furnished to the Internal Revenue Service.";
  const lines = wrapText(ctx.reg, notice, X_PAGE_END - X_GRID_END - 6, size);
  drawRightLines(ctx, lines, Y_ROW_2 + 38, { size });
}

function drawEdges(ctx: Ctx) {
  drawBox(ctx, 245, Y_TOP - 11, 9, 9);
  drawText(ctx, "CORRECTED", 259, Y_TOP - 10, { size: 9 });
  const yFooter = Y_END + 4;
  drawText(ctx, "Form", X_LEFT, yFooter + 2, LABEL);
  drawText(ctx, "3922", X_LEFT + 18, yFooter, { size: 9, bold: true });
  drawText(ctx, "(Rev. 4-2025)", X_LEFT + 42, yFooter + 2, LABEL);
  drawText(ctx, "(keep for your records)", 160, yFooter + 1, { size: 7.5 });
  drawText(ctx, "www.irs.gov/Form3922", X_BOXES, yFooter + 2, LABEL);
  const agency = "Department of the Treasury - Internal Revenue Service";
  drawTextRight(ctx, agency, X_PAGE_END, yFooter + 2, LABEL);
}

export async function form3922Pdf(
  espp: EsppPurchaseFactValue,
  parties: Form3922Parties,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const ctx: Ctx = {
    page: doc.addPage([PAGE_W, PAGE_H]),
    reg: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    italic: await doc.embedFont(StandardFonts.HelveticaOblique),
  };
  drawParties(ctx, espp, parties);
  drawBoxes(ctx, espp);
  drawFormName(ctx);
  drawCopyB(ctx);
  drawEdges(ctx);
  return doc.save();
}
