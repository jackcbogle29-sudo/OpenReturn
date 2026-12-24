import { roundToPlaces } from "../../../../src/money.js";
import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import type { Year } from "../familyDocuments.js";
import { ownIssuer } from "../issuers.js";
import { pay } from "../pay.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const QUILLHAMMER = ownIssuer(17, 1, {
  id: "quillhammer",
  name: "Quillhammer Electric LLC",
  street: "2915 Conduit Mill Road",
  city: "Murfreesboro",
  state: "TN",
  zip: "37129",
  phone: "615-555-0131",
});
const LARKSPINDLE = ownIssuer(17, 2, {
  id: "larkspindle",
  name: "Larkspindle Credit Union",
  street: "407 Depot Thistle Street",
  city: "Smyrna",
  state: "TN",
  zip: "37167",
  phone: "615-555-0132",
});
const CLAIMS_OFFICE = ownIssuer(17, 3, {
  id: "claims-office",
  name: "Cedar Bluff Unemployment Claims Office",
  street: "60 Civic Bramble Square",
  city: "Nashville",
  state: "TN",
  zip: "37243",
  phone: "615-555-0133",
});

/* Hourly pay at a small firm: a SIMPLE IRA (code S), and nothing for the health savings account (code W). */
function amosPay(year: Year, gross: number, pretax: number, simpleIra: number) {
  const boxes = pay(year, { gross, pretax });
  return {
    ...boxes,
    box1: roundToPlaces(boxes.box5 - simpleIra, 2),
    box12: [{ code: "S", amount: simpleIra }],
    box13: { retirementPlan: true },
  };
}

/*
 * Boxes 3 and 7 split what box 5 adds up: "Show the tips that the employee
 * reported to you", and box 3 is "not including social security tips"
 * (irs-w2w3-inst-2025::sec::specific-instructions-for-form-w-2::b13, b17).
 */
const wrenPay = (year: Year, wages: number, tips: number) => ({
  ...pay(year, { gross: roundToPlaces(wages + tips, 2) }),
  box3: wages,
  box7: tips,
});

export const cobblewick = defineFamily(
  {
    name: "cobblewick",
    number: 17,
    story:
      "An electrician and a restaurant server in Smyrna, Tennessee, with three children and $97,000 of income. Work stopped for four weeks in January 2025, a new minivan came in March, and a broken wrist in June went through the health savings account. For 2025 her tips, a third of his overtime pay and the interest on the car loan can be deducted. In 2024 they put $1,800 of their own money into the health savings account, and nobody has said whether they did so again.",
    taxpayer: { first: "Amos", last: "Cobblewick", dob: "09/02/1986", occupation: "Electrician" },
    spouse: { first: "Wren", last: "Cobblewick", dob: "05/19/1988", occupation: "Server" },
    dependents: [
      /* Wren's daughter from before: another last name. She has lived with them since 2012. */
      { first: "Ramona", last: "Teagrove", dob: "10/30/2010", relationship: "Stepdaughter" },
      { first: "Ezra", last: "Cobblewick", dob: "02/11/2014", relationship: "Son" },
      { first: "Mabel", last: "Cobblewick", dob: "07/08/2019", relationship: "Daughter" },
    ],
    phone: "615-555-0118",
    address: {
      street: "614 Larkrise Hollow Drive",
      city: "Smyrna",
      state: "TN",
      zip: "37167",
    },
    filingStatus: "married_filing_jointly",
    sources: [
      /*
       * Amos, paid each week. 2024: 2,080 hours at $29.40 and 168.5 of overtime.
       * 2025: 1,920 hours at $31.15, none of them in the four weeks from January 6,
       * and 214.5 of overtime at $46.725. Quillhammer prints the whole pay for the
       * overtime hours in box 14, which the 2025 Form W-2 allows and does not ask
       * for: the "half" is a third of it. $64.50 a week for the health plan in
       * 2024 and $68 in 2025; 3% to the SIMPLE IRA. His Form W-4 counts one child.
       */
      source(
        "w-2",
        QUILLHAMMER,
        {
          lastYear: { ...amosPay("lastYear", 68_582.85, 3354, 2057.49), box2: 1612.56 },
          thisYear: {
            ...amosPay("thisYear", 69_830.51, 3536, 2094.92),
            box2: 2094.33,
            box14: [{ label: "OT PAY 1.5X", amount: 10_022.51 }],
          },
        },
        { quality: "photo" },
      ),
      /*
       * Wren, paid every two weeks: $4.00 an hour in 2024 and $4.25 in 2025 (1,448
       * and 1,512 hours), and the 20% that the house adds to the bill of a large
       * party, which is wages and no tip. The tips are those that she reported.
       */
      source(
        "w-2",
        "salt-hollow",
        {
          lastYear: { ...wrenPay("lastYear", 7404.8, 21_640.25), box2: 166.41 },
          thisYear: { ...wrenPay("thisYear", 8414.4, 23_186.75), box2: 241.95 },
        },
        { to: "spouse", quality: "photo" },
      ),
      /* Three weeks at $325. He never asked for tax to be taken. */
      source("1099-g", CLAIMS_OFFICE, { thisYear: { box1: 975 } }),
      source(
        "1099-int",
        LARKSPINDLE,
        { lastYear: { box1: 38.06 }, thisYear: { box1: 41.17 } },
        { to: "joint" },
      ),
      /* Ezra's wrist. The bank posts the form online and mails nothing, so nobody has thought of it. */
      source(
        "1099-sa",
        "clearfern",
        {
          both: { box3: "1", box5: "HSA" },
          lastYear: { box1: 640.18 },
          thisYear: { box1: 1912.35 },
        },
        { late: true },
      ),
    ],
    answers: [
      [
        "wages",
        "employer.salt-hollow-supper-house-llc.qualified_tips",
        { reportedTips: 23_186.75 },
      ],
      [
        "wages",
        "employer.quillhammer-electric-llc.qualified_overtime",
        { overtime: { method: "overtime_pay", overtimePay: 10_022.51, rateMultiple: 1.5 } },
      ],
      /* $34,850 at 6.24% over 72 months: $581.52 a month from April 29, nine times in 2025. */
      [
        "other",
        "car_loan.larkspindle-minivan",
        {
          owner: "taxpayer",
          vin: "1ZZKT4DB2SZ000417",
          meetsRequirements: true,
          interestPaid: 1555.13,
        },
      ],
    ],
    /*
     * The question about last year's deduction is the first word of the account.
     * It brings all that Form 8889 needs: a family plan with a high deductible
     * for all of 2025, their own money, and what the distribution paid for.
     */
    answersWhenAsked: [
      ["hsa", "hsa.own_contributions", 1500],
      ["hsa", "hsa.coverage_type", "family"],
      ["hsa", "hsa.coverage_months", 12],
      ["hsa", "hsa.distributions_all_qualified", true],
    ],
    lastYear: {
      form1040: {
        line1z: 92_216,
        line2b: 38,
        line9: 92_254,
        line10: 1800,
        line11: 90_454,
        line12: 29_200,
        line15: 61_254,
        line16: 6889,
        line19: 6000,
        line22: 889,
        line24: 889,
        line25d: 1779,
        line34: 890,
      },
      schedule1: { line13: 1800, line26: 1800 },
    },
  },
  expected,
  lastYearCheck,
);
