import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { ownIssuer } from "../issuers.js";
import { medicareTax, pay } from "../pay.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";
import { answersWhenAsked, duplex } from "./rentals.js";

/* Leonie's district is outside Social Security, as most in Texas are. */
const SCHOOLS = ownIssuer(10, 1, {
  id: "lantana-draw",
  name: "Lantana Draw Independent School District",
  street: "1905 Old Windmill Road",
  city: "Abilene",
  state: "TX",
  zip: "79602",
  phone: "325-555-0184",
});

/* The member's 8.25% to the Teacher Retirement System is taken before the income tax, not before Medicare. */
const TEACHER_RETIREMENT = "TRS 414(h)";

export const rosingdale = defineFamily(
  {
    name: "rosingdale",
    number: 10,
    story:
      "A couple in Abilene with $190,000 of wages and two rentals, who sold one of them in August 2025 and never said so when they brought their papers. Their income was too high to use the losses of the rentals, year after year; the gain of the sale lets all of them out at once. The higher limit on state and local taxes makes them itemize for the first time.",
    taxpayer: {
      first: "Garrick",
      last: "Rosingdale",
      dob: "02/11/1973",
      occupation: "Instrument supervisor",
    },
    spouse: {
      first: "Leonie",
      last: "Rosingdale",
      dob: "07/29/1976",
      occupation: "School counselor",
    },
    dependents: [
      { first: "Petra", last: "Rosingdale", dob: "09/30/2010", relationship: "Daughter" },
    ],
    phone: "325-555-0171",
    address: { street: "4408 Coyote Lantern Court", city: "Abilene", state: "TX", zip: "79606" },
    filingStatus: "married_filing_jointly",
    sources: [
      /*
       * Garrick: 26 paydays of $5,120.00 and a bonus of $6,500 in 2024, then
       * $5,273.60 and $7,000; 8% of it all to the 401(k). His Form W-4 for 2025 adds
       * $60 to the tax of each payday.
       */
      source("w-2", "dunmere", {
        lastYear: {
          ...pay("lastYear", {
            gross: 139_620,
            pretax: 6084,
            deferred: 11_169.6,
            healthPlanCost: 21_340.8,
          }),
          box2: 16_921.58,
        },
        thisYear: {
          ...pay("thisYear", {
            gross: 144_113.6,
            pretax: 6344,
            deferred: 11_529.09,
            healthPlanCost: 22_493.12,
          }),
          box2: 19_121.44,
        },
      }),
      /* Leonie: a salary of $68,250, then $70,125, less dental and vision. */
      source(
        "w-2",
        SCHOOLS,
        {
          both: { box13: { retirementPlan: true } },
          lastYear: {
            box1: 62_206.57,
            box2: 5538.12,
            box5: 67_837.2,
            box6: medicareTax(67_837.2),
            box12: [{ code: "DD", amount: 6912.4 }],
            box14: [{ label: TEACHER_RETIREMENT, amount: 5630.63 }],
          },
          thisYear: {
            box1: 63_913.69,
            box2: 5688.36,
            box5: 69_699,
            box6: medicareTax(69_699),
            box12: [{ code: "DD", amount: 7204.08 }],
            box14: [{ label: TEACHER_RETIREMENT, amount: 5785.31 }],
          },
        },
        { to: "spouse" },
      ),
      /* Their savings account of always: 0.40%, whatever other banks pay. */
      source(
        "1099-int",
        "first-prairie",
        { lastYear: { box1: 203.46 }, thisYear: { box1: 201.77 } },
        { to: "joint" },
      ),
      /* $165,000 of the sale, put away on August 19 at 3.85%. */
      source(
        "1099-int",
        "alderstone",
        { thisYear: { box1: 2349.55 } },
        { to: "joint", layout: "letter" },
      ),
      /* The home: $431,000 at 3.375% over 30 years from September 2021, $1,905.43 a month. */
      source(
        "1098",
        "cedar-gate",
        {
          both: { box3: "09/24/2021", box7SameAddress: true, box9: 1 },
          lastYear: { box1: 13_776.31, box2: 412_327.55 },
          thisYear: { box1: 13_464.76, box2: 403_238.7 },
        },
        { to: "joint" },
      ),
      /* The duplex: $149,900 at 4.375% over 30 years from October 2019, $748.43 a month. */
      source(
        "1098",
        "winterbourne",
        {
          both: {
            box3: "10/30/2019",
            box8PropertyAddress: "2216 & 2218 Sandplum Trace, Abilene, TX 79603",
            box9: 1,
          },
          lastYear: { box1: 6026.34, box2: 139_088.6 },
          thisYear: { box1: 5894.44, box2: 136_133.78 },
        },
        { to: "joint", noFacts: true },
      ),
      source(
        "1099-s",
        "keystile",
        {
          thisYear: {
            box1: "2025-08-14",
            box2: 189_500,
            box3: "731 Juneberry Lane, Abilene, TX 79605",
          },
        },
        { to: "joint", late: true, quality: "scan" },
      ),
    ],
    answers: [
      duplex,
      ["rental", "rental.payments_require_1099", false],
      ["rental", "rental.real_estate_professional", false],
      ["medical", "medical.expenses_total", 2914.6],
      /*
       * The 2025 table for Texas, three people, $225,000 to $250,000: $1,584, and 2/6.25 of
       * it for Abilene's 2% (irs-1040sa-inst-2025::sec::total-itemized-deductions::b24).
       */
      ["state_local_tax", "state_local_tax.general_sales_tax", 2090.88],
      ["state_local_tax", "state_local_tax.real_estate", 12_486.3],
      ["state_local_tax", "state_local_tax.personal_property", 0],
      ["charitable", "charitable.cash", 4380],
      ["charitable", "charitable.noncash", 265],
      ["charitable", "charitable.carryover", 0],
      ["charitable", "charitable.all_to_fifty_percent_organizations", true],
    ],
    answersWhenAsked,
    decisions: {
      "decisions.itemize_vs_standard": "itemized",
      "decisions.itemized.elect_general_sales_tax": true,
      /* Without it the engine files a blank one: before the losses, the income is over $250,000 (Form 8960). */
      "decisions.scope.must_file_schedule_2": false,
    },
    lastYear: {
      form1040: {
        line1z: 184_573,
        line2b: 203,
        line9: 184_776,
        line11: 184_776,
        line12: 29_200,
        line15: 155_576,
        line16: 24_333,
        line19: 2000,
        line22: 22_333,
        line24: 22_333,
        line25d: 22_460,
        line34: 127,
      },
      /* Both lost money in 2024, and none of it was allowed: the income was over $150,000. */
      rentals: [
        {
          description: "2216 & 2218 Sandplum Trace, Abilene, TX 79603",
          address: "2216 & 2218 Sandplum Trace, Abilene, TX 79603",
          propertyType: "multi_family",
          suspendedPassiveLoss: 8127,
          priorYearDepreciation: 5793,
        },
        {
          description: "731 Juneberry Lane, Abilene, TX 79605",
          address: "731 Juneberry Lane, Abilene, TX 79605",
          propertyType: "single_family",
          suspendedPassiveLoss: 10_486,
          priorYearDepreciation: 4551,
        },
      ],
    },
  },
  expected,
  lastYearCheck,
);
