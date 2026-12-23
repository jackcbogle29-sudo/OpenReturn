import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { pay } from "../pay.js";
import { answers, answersWhenAsked } from "./answers.js";
import { brokerage } from "./brokerage.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const HOME = "5120 Thistle Relay Drive, Unit 118, Austin, TX 78745";

/*
 * 26 paydays of $4,725.00 and a bonus of $7,500 in 2024. In 2025, 12 of $4,913.46 in
 * Texas and 14 of $5,480.77 in California, and a bonus of $8,200 in March. 10% of all
 * that goes to the 401(k). 110 shares vest four times a year, worth $24,118.60 in
 * 2024; in 2025 $16,428.50 before the move and $21,862.50 after it.
 */
const pay2024 = pay("lastYear", {
  gross: 154_468.6,
  pretax: 1872,
  deferred: 13_035,
  healthPlanCost: 8112.26,
});
const pay2025 = pay("thisYear", {
  gross: 182_183.3,
  pretax: 2028,
  deferred: 14_389.23,
  healthPlanCost: 8674.12,
});
/* The California part: $98,593.28 of pay, less $1,092.00 of health and dental and $7,673.08 of deferrals. */
const CALIFORNIA_WAGES = 89_828.2;

export const ferrowmere = defineFamily(
  {
    name: "ferrowmere",
    number: 11,
    story:
      "A single engineer whose company moved him from its Austin office to San Jose on June 14, 2025. He sold his condo in Austin at a gain that no one taxes, his shares went on vesting on both sides of the move, and California taxes the part of the year that he lived there. The broker's form is not here yet.",
    taxpayer: {
      first: "Anselm",
      last: "Ferrowmere",
      dob: "04/19/1991",
      occupation: "Optical engineer",
    },
    phone: "512-555-0177",
    address: {
      lastYear: {
        street: "5120 Thistle Relay Drive",
        apt: "Unit 118",
        city: "Austin",
        state: "TX",
        zip: "78745",
      },
      thisYear: {
        street: "1888 Lamplighter Fig Avenue",
        apt: "Apt 214",
        city: "San Jose",
        state: "CA",
        zip: "95126",
        county: "Santa Clara",
      },
    },
    filingStatus: "single",
    sources: [
      source(
        "w-2",
        "quarrowby",
        {
          lastYear: {
            ...pay2024,
            box2: 22_531.16,
            box14: [{ label: "RSU", amount: 24_118.6 }],
          },
          thisYear: {
            ...pay2025,
            box2: 28_104.87,
            box14: [
              { label: "RSU", amount: 38_291 },
              /* 1.2% of the pay in California, before the deferrals. */
              { label: "CASDI", amount: 1170.02 },
            ],
            box15: "CA",
            box16: CALIFORNIA_WAGES,
            box17: 6318.42,
            moreStates: [{ box15: "TX" }],
          },
        },
        { layout: "four-up", quality: "hard-photo" },
      ),
      brokerage,
      /* His checking and savings in Texas, still open. */
      source("1099-int", "first-prairie", {
        lastYear: { box1: 96.12 },
        thisYear: { box1: 61.4 },
      }),
      /* What the condo left him, from July 22. */
      source("1099-int", "copperline", { thisYear: { box1: 1128.37 } }, { layout: "letter" }),
      /* $180,400 at 4.25% over 30 years from August 2019, $887.46 a month, paid off at the sale. */
      source("1098", "cedar-gate", {
        both: { box3: "08/16/2019", box9: 1 },
        lastYear: { box1: 7007.31, box2: 166_534.21, box7SameAddress: true },
        thisYear: { box1: 4333.23, box2: 162_892, box8PropertyAddress: HOME },
      }),
    ],
    answers,
    answersWhenAsked,
    decisions: {
      "decisions.itemize_vs_standard": "itemized",
    },
    /* The address is in California, so the app took him for a resident of all of 2025. */
    decisionsWhenAsked: {
      "decisions.scope.ca_residency": "part_year",
      "decisions.scope.must_file_540nr": true,
      "decisions.scope.must_file_ca_540": false,
    },
    lastYear: {
      form1040: {
        line1z: 139_562,
        line2b: 96,
        line3a: 1044,
        line3b: 1211,
        line7: 1213,
        line9: 142_082,
        line11: 142_082,
        line12: 20_487,
        line15: 121_595,
        line16: 22_054,
        line22: 22_054,
        line24: 22_054,
        line25d: 22_531,
        line34: 477,
      },
      /* The sales tax is what he paid, from a spreadsheet he kept of every receipt. */
      scheduleA: {
        electedGeneralSalesTax: true,
        line5a: 1468,
        line5b: 5212,
        line5d: 6680,
        line5e: 6680,
        line8a: 7007,
        line11: 6800,
        line14: 6800,
        line17: 20_487,
      },
      scheduleD: { line7: 358, line15: 855, line16: 1213 },
    },
  },
  expected,
  lastYearCheck,
);
