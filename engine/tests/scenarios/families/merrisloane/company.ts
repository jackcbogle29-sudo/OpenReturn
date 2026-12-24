/*
 * The stage-rigging firm: an S corporation in Oxnard, 600 of its 1,000 shares held by Lucan
 * Merrisloane and the rest by his partner. It elects to pay California's pass-through entity tax.
 *
 * Lucan's 60% of each year, in dollars:
 *                                               2024      2025
 *   Income as California counts it           468,440   503,906
 *   less the pass-through entity tax          43,705    46,988   9.3% of that income and the interest
 *   less the 1.5% tax on S corporations        7,049     7,579
 *   less depreciation California spreads       3,877     8,214
 *   Box 1, as the IRS counts it              413,809   441,125
 *
 * California takes none of the three deductions, so its income is 54,631 and 62,781 higher.
 *
 * Stock basis (Form 7203): 255,301 on January 1, 2024. Box 1 and the interest go up; distributions,
 * the meals that nobody deducts and the gifts come off: 320,406 a year later.
 */

import {
  CA_PTE_CREDIT_CARRYOVER_KEY,
  makeCaPteElectiveCreditFactKey,
  makeK1HoldingFactKey,
  type K1HoldingFactValue,
} from "../../../../src/facts/index.js";
import type { W2Earnings } from "../../documents/printedW2.js";
import { source } from "../family.js";
import type { FactDraft } from "../formTypeSpec.js";
import { ownIssuer } from "../issuers.js";
import { pay } from "../pay.js";

const orielthorpe = ownIssuer(19, 1, {
  id: "orielthorpe",
  name: "Orielthorpe Stage Rigging Inc.",
  spellings: ["ORIELTHORPE STAGE RIGGING, INC."],
  street: "2140 Batten Loft Road",
  city: "Oxnard",
  state: "CA",
  zip: "93030",
  phone: "805-555-0187",
});
const SLUG = "orielthorpe-stage-rigging-inc";

/*
 * He owns more than 2%, so the family's health premiums that the firm pays are wages: in boxes 1
 * and 16, and in no Social Security, Medicare or SDI wages. He cannot take them off on Schedule 1:
 * his wife's college offers her a plan that it pays for in part, and she turned it down.
 */
const PREMIUMS = { lastYear: 21_468, thisYear: 23_214.36 };
const ownersW2 = (
  year: "lastYear" | "thisYear",
  { gross, deferred }: { gross: number; deferred: number },
) => {
  const { box1, box14, ...rest } = pay(year, { gross, deferred, state: "CA" });
  const premiums = { label: "Owner's medical premiums", amount: PREMIUMS[year] };
  const earnings: W2Earnings = {
    grossPay: gross,
    plus: [{ ...premiums, boxes: ["box1", "box16"] }],
  };
  return {
    ...rest,
    box1: box1 + PREMIUMS[year],
    box14: [...(box14 ?? []), { label: "S CORP MED", amount: PREMIUMS[year] }],
    box16: box1 + PREMIUMS[year],
    earnings,
  };
};

/* 24 paydays: $7,800.00, then $8,100.00. He is over 50, so his 401(k) takes $7,500 more. */
export const ownersPay = source(
  "w-2",
  orielthorpe,
  {
    lastYear: {
      ...ownersW2("lastYear", { gross: 187_200, deferred: 30_500 }),
      box2: 18_156,
      box17: 7252.56,
    },
    thisYear: {
      ...ownersW2("thisYear", { gross: 194_400, deferred: 31_000 }),
      box2: 19_176,
      box17: 7647.84,
    },
  },
  { layout: "stacked" },
);

const california = (amounts: { income: number; interest: number; credit: number }) => [
  {
    heading: "California Schedule K-1 (100S) equivalent",
    lines: [
      { text: "Line 1, column (d): ordinary business income", amount: amounts.income },
      { text: "Line 4, column (d): interest income", amount: amounts.interest },
      { text: "Line 13d: pass-through entity elective tax credit", amount: amounts.credit },
      { text: "Report the credit on form FTB 3804-CR. California corporation number 9900019." },
    ],
  },
];

export const share = source(
  "k-1-1120-s",
  orielthorpe,
  {
    both: {
      allocationPercent: 60,
      sharesAtStart: 600,
      sharesAtEnd: 600,
      totalShares: { atStart: 1000, atEnd: 1000 },
    },
    lastYear: {
      boxes: [
        { box: "1", amount: 413_809 },
        { box: "4", amount: 1502 },
        { box: "12", code: "A", amount: 2100 },
        { box: "16", code: "C", amount: 2106 },
        { box: "16", code: "D", amount: 346_000 },
        { box: "17", code: "V" },
      ],
      section199A: {
        businessName: "Stage rigging",
        qualifiedBusinessIncome: 413_809,
        w2Wages: 688_215,
        qualifiedPropertyUbia: 451_902,
        specifiedService: false,
      },
      supplement: california({ income: 468_440, interest: 1502, credit: 43_705 }),
    },
    thisYear: {
      boxes: [
        { box: "1", amount: 441_125 },
        { box: "4", amount: 1344 },
        { box: "12", code: "A", amount: 2400 },
        { box: "16", code: "C", amount: 1918 },
        { box: "16", code: "D", amount: 372_000 },
        { box: "17", code: "V" },
      ],
      section199A: {
        businessName: "Stage rigging",
        qualifiedBusinessIncome: 441_125,
        w2Wages: 710_041,
        qualifiedPropertyUbia: 507_690,
        specifiedService: false,
      },
      supplement: california({ income: 503_906, interest: 1344, credit: 46_988 }),
    },
  },
  {
    late: true,
    quality: "scan",
    printedAs: { lastYear: "ORIELTHORPE STAGE RIGGING, INC." },
  },
);

const holding: K1HoldingFactValue = {
  owner: "taxpayer",
  materiallyParticipated: true,
  allInvestmentAtRisk: true,
  stockAcquiredAs: "original_shareholder",
  stockBasisAtStart: 320_406,
  californiaScheduleEAdjustment: 62_781,
};

/* What he knows as the firm's president, before its K-1 is ready. */
export const ownersAnswers: FactDraft[] = [
  ["k1", makeK1HoldingFactKey(SLUG), holding],
  [
    "state_local_tax",
    makeCaPteElectiveCreditFactKey("orielthorpe"),
    /* The California K-1 prints the name in capitals. */
    { entityName: "ORIELTHORPE STAGE RIGGING, INC.", entityId: "9900019", credit: 46_988 },
  ],
  ["state_local_tax", CA_PTE_CREDIT_CARRYOVER_KEY, 0],
];

/* What the 2024 K-1 carries to 2025. */
export const carriedFrom2024 = {
  orielthorpe: { owner: "taxpayer", endingBasis: 320_406 },
} as const;
