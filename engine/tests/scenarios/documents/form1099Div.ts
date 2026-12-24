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

import { drawFitted } from "./irsGrid.js";
import type { DrawLayout } from "./layout.js";

export interface Form1099DivParties {
  /* Box 8: the 1099-DIV fact does not hold it; the foreign income statement fact does. */
  box8?: string;
  payerStreet: string;
  payerCityStateZip: string;
  payerPhone?: string;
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

/* The amount boxes, two to a row, in the official order. */
function amountRows(
  form: DividendFactValue,
  parties: Form1099DivParties,
): Array<Array<[string, string]>> {
  /* The state boxes print only when the fact has one: most funds withhold no state tax. */
  const hasState = [form.box14, form.box15, form.box16].some((box) => box !== undefined);
  const state: Array<Array<[string, string]>> = [
    [
      ["14 State", form.box14 ?? ""],
      ["15 State identification no.", form.box15 ?? ""],
    ],
    [["16 State tax withheld", money(form.box16)]],
  ];
  return [
    [
      ["1a Total ordinary dividends", money(form.box1a)],
      ["1b Qualified dividends", money(form.box1b)],
    ],
    [
      ["2a Total capital gain distr.", money(form.box2a)],
      ["2b Unrecap. Sec. 1250 gain", money(form.box2b)],
    ],
    [
      ["2c Section 1202 gain", ""],
      ["2d Collectibles (28%) gain", money(form.box2d)],
    ],
    [
      ["2e Section 897 ordinary dividends", ""],
      ["2f Section 897 capital gain", ""],
    ],
    [
      ["3 Nondividend distributions", money(form.box3)],
      ["4 Federal income tax withheld", money(form.box4)],
    ],
    [
      ["5 Section 199A dividends", money(form.box5)],
      ["6 Investment expenses", money(form.box6)],
    ],
    [
      ["7 Foreign tax paid", money(form.box7)],
      ["8 Foreign country or U.S. possession", parties.box8 ?? ""],
    ],
    [
      ["9 Cash liquidation distributions", money(form.box9)],
      ["10 Noncash liquidation distributions", money(form.box10)],
    ],
    [
      ["12 Exempt-interest dividends", money(form.box12)],
      ["13 Specified private activity bond interest dividends", money(form.box13)],
    ],
    ...(hasState ? state : []),
  ];
}

/* Returns where the last row ends. */
function drawAmounts(ctx: Ctx, form: DividendFactValue, parties: Form1099DivParties): number {
  const rows = amountRows(form, parties);
  rows.forEach((row, index) => {
    const yPos = Y_TOP + index * ROW;
    row.forEach(([label, text], column) => {
      const xPos = column === 0 ? X_MID : X_SPLIT;
      const xEnd = column === 0 ? X_SPLIT : X_END;
      cell(ctx, xPos, yPos, xEnd, ROW, label);
      const field = `box${label.split(" ")[0]}`;
      drawTextRight(ctx, text, xEnd - 6, yPos + 17, { size: 9, field });
    });
  });
  return Y_TOP + rows.length * ROW;
}

const LINES = ["name", "street", "cityStateZip", "phone"];
const PARTY_X: [number, number] = [X_LEFT + 6, X_MID - 6];

function drawParties(ctx: Ctx, form: DividendFactValue, parties: Form1099DivParties) {
  cell(
    ctx,
    X_LEFT,
    Y_TOP,
    X_MID,
    90,
    "PAYER’S name, street address, city or town, state or province, country, ZIP or foreign postal code, and telephone no.",
  );
  const { payerStreet, payerCityStateZip, payerPhone = "" } = parties;
  [form.payerName, payerStreet, payerCityStateZip, payerPhone].forEach((line, index) =>
    drawFitted(ctx, line, PARTY_X, Y_TOP + 28 + index * 12, `issuer.${LINES[index]}`),
  );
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
  [parties.recipientName, parties.recipientStreet, parties.recipientCityStateZip].forEach(
    (line, index) =>
      drawFitted(ctx, line, PARTY_X, yName + 20 + index * 12, `recipient.${LINES[index]}`),
  );
  const yAccount = yName + 60;
  cell(ctx, X_LEFT, yAccount, X_MID, ROW, "Account number (see instructions)");
  drawText(ctx, parties.accountNumber ?? "", X_LEFT + 6, yAccount + 15, {
    size: 9,
    field: "accountNumber",
  });
}

function drawTitle(ctx: Ctx, taxYear: number, yBottom: number) {
  drawText(
    ctx,
    `Form 1099-DIV (Rev. January 2024)   For calendar year ${taxYear}   OMB No. 1545-0110`,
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
  drawTitle(ctx, taxYear, drawAmounts(ctx, form, parties) + 8);
}

/* Box 8, the country, is in another fact: the foreign income statement's. */
export type PrintedDividends = DividendFactValue & { box8?: string };

export const form1099DivLayout: DrawLayout<PrintedDividends> = (ctx, form, parties, taxYear) => {
  const { issuer, recipient, accountNumber } = parties;
  const printed = {
    box8: form.box8,
    payerStreet: issuer.street,
    payerCityStateZip: issuer.cityStateZip,
    payerPhone: issuer.phone,
    recipientName: recipient.name,
    recipientTin: recipient.tin,
    recipientStreet: recipient.street,
    recipientCityStateZip: recipient.cityStateZip,
    accountNumber,
  };
  drawForm(ctx, form, printed, taxYear);
};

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
