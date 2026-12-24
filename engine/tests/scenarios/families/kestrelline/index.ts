import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { ownIssuer } from "../issuers.js";
import { pay } from "../pay.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const BOATYARD = ownIssuer(12, 1, {
  id: "skerrivane",
  name: "Skerrivane Boatworks LLC",
  street: "88 Caulker's Slip",
  city: "Bremerton",
  state: "WA",
  zip: "98337",
  phone: "360-555-0186",
});
const UNIVERSITY = ownIssuer(12, 2, {
  id: "larchmoor",
  name: "Larchmoor Sound University",
  street: "2300 Tidewrack Hall",
  city: "Tacoma",
  state: "WA",
  zip: "98402",
  phone: "253-555-0187",
});

const TUITION = 6940;
const GRANT = 500;

export const kestrelline = defineFamily(
  {
    name: "kestrelline",
    number: 12,
    story:
      "A boat designer in Washington who filed as single for 2024 married in September 2025, so the first joint return holds a second salary, a second student loan and a night course that last year's return knows nothing of. He put $4,000 in a health savings account for 2024. Since October her plan covers them both, an ordinary one that ends his right to pay in, so he stopped and says nothing of it. Nine months of 2025 still count.",
    taxpayer: {
      first: "Tobin",
      last: "Kestrelline",
      dob: "10/05/1992",
      occupation: "Boat designer",
    },
    /* She kept her name. */
    spouse: {
      first: "Maren",
      last: "Oddvick",
      dob: "05/23/1994",
      occupation: "Quality technician",
    },
    phone: "360-555-0148",
    address: {
      lastYear: {
        street: "411 Halyard Street",
        apt: "Apt B",
        city: "Bremerton",
        state: "WA",
        zip: "98312",
      },
      thisYear: {
        street: "2709 Saltgrass Terrace",
        apt: "Unit 6",
        city: "Tacoma",
        state: "WA",
        zip: "98407",
      },
    },
    filingStatus: { lastYear: "single", thisYear: "married_filing_jointly" },
    sources: [
      /*
       * 26 paydays of $3,290.00 in 2024 and $3,405.00 in 2025. The boatyard has
       * no retirement plan. Its health plan has a high deductible, and he pays into his own
       * health savings account from his bank: no code W in box 12. They married on September 13, 2025,
       * and he left that plan on October 1: $79.00 on 20 paydays, and nine months in code DD.
       * Federal tax by Form W-4, single: $409.18 a payday, then $426.56. Box 14:
       * Washington's family leave premium (0.5286% in 2024, 0.6580% in 2025) and long-term
       * care (0.58%), taken after the taxes.
       */
      source(
        "w-2",
        BOATYARD,
        {
          lastYear: {
            ...pay("lastYear", { gross: 85_540, pretax: 1924, healthPlanCost: 6480.24 }),
            box2: 10_236.46,
            box14: [
              { label: "WA PFML", amount: 452.15 },
              { label: "WA CARES", amount: 496.13 },
            ],
            earnings: {
              grossPay: 85_540,
              less: [
                { label: "Medical and dental", amount: 1924, boxes: ["box1", "box3", "box5"] },
              ],
            },
          },
          thisYear: {
            ...pay("thisYear", { gross: 88_530, pretax: 1580, healthPlanCost: 5184.66 }),
            box2: 10_742.96,
            box14: [
              { label: "WA PFML", amount: 582.51 },
              { label: "WA CARES", amount: 513.47 },
            ],
            earnings: {
              grossPay: 88_530,
              less: [
                { label: "Medical and dental", amount: 1580, boxes: ["box1", "box3", "box5"] },
              ],
            },
          },
        },
        { layout: "stacked", oldAddress: true },
      ),
      /*
       * 26 paydays of $2,680.00, 5% of it to the 401(k). Her health plan is not a high-deductible one:
       * $62.00 for herself on 20 paydays, then $148.00 for the two of them on 6. Federal tax by
       * Form W-4, still single: $223.94, then $209.36.
       */
      source(
        "w-2",
        "norringham",
        {
          thisYear: {
            ...pay("thisYear", {
              gross: 69_680,
              pretax: 2128,
              deferred: 3484,
              healthPlanCost: 9195.03,
            }),
            box2: 5734.96,
            box14: [
              { label: "WA PFML", amount: 458.48 },
              { label: "WA CARES", amount: 404.14 },
            ],
            earnings: {
              grossPay: 69_680,
              less: [
                { label: "Medical and dental", amount: 2128, boxes: ["box1", "box3", "box5"] },
              ],
            },
          },
        },
        { layout: "stacked", to: "spouse" },
      ),
      /* The credit union's welcome rate ended with 2024. */
      source("1099-int", "mossgate", {
        lastYear: { box1: 378.86 },
        thisYear: { box1: 241.07 },
      }),
      source("1099-int", "juniper-flat", { thisYear: { box1: 57.19 } }, { to: "spouse" }),
      /* Both owe the same servicer, each for a degree of their own. */
      source("1098-e", "penwick", {
        lastYear: { box1: 1874.52 },
        thisYear: { box1: 1688.3 },
      }),
      source(
        "1098-e",
        "penwick",
        { thisYear: { box1: 1203.77 } },
        { to: "spouse", id: "penwick-maren", printedAs: { thisYear: "PENWICK LOAN SERVICING" } },
      ),
      source(
        "1098-t",
        UNIVERSITY,
        { thisYear: { box1: TUITION, box5: GRANT, box9: true } },
        { to: "spouse", quality: "scan" },
      ),
    ],
    answers: [
      ["education", "student_loan.claimed_as_dependent", false],
      /* A certificate in metrology, one evening course a term. She has had her degree since 2016. */
      [
        "education",
        "education.credit_student.maren",
        {
          studentName: "Maren Oddvick",
          studentSsn: "400-00-9321",
          institutions: [
            {
              form1098TKey: "payer.larchmoor-sound-university.1098t.maren",
              received2024Form1098TBox7: false,
            },
          ],
          aocClaimedFourPriorYears: false,
          enrolledHalfTimeInProgram: false,
          completedFirstFourYears: true,
          felonyDrugConviction: false,
          academicPeriods: [
            { description: "Spring 2025", tuitionAndFeesPaid: 3410, taxFreeAssistance: 0 },
            { description: "Fall 2025", tuitionAndFeesPaid: 3530, taxFreeAssistance: GRANT },
          ],
        },
      ],
    ],
    answersWhenAsked: [
      ["hsa", "hsa.coverage_type", "self-only"],
      /* January to September. From October 1 he is on Maren's plan, which has no high deductible. */
      ["hsa", "hsa.coverage_months", 9],
      ["hsa", "hsa.eligible_on_december_1", false],
      /* $250 a month from his own bank until September, and $975 in January 2026 for 2025. */
      ["hsa", "hsa.own_contributions", 3225],
    ],
    lastYear: {
      form1040: {
        line1z: 83_616,
        line2b: 379,
        line9: 83_995,
        line10: 5875,
        line11: 78_120,
        line12: 14_600,
        line15: 63_520,
        line16: 9029,
        line22: 9029,
        line24: 9029,
        line25d: 10_236,
        line34: 1207,
      },
      /* $79,995 before the student loan interest, $5 under the income at which it begins to fall. */
      schedule1: { line13: 4000, line21: 1875, line26: 5875 },
    },
  },
  expected,
  lastYearCheck,
);
