/*
 * Form 1099-G, Certain Government Payments, Copy B. The boxes, labels and
 * places follow the official form for 2025 (Rev. March 2024):
 * https://www.irs.gov/pub/irs-prior/f1099g--2024.pdf
 * It prints only the values the fact holds.
 *
 * A state labor agency sends the form as a mailer of its own: a letter page
 * with the form at the bottom and the boxes in another order. That is the
 * second layout.
 */

import type { GovernmentPaymentsFactValue } from "../../../src/facts/index.js";
import { drawLine, drawText, drawTextCenter, drawWrapped } from "./draw.js";
import {
  COL,
  NOTICE,
  accountBox,
  check,
  drawBoxes,
  gridLayout,
  money,
  numbered,
  partyBoxes,
  rowY,
  type GridBox,
} from "./irsGrid.js";
import type { DrawLayout } from "./layout.js";

export const form1099GLayout = gridLayout<GovernmentPaymentsFactValue>({
  form: "1099-G",
  revision: ["Rev. March 2024", "Rev. 3-2024"],
  omb: "1545-0120",
  title: ["Certain", "Government", "Payments"],
  reader: "Recipient",
  instructions:
    "Box 1 shows the total unemployment compensation paid to you this year: report it on the unemployment compensation line of your tax return. Box 2 shows refunds, credits, or offsets of state or local income tax you received. It may be taxable to you if you deducted the tax on your federal return. Box 3 identifies the tax year of box 2. Box 4 shows backup withholding or withholding you requested: include it on your return as tax withheld. Box 6 shows taxable grants. Boxes 10a to 11 show state information.",
  boxes: [
    ...partyBoxes({ payer: "PAYER’S", recipient: "RECIPIENT’S" }, [6, 8, 11, 13, 15], false),
    accountBox(15, 17),
    money([COL.boxes, COL.name, 0, 3], "1 Unemployment compensation"),
    money([COL.boxes, COL.name, 3, 6], "2 State or local income tax refunds, credits, or offsets"),
    numbered([COL.boxes, COL.name, 6, 8], "3 Box 2 amount is for tax year"),
    money([COL.name, COL.right, 6, 8], "4 Federal income tax withheld", { heavy: true }),
    money([COL.boxes, COL.name, 8, 10], "5 RTAA payments"),
    money([COL.name, COL.right, 8, 10], "6 Taxable grants"),
    money([COL.boxes, COL.name, 10, 12], "7 Agriculture payments"),
    check([COL.name, COL.right, 10, 12], "8 If checked, box 2 is trade or business income"),
    money([COL.boxes, COL.name, 12, 14], "9 Market gain"),
    { at: [COL.name, COL.right, 12, 14] },
    numbered([COL.boxes, 337, 14, 17], "10a State", { states: true }),
    numbered([337, 417, 14, 17], "10b State identification no.", { states: true }),
    money([417, COL.right, 14, 17], "11 State income tax withheld", { states: true }),
  ],
});

const AGENCY = ["issuer.name", "issuer.street", "issuer.cityStateZip"];
const RECIPIENT = ["recipient.name", "recipient.street", "recipient.cityStateZip"];

/* The envelope's two addresses, then the form in the lower part of the page. */
const MAILER_BOXES: GridBox[] = [
  { at: [110, 330, 1, 5], block: AGENCY, open: true },
  { at: [80, 330, 8, 13], block: RECIPIENT, open: true },
  {
    at: [COL.left, 420, 40, 47],
    label: "PAYER’S name, address, Federal identification number, and telephone number",
    block: [...AGENCY, "issuer.tin", "issuer.phone"],
  },
  { at: [420, COL.end, 40, 47] },
  {
    at: [COL.left, 160, 47, 50],
    label: "RECIPIENT’S identification number",
    field: "recipient.tin",
  },
  money([160, 272, 47, 50], "1 Unemployment compensation"),
  money([272, 372, 47, 50], "2 Adjustments, or state income tax refunds"),
  numbered([372, 460, 47, 50], "3 Box 2 amount is for tax year"),
  money([460, COL.end, 47, 50], "4 Federal income tax withheld", { heavy: true }),
  {
    at: [COL.left, 372, 50, 57],
    label: "RECIPIENT’S name, street address, city, state and ZIP code",
    block: [...RECIPIENT, "accountNumber"],
  },
  money([372, 470, 50, 53], "5 RTAA payments"),
  money([470, COL.end, 50, 53], "6 Taxable grants"),
  money([372, 442, 53, 55], "7 Agriculture"),
  check([442, 500, 53, 55], "8 Trade or business"),
  money([500, COL.end, 53, 55], "9 Market gain"),
  numbered([372, 405, 55, 57], "10a State"),
  numbered([405, 485, 55, 57], "10b State identification no."),
  money([485, COL.end, 55, 57], "11 State income tax withheld"),
];

/* The letter speaks of what the form reports: unemployment compensation, or a tax refund alone. */
const ABOUT_BENEFITS = [
  "Because you received unemployment compensation this year, we must report it to the Internal Revenue Service and give you Form 1099-G. Please keep it for your records: you will need it to complete your federal, state and local income tax returns. Unless you asked us to withhold, no income tax was withheld from your payments. If you expect benefits in the future, you can ask us to withhold tax from each payment. If you repaid an overpayment and received no compensation this year, this form is sent in case it is of help to you.",
  "BOX 1 shows the total unemployment compensation paid to you this year. Combine the box 1 amounts of all your Forms 1099-G and report the total on the unemployment compensation line of your return. BOX 2 shows adjustments credited to you this year. BOX 4 shows federal income tax withheld: if you asked for it, tax was withheld at a 10% rate. BOX 5 shows trade readjustment payments you received. BOX 11 shows state income tax withheld. Include tax withheld, if any, on your income tax return.",
];
const ABOUT_REFUND = [
  "Because you received a refund, a credit or an offset of state or local income tax this year, we must report it to the Internal Revenue Service and give you Form 1099-G. This is not a bill, and no other refund is on its way. Please keep the form for your records. If you did not itemize deductions on your federal return for the tax year in box 3, the refund is not income. If you did, part or all of it may be: see the instructions for your federal return.",
  "BOX 2 shows the state or local income tax refunds, credits or offsets of this year: what we paid to you, applied to your next return or used for another debt of yours. BOX 3 shows the tax year of the return that the amount in box 2 came from. We report interest on a refund on Form 1099-INT, and only if it is $600 or more.",
];

export const form1099GMailerLayout: DrawLayout<GovernmentPaymentsFactValue> = (
  ctx,
  value,
  parties,
  taxYear,
) => {
  drawBoxes(ctx, MAILER_BOXES, value, parties);
  drawLine(ctx, COL.left, rowY(15), COL.end, rowY(15));
  const title = { size: 9.5, bold: true };
  drawTextCenter(ctx, "Important Information About Form 1099-G", 312, rowY(15) + 5, title);
  const about = "box1" in value ? ABOUT_BENEFITS : ABOUT_REFUND;
  about.forEach((text, i) =>
    drawWrapped(ctx, text, COL.left + i * 272, rowY(17), 252, { size: 8 }),
  );
  drawText(ctx, "OMB No. 1545-0120", 426, rowY(40) + 5, { size: 6.5 });
  drawText(ctx, "Statement for Recipients of", 426, rowY(41) + 4, { size: 8 });
  drawText(ctx, "Certain Government Payments", 426, rowY(42) + 4, { size: 8.5, bold: true });
  drawText(ctx, String(taxYear), 426, rowY(43) + 6, { size: 17, bold: true });
  drawText(ctx, "Form 1099-G (Rev. 3-2024)", 426, rowY(46), { size: 8, bold: true });
  drawWrapped(ctx, NOTICE, COL.left, rowY(57) + 4, COL.end - COL.left, { size: 6.5, lineGap: 1 });
};
