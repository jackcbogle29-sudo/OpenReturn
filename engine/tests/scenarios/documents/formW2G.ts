/*
 * Form W-2G, Certain Gambling Winnings, Copy B. The boxes, labels and places
 * follow the official form for 2025 (Rev. December 2023):
 * https://www.irs.gov/pub/irs-prior/fw2g--2023.pdf
 */

import type { GamblingWinningsFactValue } from "../../../src/facts/index.js";
import { drawLine, drawText, drawWrapped, type Ctx } from "./draw.js";
import {
  COL,
  drawNotice,
  drawRightLines,
  gridLayout,
  money,
  numbered,
  partyBoxes,
  rowY,
  type GridForm,
} from "./irsGrid.js";

/*
 * The fact plus the boxes a casino fills in and Cade does not read
 * (ingestW2G.ts). The fact is the value without them.
 */
export interface FormW2GValue extends GamblingWinningsFactValue {
  box5?: string; // Transaction
  box6?: string; // Race
  box8?: string; // Cashier
  box10?: string; // Window
  box11?: string; // First identification no.
  box12?: string; // Second identification no.
  box16?: number; // Local winnings
  box17?: number; // Local income tax withheld
  box18?: string; // Name of locality
}

const DECLARATION =
  "Under penalties of perjury, I declare that, to the best of my knowledge and belief, the name, address, and taxpayer identification number that I have furnished correctly identify me as the recipient of this payment and any payments from identical wagers, and that no other person is entitled to any part of these payments.";

/* The right column holds the form's name; the winner signs under the boxes. */
function drawNameAndSignature(ctx: Ctx, form: GridForm, taxYear: number) {
  drawRightLines(ctx, [`OMB No. ${form.omb}`], rowY(0) + 1, { size: 6.5 });
  drawRightLines(ctx, [`Form ${form.form}`, ...form.title], rowY(1), { size: 11, bold: true });
  drawRightLines(ctx, [`(${form.revision?.[0]})`, `For calendar year ${taxYear}`], rowY(5.5), {
    size: 6.5,
  });
  drawLine(ctx, COL.right, rowY(8), COL.end, rowY(8));
  drawNotice(ctx, "This information is being furnished to the IRS.", rowY(11));
  drawLine(ctx, COL.right, rowY(16), COL.end, rowY(16));
  drawRightLines(ctx, ["Copy B"], rowY(16) + 3, { size: 9.5, bold: true });
  const copy = [
    "Report this income",
    "on your federal tax",
    "return. If this form",
    "shows federal",
  ];
  const attach = ["income tax", "withheld in box 4,", "attach this copy", "to your return."];
  drawRightLines(ctx, [...copy, ...attach], rowY(17) + 3, { size: 7, bold: true });
  drawWrapped(ctx, DECLARATION, COL.left + 5, rowY(24) + 3, COL.end - COL.left - 10, { size: 6.4 });
  drawText(ctx, "Signature:", COL.left + 5, rowY(27) - 10, { size: 7.5, bold: true });
  drawText(ctx, "Date:", COL.name, rowY(27) - 10, { size: 7.5, bold: true });
}

const [payer, payerTin, winnerTin, ...winner] = partyBoxes(
  { payer: "PAYER’S", recipient: "WINNER’S" },
  [8, 12, 15, 18, 21],
);

export const formW2GLayout = gridLayout<FormW2GValue>({
  form: "W-2G",
  revision: ["Rev. December 2023", "Rev. 12-2023"],
  omb: "1545-0238",
  title: ["Certain", "Gambling", "Winnings"],
  reader: "Winner",
  instructions:
    "Box 1: generally, report all gambling winnings on the “Other income” line of Schedule 1 (Form 1040). You can deduct gambling losses as an itemized deduction, but not more than your winnings: keep a record of both. Box 4: federal income tax was withheld from your winnings. Include it on your return as federal income tax withheld. Signature: sign only if you are the only person entitled to the winnings.",
  drawName: drawNameAndSignature,
  boxes: [
    {
      ...payer,
      label:
        "PAYER’S name, street address, city or town, state or province, country, and ZIP or foreign postal code",
      block: payer.block?.slice(0, 3),
    },
    payerTin,
    { ...winnerTin, label: "PAYER’S telephone no.", field: "issuer.phone" },
    ...winner,
    { at: [COL.left, COL.boxes, 21, 24], kind: "grey" },
    { at: [COL.left, COL.end, 24, 27] },
    money([COL.boxes, COL.name, 0, 3], "1 Reportable winnings"),
    numbered([COL.name, COL.right, 0, 3], "2 Date won"),
    numbered([COL.boxes, COL.name, 3, 5], "3 Type of wager"),
    money([COL.name, COL.right, 3, 5], "4 Federal income tax withheld", { heavy: true }),
    numbered([COL.boxes, COL.name, 5, 7], "5 Transaction"),
    numbered([COL.name, COL.right, 5, 7], "6 Race"),
    money([COL.boxes, COL.name, 7, 9], "7 Winnings from identical wagers"),
    numbered([COL.name, COL.right, 7, 9], "8 Cashier"),
    numbered([COL.boxes, COL.name, 9, 12], "9 WINNER’S TIN", { field: "recipient.tin" }),
    numbered([COL.name, COL.right, 9, 12], "10 Window"),
    numbered([COL.boxes, COL.name, 12, 15], "11 First identification no."),
    numbered([COL.name, COL.right, 12, 15], "12 Second identification no."),
    numbered([COL.boxes, COL.name, 15, 18], "13 State/Payer’s state identification no."),
    money([COL.name, COL.right, 15, 18], "14 State winnings"),
    money([COL.boxes, COL.name, 18, 21], "15 State income tax withheld"),
    money([COL.name, COL.right, 18, 21], "16 Local winnings"),
    money([COL.boxes, COL.name, 21, 24], "17 Local income tax withheld"),
    numbered([COL.name, COL.right, 21, 24], "18 Name of locality"),
  ],
});
