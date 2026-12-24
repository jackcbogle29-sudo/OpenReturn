/*
 * Form 1099-Q, Payments From Qualified Education Programs, Copy B. The boxes,
 * labels and places follow the official form for 2025 (Rev. April 2025):
 * https://www.irs.gov/pub/irs-prior/f1099q--2025.pdf
 */

import {
  COL,
  accountBox,
  check,
  gridLayout,
  money,
  numbered,
  partyBoxes,
  type GridBox,
} from "./irsGrid.js";
import { revisedIn2025 } from "./layout.js";

/*
 * The engine has no fact for this form and Cade has no reader for it. The one
 * thing a return takes from it is a yes or no, the taxpayer's own answer: is an
 * amount from the distribution in income? It is
 * taxableEducationOrAbleDistribution (taxFavoredAccounts.ts) and, for
 * California, CA_EDUCATION_ABLE_DISTRIBUTION_KEYS. Box 2 is in income only as
 * far as box 1 is above the student's qualified expenses.
 */
export interface EducationDistributionValue {
  payerName: string;
  payerTin?: string;
  accountNumber?: string;
  box1: number; // Gross distribution
  box2?: number; // Earnings
  box3?: number; // Basis
  box4a?: boolean; // Trustee-to-trustee transfer
  box4b?: boolean; // Transfer from a QTP to a Roth IRA
  box5a?: boolean; // From a private QTP
  box5b?: boolean; // From a state QTP
  box5c?: boolean; // From a Coverdell ESA
  box6?: boolean; // The recipient is not the designated beneficiary
  box7?: string; // Fair market value, or a distribution code
}

const MARKET_VALUE =
  "If the fair market value (FMV) is shown below, see Pub. 970, Tax Benefits for Education, for how to figure earnings.";

/* The form for 2024 (Rev. November 2019) has no transfer to a Roth IRA, no letters and no number on the last box. */
const boxesFor2024: GridBox[] = [
  { ...check([COL.name, COL.right, 6, 9], "4 Trustee-to-trustee transfer"), field: "box4a" },
  {
    at: [COL.boxes, COL.name, 9, 13],
    label: "5 Distribution is from:",
    choices: [
      ["", "Private QTP", "box5a"],
      ["", "State QTP", "box5b"],
      ["", "Coverdell ESA", "box5c"],
    ],
  },
  check(
    [COL.name, COL.right, 9, 13],
    "6 If this box is checked, the recipient is not the designated beneficiary",
  ),
  { at: [COL.boxes, COL.right, 13, 17], label: MARKET_VALUE, field: "box7" },
];

const boxesFrom2025: GridBox[] = [
  {
    at: [COL.name, COL.right, 6, 9],
    label: "4 Type of transfer:",
    choices: [
      ["a", "Trustee-to-trustee", "box4a"],
      ["b", "QTP to Roth IRA", "box4b"],
    ],
  },
  {
    at: [COL.boxes, COL.name, 9, 13],
    label: "5 Distribution is from:",
    choices: [
      ["a", "Private QTP", "box5a"],
      ["b", "State QTP", "box5b"],
      ["c", "Coverdell ESA", "box5c"],
    ],
  },
  check([COL.name, COL.right, 9, 13], "6 Check if the recipient is not the designated beneficiary"),
  numbered([COL.boxes, COL.right, 13, 17], `7 ${MARKET_VALUE}`),
];

export const form1099QLayout = gridLayout<EducationDistributionValue>((taxYear) => ({
  form: "1099-Q",
  revision: revisedIn2025(taxYear, ["Rev. November 2019", "Rev. 11-2019"]),
  omb: "1545-1760",
  title: ["Payments From", "Qualified", "Education", "Programs", "(Under Sections", "529 and 530)"],
  reader: "Recipient",
  instructions:
    "A distribution from a Coverdell education savings account (CESA) or a qualified tuition program (QTP) may be taxable. If it is not taxable, you do not have to report it. Box 1 shows the gross distribution paid to you or to the school: the total of boxes 2 and 3. Box 2 shows the earnings part. Generally, amounts used to pay qualified education expenses, transferred between trustees or rolled over within 60 days are not included in income. See Pub. 970 and Form 5329.",
  boxes: [
    ...partyBoxes({ payer: "PAYER’S/TRUSTEE’S", recipient: "RECIPIENT’S" }, [6, 8, 11, 13, 15]),
    accountBox(15, 17),
    money([COL.boxes, COL.name, 0, 3], "1 Gross distribution"),
    money([COL.boxes, COL.name, 3, 6], "2 Earnings"),
    money([COL.boxes, COL.name, 6, 9], "3 Basis"),
    ...(taxYear < 2025 ? boxesFor2024 : boxesFrom2025),
  ],
}));
