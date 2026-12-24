/*
 * Form 1099-NEC, Nonemployee Compensation, Copy B. The boxes, labels and places
 * follow the official form for 2025 (Rev. April 2025):
 * https://www.irs.gov/pub/irs-prior/f1099nec--2025.pdf
 * The form for 2024 (f1099nec--2024.pdf) has nothing in box 3.
 * It prints only the values the fact holds.
 */

import type { NonemployeeCompensationFactValue } from "../../../src/facts/index.js";
import { COL, accountBox, check, gridLayout, money, numbered, partyBoxes } from "./irsGrid.js";
import { revisedIn2025 } from "./layout.js";

export const form1099NecLayout = gridLayout<NonemployeeCompensationFactValue>((taxYear) => ({
  form: "1099-NEC",
  revision: revisedIn2025(taxYear, ["Rev. January 2024", "Rev. 1-2024"]),
  omb: "1545-0116",
  title: ["Nonemployee", "Compensation"],
  reader: "Recipient",
  instructions:
    "You received this form instead of Form W-2 because the payer did not consider you an employee and did not withhold income tax or social security and Medicare tax. Box 1 shows nonemployee compensation. If it is self-employment income, report it on Schedule C or F (Form 1040) and see Schedule SE. Box 4 shows backup withholding: include it on your return as tax withheld. Boxes 5 to 7 show state information.",
  boxes: [
    ...partyBoxes({ payer: "PAYER’S", recipient: "RECIPIENT’S" }, [6, 8, 11, 13, 15], false),
    accountBox(15, 17),
    { at: [COL.boxes, COL.name, 0, 6], kind: "grey" },
    money([COL.boxes, COL.right, 6, 8], "1 Nonemployee compensation"),
    check(
      [COL.boxes, COL.right, 8, 10],
      "2 Payer made direct sales totaling $5,000 or more of consumer products to recipient for resale",
    ),
    taxYear < 2025
      ? { at: [COL.boxes, COL.right, 10, 12], label: "3", kind: "grey" }
      : money([COL.boxes, COL.right, 10, 12], "3 Excess golden parachute payments"),
    money([COL.boxes, COL.right, 12, 14], "4 Federal income tax withheld", { heavy: true }),
    money([COL.boxes, 374, 14, 17], "5 State tax withheld", { states: true }),
    numbered([374, COL.right, 14, 17], "6 State/Payer’s state no.", { states: true }),
    money([COL.right, COL.end, 14, 17], "7 State income", { states: true }),
  ],
}));
