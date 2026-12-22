/*
 * Form 1099-DIV, Dividends and Distributions, Copy B for Recipient. The box
 * numbers and labels follow the official form (Rev. January 2024, for 2025):
 * https://www.irs.gov/pub/irs-pdf/f1099div.pdf
 * It prints only the values the fact holds.
 */

import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import type { DividendFactValue } from "../../../src/facts/index.js";
import {
  PAGE_H,
  PAGE_W,
  drawBox,
  drawText,
  drawTextRight,
  drawWrapped,
  fmtMoney,
  type Ctx,
} from "./draw.js";
import { drawParty, type DrawLayout } from "./layout.js";

export interface Form1099DivParties {
  /* Box 8: the 1099-DIV fact does not hold it; the foreign income statement fact does. */
  box8?: string;
  payerStreet: string;
  payerCityStateZip: string;
  recipientName: string;
  recipientTin: string;
  recipientStreet: string;
  recipientCityStateZip: string;
  accountNumber?: string;
}

const X_LEFT = 36;
const X_MID = 300;
const X_SPLIT = 438;
const X_END = 576;
const Y_TOP = 40;
const ROW = 30;
const LABEL = { size: 6.5, lineGap: 1 };

function cell(ctx: Ctx, xPos: number, yPos: number, xEnd: number, height: number, label: string) {
  drawBox(ctx, xPos, yPos, xEnd - xPos, height);
  drawWrapped(ctx, label, xPos + 3, yPos + 3, xEnd - xPos - 6, LABEL);
}

const money = (amount: number | undefined) => (amount === undefined ? "" : `$ ${fmtMoney(amount)}`);

type Box = [label: string, field?: keyof DividendFactValue];

/* The amount boxes, two to a row, in the official order. A box with no field prints blank. */
const AMOUNT_ROWS: Box[][] = [
  [
    ["1a Total ordinary dividends", "box1a"],
    ["1b Qualified dividends", "box1b"],
  ],
  [
    ["2a Total capital gain distr.", "box2a"],
    ["2b Unrecap. Sec. 1250 gain", "box2b"],
  ],
  [["2c Section 1202 gain"], ["2d Collectibles (28%) gain", "box2d"]],
  [["2e Section 897 ordinary dividends"], ["2f Section 897 capital gain"]],
  [
    ["3 Nondividend distributions", "box3"],
    ["4 Federal income tax withheld", "box4"],
  ],
  [
    ["5 Section 199A dividends", "box5"],
    ["6 Investment expenses", "box6"],
  ],
  [["7 Foreign tax paid", "box7"], ["8 Foreign country or U.S. territory"]],
  [
    ["9 Cash liquidation distributions", "box9"],
    ["10 Noncash liquidation distributions", "box10"],
  ],
  [
    ["12 Exempt-interest dividends", "box12"],
    ["13 Specified private activity bond interest dividends", "box13"],
  ],
];

function drawAmounts(ctx: Ctx, form: DividendFactValue, parties: Form1099DivParties) {
  AMOUNT_ROWS.forEach((row, index) => {
    const yPos = Y_TOP + index * ROW;
    row.forEach(([label, field], column) => {
      const xPos = column === 0 ? X_MID : X_SPLIT;
      const xEnd = column === 0 ? X_SPLIT : X_END;
      cell(ctx, xPos, yPos, xEnd, ROW, label);
      const text = field
        ? money(form[field] as number | undefined)
        : label.startsWith("8 ")
          ? (parties.box8 ?? "")
          : "";
      drawTextRight(ctx, text, xEnd - 6, yPos + 17, { size: 9, field });
    });
  });
}

function drawParties(ctx: Ctx, form: DividendFactValue, parties: Form1099DivParties) {
  cell(
    ctx,
    X_LEFT,
    Y_TOP,
    X_MID,
    90,
    "PAYER’S name, street address, city or town, state or province, country, ZIP or foreign postal code, and telephone no.",
  );
  drawParty(ctx, "issuer", X_LEFT + 6, Y_TOP + 28, [
    form.payerName,
    parties.payerStreet,
    parties.payerCityStateZip,
  ]);
  const yTin = Y_TOP + 90;
  cell(ctx, X_LEFT, yTin, 168, ROW, "PAYER’S TIN");
  drawText(ctx, form.payerTin ?? "", X_LEFT + 6, yTin + 15, { size: 9, field: "issuer.tin" });
  cell(ctx, 168, yTin, X_MID, ROW, "RECIPIENT’S TIN");
  drawText(ctx, parties.recipientTin, 174, yTin + 15, { size: 9, field: "recipient.tin" });
  const yName = yTin + ROW;
  cell(
    ctx,
    X_LEFT,
    yName,
    X_MID,
    60,
    "RECIPIENT’S name, street address (including apt. no.), city or town, state, and ZIP",
  );
  drawParty(ctx, "recipient", X_LEFT + 6, yName + 20, [
    parties.recipientName,
    parties.recipientStreet,
    parties.recipientCityStateZip,
  ]);
  const yAccount = yName + 60;
  cell(ctx, X_LEFT, yAccount, X_MID, ROW, "Account number (see instructions)");
  drawText(ctx, parties.accountNumber ?? "", X_LEFT + 6, yAccount + 15, {
    size: 9,
    field: "accountNumber",
  });
}

function drawTitle(ctx: Ctx, taxYear: number) {
  const yBottom = Y_TOP + 9 * ROW + 8;
  drawText(
    ctx,
    `Form 1099-DIV (Rev. January 2024)   For calendar year ${taxYear}`,
    X_LEFT,
    yBottom,
    { size: 8, bold: true },
  );
  drawText(ctx, "Dividends and Distributions — Copy B For Recipient", X_LEFT, yBottom + 12, {
    size: 10,
    bold: true,
  });
  drawWrapped(
    ctx,
    "This is important tax information and is being furnished to the IRS. Department of the Treasury - Internal Revenue Service. www.irs.gov/Form1099DIV",
    X_LEFT,
    yBottom + 28,
    X_END - X_LEFT,
    { size: 7 },
  );
}

function drawForm(ctx: Ctx, form: DividendFactValue, parties: Form1099DivParties, taxYear: number) {
  drawParties(ctx, form, parties);
  drawAmounts(ctx, form, parties);
  drawTitle(ctx, taxYear);
}

export const form1099DivLayout: DrawLayout<DividendFactValue> = (
  ctx,
  form,
  { issuer, recipient, accountNumber },
  taxYear,
) =>
  drawForm(
    ctx,
    form,
    {
      payerStreet: issuer.street,
      payerCityStateZip: issuer.cityStateZip,
      recipientName: recipient.name,
      recipientTin: recipient.tin,
      recipientStreet: recipient.street,
      recipientCityStateZip: recipient.cityStateZip,
      accountNumber,
    },
    taxYear,
  );

export async function form1099DivPdf(
  form: DividendFactValue,
  parties: Form1099DivParties,
  taxYear: number,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([PAGE_W, PAGE_H]);
  const ctx: Ctx = {
    page,
    reg: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    italic: await doc.embedFont(StandardFonts.HelveticaOblique),
  };
  drawForm(ctx, form, parties, taxYear);
  return doc.save();
}
