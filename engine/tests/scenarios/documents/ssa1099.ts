/*
 * Form SSA-1099, Social Security Benefit Statement. Box numbers and labels follow the
 * sample in Publication 915 (2025), page 20 (Form SSA-1099-SM (1-2026)).
 */

import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import type { SocialSecurityFactValue } from "../../../src/facts/index.js";
import {
  PAGE_H,
  PAGE_W,
  drawBox,
  drawText,
  drawTextCenter,
  drawTextRight,
  drawWrapped,
  fmtMoney,
  type Ctx,
} from "./draw.js";

import { fitSize } from "./irsGrid.js";
import type { DrawLayout } from "./layout.js";

/* What the statement shows and the fact does not hold. */
export type PrintedBenefits = SocialSecurityFactValue & {
  /* The part of box 3 that was due for the year before. */
  paidForLastYear?: number;
  /* The part of box 3 that went to Medicare Part B. */
  medicarePremiums?: number;
  /* On another person's record: a child's is the parent's number and C1. */
  claimNumber?: string;
};

export interface Ssa1099Beneficiary {
  name: string;
  ssn: string;
  street: string;
  cityStateZip: string;
}

const X0 = 36;
const X_END = 576;
const COL3 = (X_END - X0) / 3;
const HALF = (X_END - X0) / 2;

const money = (amount: number): string => `$${fmtMoney(amount)}`;
/* SSA prints NONE in an optional box with no amount (boxes 4 and 6). */
const moneyOrNone = (amount: number | undefined): string =>
  amount === undefined || amount === 0 ? "NONE" : money(amount);

/* A labeled cell: the label wraps at the top, the value sits at the bottom. */
function cell(
  ctx: Ctx,
  xPos: number,
  yPos: number,
  width: number,
  height: number,
  label: string,
  value = "",
  field?: string,
) {
  drawBox(ctx, xPos, yPos, width, height);
  drawWrapped(ctx, label, xPos + 4, yPos + 4, width - 8, { size: 7, bold: true, lineGap: 1 });
  if (value) drawText(ctx, value, xPos + 8, yPos + height - 16, { size: 10, field });
}

function drawHeader(ctx: Ctx, year: number) {
  drawText(ctx, "FORM SSA-1099 – SOCIAL SECURITY BENEFIT STATEMENT", X0, 44, {
    size: 11,
    bold: true,
  });
  drawText(
    ctx,
    "•  PART OF YOUR SOCIAL SECURITY BENEFITS SHOWN IN BOX 5 MAY BE TAXABLE INCOME.",
    X0,
    62,
    { size: 7 },
  );
  drawText(ctx, "•  SEE THE REVERSE FOR MORE INFORMATION.", X0, 72, { size: 7 });
  drawTextRight(ctx, String(year), X_END, 40, { size: 22, bold: true });
}

type Row = [label: string, value: string, field?: string];

function drawDescription(ctx: Ctx, xPos: number, yPos: number, rows: Row[]) {
  const pitch = rows.length > 5 ? 11 : 13;
  rows.forEach(([label, value, field], i) => {
    drawText(ctx, label, xPos + 8, yPos + 20 + i * pitch, { size: 8 });
    drawTextRight(ctx, value, xPos + HALF - 10, yPos + 20 + i * pitch, { size: 8, field });
  });
}

/* Box 3 is printed even when the fact gives only box 5: box 5 = box 3 − box 4. */
function drawForm(ctx: Ctx, value: PrintedBenefits, beneficiary: Ssa1099Beneficiary, year: number) {
  /* A box the fact leaves out prints NONE, which is no value of the fact. */
  const field = (box: "box3" | "box4" | "box6") => (value[box] === undefined ? undefined : box);
  drawHeader(ctx, year);

  const name = beneficiary.name.toUpperCase();
  cell(ctx, X0, 90, COL3 * 2, 40, "Box 1. Name", name, "recipient.name");
  cell(
    ctx,
    X0 + COL3 * 2,
    90,
    COL3,
    40,
    "Box 2. Beneficiary’s Social Security Number",
    beneficiary.ssn,
    "recipient.tin",
  );

  const paid = moneyOrNone(value.box3);
  cell(ctx, X0, 130, COL3, 40, `Box 3. Benefits Paid in ${year}`, paid, field("box3"));
  cell(
    ctx,
    X0 + COL3,
    130,
    COL3,
    40,
    `Box 4. Benefits Repaid to SSA in ${year}`,
    moneyOrNone(value.box4),
    field("box4"),
  );
  cell(
    ctx,
    X0 + COL3 * 2,
    130,
    COL3,
    40,
    `Box 5. Net Benefits for ${year} (Box 3 minus Box 4)`,
    money(value.box5),
    "box5",
  );

  /*
   * "Paid by check or direct deposit" is what the person received: Publication 915 adds the premiums
   * and the tax withheld to it.
   */
  const { box3 = 0, box6: tax = 0, medicarePremiums: premiums = 0, paidForLastYear } = value;
  const taken: Row[] = [
    ...(premiums
      ? [["Medicare Part B premiums deducted", money(premiums), "medicarePremiums"] as Row]
      : []),
    ...(tax ? [["Voluntary federal income tax withheld", money(tax), "box6"] as Row] : []),
  ];
  const received: Row[] =
    box3 && taken.length > 0
      ? [
          ["Paid by check or direct deposit", money(box3 - premiums - tax), "printed.received"],
          ...taken,
          ["Total additions", paid, "box3"],
        ]
      : [["Paid by check or direct deposit", paid, field("box3")]];
  cell(ctx, X0, 170, HALF, 90, "DESCRIPTION OF AMOUNT IN BOX 3");
  const due: Row[] = paidForLastYear
    ? [
        [`Benefits for ${year}`, money(box3 - paidForLastYear), "printed.thisYear"],
        [`Paid in ${year} for ${year - 1}`, money(paidForLastYear), "paidForLastYear"],
      ]
    : [[`Benefits for ${year}`, paid, field("box3")]];
  drawDescription(ctx, X0, 170, [...received, ...due]);
  cell(ctx, X0 + HALF, 170, HALF, 90, "DESCRIPTION OF AMOUNT IN BOX 4");
  drawDescription(ctx, X0 + HALF, 170, [
    ["Benefits repaid to SSA", moneyOrNone(value.box4), field("box4")],
  ]);

  cell(
    ctx,
    X0,
    260,
    COL3,
    60,
    "Box 6. Voluntary Federal Income Tax Withheld",
    moneyOrNone(value.box6),
    field("box6"),
  );
  cell(ctx, X0 + COL3, 260, COL3, 60, "Box 7. Address");
  const address: Array<[line: string, field: string]> = [
    [name, "recipient.name"],
    [beneficiary.street.toUpperCase(), "recipient.street"],
    [beneficiary.cityStateZip.toUpperCase(), "recipient.cityStateZip"],
  ];
  address.forEach(([line, lineField], index) => {
    const size = fitSize(ctx.reg, line, COL3 - 12, 8);
    drawText(ctx, line, X0 + COL3 + 8, 280 + index * 11, { size, field: lineField });
  });
  /* The claim number for benefits on your own record is your SSN with the letter A. */
  cell(
    ctx,
    X0 + COL3 * 2,
    260,
    COL3,
    60,
    "Box 8. Claim Number (Use this number if you need to contact SSA.)",
    value.claimNumber ?? `${beneficiary.ssn}A`,
    value.claimNumber ? "claimNumber" : "recipient.tin",
  );

  drawText(ctx, `Form SSA-1099-SM (1-${year + 1})`, X0, 328, { size: 7 });
  drawTextCenter(ctx, "DO NOT RETURN THIS FORM TO SSA OR IRS", (X0 + X_END) / 2, 328, {
    size: 8,
    bold: true,
  });
}

export const ssa1099Layout: DrawLayout<PrintedBenefits> = (ctx, value, parties, year) =>
  drawForm(ctx, value, { ...parties.recipient, ssn: parties.recipient.tin }, year);

export async function ssa1099Pdf(
  value: PrintedBenefits,
  beneficiary: Ssa1099Beneficiary,
  year: number,
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([PAGE_W, PAGE_H]);
  const ctx: Ctx = {
    page,
    reg: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    italic: await doc.embedFont(StandardFonts.HelveticaOblique),
  };
  drawForm(ctx, value, beneficiary, year);
  return await doc.save();
}
