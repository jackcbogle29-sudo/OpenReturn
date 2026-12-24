/*
 * Form 1099-OID, Original Issue Discount, Copy B for Recipient. The box
 * numbers, the labels and the footnote follow the official form (Rev. January
 * 2024, for 2025): https://www.irs.gov/pub/irs-pdf/f1099oid.pdf
 * Each bond has its own form, so a broker's bonds are one PDF with one page for
 * each. It prints only the values the facts hold. The layout follows
 * form1099Int.ts.
 */

import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import type { OidFactValue } from "../../../src/facts/index.js";
import { PAGE_H, PAGE_W, drawBox, drawText, drawTextRight, drawWrapped, type Ctx } from "./draw.js";
import { cell, drawParties, money, type Form1099IntParties } from "./form1099Int.js";

const X_LEFT = 36;
const X_MID = 300;
const X_SPLIT = 438;
const X_END = 576;
const Y_TOP = 40;
const ROW = 30;

/* The boxes, two to a row, in the official order; boxes 7 and 14 take a full row. */
function boxRows(form: OidFactValue): Array<Array<[string, string]>> {
  return [
    [
      ["1 Original issue discount for the year*", money(form.box1)],
      ["2 Other periodic interest", money(form.box2)],
    ],
    [
      ["3 Early withdrawal penalty", money(form.box3)],
      ["4 Federal income tax withheld", money(form.box4)],
    ],
    [
      ["5 Market discount", money(form.box5)],
      ["6 Acquisition premium", money(form.box6)],
    ],
    [["7 Description", [form.description, form.cusip].filter(Boolean).join("   CUSIP ")]],
    [
      ["8 Original issue discount on U.S. Treasury obligations*", money(form.box8)],
      ["9 Investment expenses", money(form.box9)],
    ],
    [
      ["10 Bond premium", money(form.box10)],
      ["11 Tax-exempt OID", money(form.box11)],
    ],
    [
      ["12 State", form.box12 ?? ""],
      ["13 State identification no.", form.box13 ?? ""],
    ],
    [["14 State tax withheld", money(form.box14)]],
  ];
}

function drawBoxes(ctx: Ctx, form: OidFactValue) {
  boxRows(form).forEach((row, index) => {
    const yPos = Y_TOP + index * ROW;
    row.forEach(([label, text], column) => {
      const xPos = column === 0 ? X_MID : X_SPLIT;
      const xEnd = column === 0 && row.length > 1 ? X_SPLIT : X_END;
      cell(ctx, xPos, yPos, xEnd, ROW, label);
      drawTextRight(ctx, text, xEnd - 6, yPos + 17, { size: label.startsWith("7") ? 7 : 9 });
    });
  });
}

/* The left column under the account number: an unchecked box. */
function drawFatca(ctx: Ctx) {
  const yPos = Y_TOP + 7 * ROW;
  cell(ctx, X_LEFT, yPos, X_MID, ROW, "FATCA filing requirement");
  drawBox(ctx, X_MID - 20, yPos + 10, 10, 10);
}

const NOTICE =
  "This is important tax information and is being furnished to the IRS. If you are required to file a return, a negligence penalty or other sanction may be imposed on you if this income is taxable and the IRS determines that it has not been reported. Department of the Treasury - Internal Revenue Service. www.irs.gov/Form1099OID";

function drawTitle(ctx: Ctx, taxYear: number) {
  const yBottom = Y_TOP + 8 * ROW + 8;
  const line = (text: string, yOffset: number, size: number) =>
    drawText(ctx, text, X_LEFT, yBottom + yOffset, { size, bold: true });
  line(`Form 1099-OID (Rev. January 2024)   For calendar year ${taxYear}`, 0, 8);
  line("Original Issue Discount — Copy B For Recipient", 12, 10);
  const footnote =
    "* This may not be the correct figure to report on your income tax return. See instructions on the back.";
  drawWrapped(ctx, footnote, X_LEFT, yBottom + 28, X_END - X_LEFT, { size: 7, italic: true });
  drawWrapped(ctx, NOTICE, X_LEFT, yBottom + 40, X_END - X_LEFT, { size: 7 });
}

export async function form1099OidPdf(
  bonds: OidFactValue[],
  parties: Form1099IntParties,
  taxYear: number,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const fonts = {
    reg: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    italic: await doc.embedFont(StandardFonts.HelveticaOblique),
  };
  for (const bond of bonds) {
    const ctx: Ctx = { page: doc.addPage([PAGE_W, PAGE_H]), ...fonts };
    drawParties(ctx, bond, parties);
    drawBoxes(ctx, bond);
    drawFatca(ctx);
    drawTitle(ctx, taxYear);
  }
  return doc.save();
}
