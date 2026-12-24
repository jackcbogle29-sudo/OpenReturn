import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { ownIssuer } from "../issuers.js";
import { pay } from "../pay.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const TRUSS_PLANT = ownIssuer(21, 1, {
  id: "gannetfall",
  name: "Gannetfall Truss & Panel Inc.",
  street: "4460 Sawdust Crane Road",
  city: "Lakeland",
  state: "FL",
  zip: "33815",
  phone: "863-555-0141",
});
const LIBRARY = ownIssuer(21, 2, {
  id: "heron-lakes",
  name: "Heron Lakes Library District",
  street: "140 Pickerelweed Avenue NW",
  city: "Winter Haven",
  state: "FL",
  zip: "33881",
  phone: "863-555-0142",
});
const CREDIT_UNION = ownIssuer(21, 3, {
  id: "tangelo-lantern",
  name: "Tangelo Lantern Credit Union",
  street: "27 Citrus Tram Street",
  city: "Lakeland",
  state: "FL",
  zip: "33801",
  phone: "863-555-0143",
});

/*
 * What the college charges a full-time student for a term, and what it gives each of them back: the
 * price goes up every August.
 */
const SPRING_2024 = 6904;
const SCHOOL_YEAR_2024 = 7180;
const FALL_2025 = 7467;
const FIRST_TERM_FEE = 210;
/* Marine biology, in the fall of 2025. */
const LAB_FEE = 87.5;
const DASHIELL_GRANT = 2000;
const ANNIKA_GRANT = 3000;

export const novakshire = defineFamily(
  {
    name: "novakshire",
    number: 21,
    story:
      "The manager of a roof truss plant and a branch librarian in Bartow, Florida, with three children and a college savings plan for the older two. Dashiell worked on a shrimp boat before college: he turned 24 in March 2025, finished in May and moved to Jacksonville for a job, and nobody says why he is not on the return. Annika is in her second year at the same college, and Felix turned 17 in October. All of it takes $4,500 of credits away, and the refund they count on each spring is nearly gone.",
    taxpayer: {
      first: "Gideon",
      last: "Novakshire",
      dob: "02/17/1975",
      occupation: "Truss plant manager",
    },
    spouse: {
      first: "Marisol",
      last: "Novakshire",
      dob: "08/29/1977",
      occupation: "Branch librarian",
    },
    dependents: [
      {
        first: "Dashiell",
        last: "Novakshire",
        dob: "03/19/2001",
        relationship: "Son",
        onReturn: { thisYear: false },
      },
      {
        first: "Annika",
        last: "Novakshire",
        dob: "06/11/2006",
        relationship: "Daughter",
        /* In the dormitory from August to May, and home each summer. */
        answers: { fullTimeStudent: true },
      },
      {
        first: "Felix",
        last: "Novakshire",
        dob: "10/02/2008",
        relationship: "Son",
        /* In his third year of high school. */
        answers: { fullTimeStudent: true },
      },
    ],
    phone: "863-555-0147",
    address: {
      street: "3106 Sapsucker Grove Lane",
      city: "Bartow",
      state: "FL",
      zip: "33830",
    },
    filingStatus: "married_filing_jointly",
    sources: [
      /*
       * 26 paydays of $3,806.80 in 2024 and $3,940.00 in 2025, 5% of it to the 401(k). His Form W-4
       * ticks the box for two jobs and still counts $3,000 of credits for the children, as in 2024.
       */
      source("w-2", TRUSS_PLANT, {
        lastYear: {
          ...pay("lastYear", {
            gross: 98_976.8,
            pretax: 5525,
            deferred: 4948.84,
            healthPlanCost: 21_340.8,
          }),
          box2: 8311.68,
        },
        thisYear: {
          ...pay("thisYear", {
            gross: 102_440,
            pretax: 5902,
            deferred: 5122,
            healthPlanCost: 22_707.36,
          }),
          box2: 8725.6,
        },
      }),
      /*
       * A raise on the first payday of October, when the district's year begins: $2,402.40, $2,498.50
       * and $2,573.45 a payday. The state pension takes 3% before income tax, and not before Social
       * Security: box 14.
       */
      source(
        "w-2",
        LIBRARY,
        {
          lastYear: {
            ...pay("lastYear", { gross: 63_039, pretax: 478.4, healthPlanCost: 8412 }),
            box1: 60_669.44,
            box2: 5314.32,
            box13: { retirementPlan: true },
            box14: [{ label: "FRS 3%", amount: 1891.16 }],
          },
          thisYear: {
            ...pay("thisYear", { gross: 65_410.7, pretax: 496.6, healthPlanCost: 8916.72 }),
            box1: 62_951.7,
            box2: 5537.18,
            box13: { retirementPlan: true },
            box14: [{ label: "FRS 3%", amount: 1962.4 }],
          },
        },
        { to: "spouse" },
      ),
      /*
       * $30,000 for 24 months from January 2, 2024. They broke the certificate on August 6, 2025, for
       * a used car that Annika drives to college, and lost 180 days of interest: box 2.
       */
      source(
        "1099-int",
        CREDIT_UNION,
        {
          lastYear: {
            box1: 2215.67,
            accounts: [
              { accountNumber: "****2207", description: "Share Savings", box1: 803.12 },
              { accountNumber: "****6641", description: "24-Month Certificate", box1: 1412.55 },
            ],
          },
          thisYear: {
            box1: 1381.79,
            box2: 712.59,
            accounts: [
              { accountNumber: "****2207", description: "Share Savings", box1: 512.86 },
              {
                accountNumber: "****6641",
                description: "24-Month Certificate, closed 08/06/2025",
                box1: 868.93,
                box2: 712.59,
              },
            ],
          },
        },
        { layout: "letter", to: "joint" },
      ),
      /* His last term. The form came to his parents' house, and it belongs to his own return. */
      source(
        "1098-t",
        "wexcombe",
        {
          both: { box8: true },
          lastYear: { box1: SPRING_2024 + SCHOOL_YEAR_2024, box5: 2 * DASHIELL_GRANT },
          thisYear: { box1: SCHOOL_YEAR_2024, box5: DASHIELL_GRANT },
        },
        { to: "Dashiell", id: "wexcombe-dashiell", noFacts: true },
      ),
      source(
        "1098-t",
        "wexcombe",
        {
          both: { box8: true },
          lastYear: { box1: SCHOOL_YEAR_2024 + FIRST_TERM_FEE, box5: ANNIKA_GRANT },
          thisYear: { box1: SCHOOL_YEAR_2024 + FALL_2025 + LAB_FEE, box5: 2 * ANNIKA_GRANT },
        },
        { to: "Annika" },
      ),
      /* His rent and food each term, then the last of his account. */
      source(
        "1099-q",
        "beacon-acre",
        {
          both: { box5b: true },
          lastYear: { box1: 8000, box2: 2913.6, box3: 5086.4 },
          thisYear: { box1: 4118.37, box2: 1569.1, box3: 2549.27 },
        },
        { to: "Dashiell", id: "beacon-acre-dashiell" },
      ),
      /* Her dormitory and meals: $5,340 in the fall of 2024, $11,350 in 2025. */
      source(
        "1099-q",
        "beacon-acre",
        {
          both: { box5b: true },
          lastYear: { box1: 5200, box2: 1586, box3: 3614 },
          thisYear: { box1: 9600, box2: 3139.2, box3: 6460.8 },
        },
        { to: "Annika", id: "beacon-acre-annika" },
      ),
    ],
    answers: [
      /*
       * The savings plan paid the dormitory and the meals, so all of the tuition that the grant leaves
       * counts for the credit. She claims it for a second year.
       */
      [
        "education",
        "education.credit_student.annika",
        {
          studentName: "Annika Novakshire",
          studentSsn: "400-00-9503",
          institutions: [
            {
              form1098TKey: "payer.wexcombe-college.1098t.annika",
              received2024Form1098TBox7: false,
            },
          ],
          aocClaimedFourPriorYears: false,
          enrolledHalfTimeInProgram: true,
          completedFirstFourYears: false,
          felonyDrugConviction: false,
          academicPeriods: [
            {
              description: "Spring 2025",
              tuitionAndFeesPaid: SCHOOL_YEAR_2024,
              courseMaterialsPaid: 218.4,
              taxFreeAssistance: ANNIKA_GRANT,
            },
            {
              description: "Fall 2025",
              tuitionAndFeesPaid: FALL_2025 + LAB_FEE,
              courseMaterialsPaid: 267.85,
              taxFreeAssistance: ANNIKA_GRANT,
            },
          ],
        },
      ],
    ],
    lastYear: {
      form1040: {
        line1z: 149_172,
        line2b: 2216,
        line9: 151_388,
        line11: 151_388,
        line12: 29_200,
        line15: 122_188,
        line16: 16_987,
        /* Felix at 16, and $500 each for the two in college. */
        line19: 3000,
        line20: 3000,
        line22: 10_987,
        line24: 10_987,
        line25d: 13_626,
        /* The American opportunity credit for both: $5,000, and 40% of it is paid back. */
        line29: 2000,
        line34: 4639,
      },
      schedule3: { line3: 3000, line8: 3000 },
    },
  },
  expected,
  lastYearCheck,
);
