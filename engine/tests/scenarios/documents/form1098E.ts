/*
 * Form 1098-E, Student Loan Interest Statement, Copy B. The boxes, labels and
 * places follow the official 2025 form:
 * https://www.irs.gov/pub/irs-prior/f1098e--2025.pdf
 */

import type { StudentLoanInterestFactValue } from "../../../src/facts/index.js";
import { drawBox, drawText, type Ctx } from "./draw.js";
import {
  COL,
  accountBox,
  check,
  drawCopyFor,
  drawTitle,
  gridLayout,
  money,
  partyBoxes,
  rowY,
  type GridForm,
} from "./irsGrid.js";

/*
 * The fact plus the lender's TIN, which the form prints and the fact leaves
 * out. The fact is the value without lenderTin (ingest1098E.ts).
 */
export interface Form1098EValue extends StudentLoanInterestFactValue {
  lenderTin?: string;
}

/* A yearly form: the year is large and the form's name is under it. */
function drawYearAndName(ctx: Ctx, form: GridForm, taxYear: number) {
  drawBox(ctx, COL.name, rowY(0), COL.nameEnd - COL.name, 72);
  drawText(ctx, `OMB No. ${form.omb}`, COL.name + 4, rowY(0) + 4, { size: 6.5 });
  drawText(ctx, String(taxYear), COL.name + 13, rowY(0) + 23, { size: 20, bold: true });
  drawText(ctx, "Form", COL.name + 11, rowY(5) + 1, { size: 6.5 });
  drawText(ctx, form.form, COL.name + 28, rowY(5) - 1, { size: 9, bold: true });
  drawTitle(ctx, form);
  drawCopyFor(ctx, form);
}

export const form1098ELayout = gridLayout<Form1098EValue>({
  form: "1098-E",
  omb: "1545-1576",
  title: ["Student", "Loan Interest", "Statement"],
  reader: "Borrower",
  notice:
    "This is important tax information and is being furnished to the IRS. If you are required to file a return, a negligence penalty or other sanction may be imposed on you if the IRS determines that an underpayment of tax results because you overstated a deduction for student loan interest.",
  instructions:
    "A lender that receives interest of $600 or more on a qualified student loan in the year must give you this statement. You may be able to deduct the interest you paid, up to a limit: see Pub. 970 and the Student Loan Interest Deduction Worksheet in the Form 1040 instructions. Box 1 shows the interest the lender received. If box 2 is checked, box 1 does not include loan origination fees or capitalized interest for loans made before September 1, 2004.",
  drawName: drawYearAndName,
  boxes: [
    ...partyBoxes(
      { payer: "RECIPIENT’S/LENDER’S", payerTin: "RECIPIENT’S", recipient: "BORROWER’S" },
      [6, 8, 11, 13, 15],
    ),
    accountBox(15, 17),
    { at: [COL.boxes, COL.name, 0, 6], kind: "grey" },
    money([COL.boxes, COL.right, 6, 8], "1 Student loan interest received by lender"),
    { at: [COL.boxes, COL.right, 8, 15] },
    check(
      [COL.boxes, COL.right, 15, 17],
      "2 If checked, box 1 does not include loan origination fees and/or capitalized interest for loans made before September 1, 2004",
    ),
  ],
});
