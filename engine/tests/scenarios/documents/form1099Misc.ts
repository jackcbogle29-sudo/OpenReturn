/*
 * Form 1099-MISC, Miscellaneous Information, Copy B. The boxes, labels and
 * places follow the official form for 2025 (Rev. April 2025):
 * https://www.irs.gov/pub/irs-prior/f1099msc--2025.pdf
 * Box 14 is not in use on this revision: excess golden parachute payments moved
 * to Form 1099-NEC box 3, so a value with a box 14 throws.
 */

import type { MiscIncomeFactValue } from "../../../src/facts/index.js";
import { COL, accountBox, check, gridLayout, money, numbered, partyBoxes } from "./irsGrid.js";
import { revisedIn2025 } from "./layout.js";

export const form1099MiscLayout = gridLayout<MiscIncomeFactValue>((taxYear) => ({
  form: "1099-MISC",
  revision: revisedIn2025(taxYear, ["Rev. January 2024", "Rev. 1-2024"]),
  omb: "1545-0115",
  title: ["Miscellaneous", "Information"],
  reader: "Recipient",
  noticeRow: 13,
  instructions:
    "Box 1: report rents from real estate on Schedule E (Form 1040), or on Schedule C if you provided significant services. Box 2: report royalties from oil, gas or other mineral properties, copyrights and patents on Schedule E. Box 3: generally, report this amount on the “Other income” line of Schedule 1 (Form 1040). Box 4 shows backup withholding: include it on your return as tax withheld. Box 9: report crop insurance proceeds on Schedule F. Boxes 16 to 18 show state information.",
  boxes: [
    ...partyBoxes({ payer: "PAYER’S", recipient: "RECIPIENT’S" }, [8, 12, 15, 18, 21]),
    { at: [COL.left, 243, 21, 24], kind: "grey" },
    check([243, COL.boxes, 21, 24], "13 FATCA filing requirement"),
    accountBox(24, 27),
    money([COL.boxes, COL.name, 0, 3], "1 Rents"),
    money([COL.boxes, COL.name, 3, 6], "2 Royalties"),
    money([COL.boxes, COL.name, 6, 8], "3 Other income"),
    money([COL.name, COL.right, 6, 8], "4 Federal income tax withheld", { heavy: true }),
    money([COL.boxes, COL.name, 8, 12], "5 Fishing boat proceeds"),
    money([COL.name, COL.right, 8, 12], "6 Medical and health care payments"),
    check(
      [COL.boxes, COL.name, 12, 15],
      "7 Payer made direct sales totaling $5,000 or more of consumer products to recipient for resale",
    ),
    money([COL.name, COL.right, 12, 15], "8 Substitute payments in lieu of dividends or interest"),
    money([COL.boxes, COL.name, 15, 18], "9 Crop insurance proceeds"),
    money([COL.name, COL.right, 15, 18], "10 Gross proceeds paid to an attorney"),
    money([COL.boxes, COL.name, 18, 21], "11 Fish purchased for resale"),
    money([COL.name, COL.right, 18, 21], "12 Section 409A deferrals"),
    taxYear < 2025
      ? money([COL.boxes, COL.name, 21, 24], "14 Excess golden parachute payments")
      : { at: [COL.boxes, COL.name, 21, 24], label: "14", kind: "grey" },
    money([COL.name, COL.right, 21, 24], "15 Nonqualified deferred compensation"),
    money([COL.boxes, COL.name, 24, 27], "16 State tax withheld", { states: true }),
    numbered([COL.name, COL.right, 24, 27], "17 State/Payer’s state no.", { states: true }),
    money([COL.right, COL.end, 24, 27], "18 State income", { states: true }),
  ],
}));
