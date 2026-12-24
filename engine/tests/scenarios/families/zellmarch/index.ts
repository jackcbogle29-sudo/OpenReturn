import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { ownIssuer } from "../issuers.js";
import { BANKS } from "./accounts.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const GROWTH_FUND = ownIssuer(24, 4, {
  id: "brindlecroft",
  name: "Brindlecroft Dividend Growth Fund",
  street: "50 Granary Crescent",
  city: "Baltimore",
  state: "MD",
  zip: "21202",
  phone: "410-555-0184",
});
const WORLD_FUND = ownIssuer(24, 5, {
  id: "hallowmere",
  name: "Hallowmere International Index Fund",
  street: "808 Meridian Heron Way",
  city: "Malvern",
  state: "PA",
  zip: "19355",
  phone: "610-555-0185",
});
const BOND_FUND = ownIssuer(24, 6, {
  id: "quillwater",
  name: "Quillwater Municipal Bond Fund",
  street: "808 Meridian Heron Way",
  city: "Malvern",
  state: "PA",
  zip: "19355",
  phone: "610-555-0186",
});

export const zellmarch = defineFamily(
  {
    name: "zellmarch",
    number: 24,
    story:
      "A retired couple near Galveston, 68 and 66, who sold his veterinary practice in 2022 and spread the money over nine banks to keep all of it insured. In February 2025 Beatrix's mother, 91, gave up her apartment in Victoria and moved in with them. They pay for about two thirds of what she lives on: she is a dependent whom last year's return does not know, and her Social Security form, which comes to their mailbox, is not their income. In March they took $101,000 out of a certificate that came due, for two accounts at a new bank and for their son's first house. With three funds, a broker and his IRA they have 14 payers and about 20 forms a year, and their interest needs a second page of Schedule B. Another bank took one of theirs over and put its own name on the certificate, one closed account paid $12.63 in 2024, and one bank's form has not come.",
    taxpayer: { first: "Conrad", last: "Zellmarch", dob: "05/21/1957", occupation: "Retired" },
    spouse: { first: "Beatrix", last: "Zellmarch", dob: "02/11/1959", occupation: "Retired" },
    dependents: [
      {
        first: "Leonora",
        last: "Bramwithy",
        dob: "06/30/1934",
        relationship: "Parent",
        onReturn: { lastYear: false },
        /* She moved in on February 1. Her benefits are not taxable, so they are no gross income. */
        answers: { monthsLivedWithYou: 11, daysLivedWithYou: 334, grossIncome: 0 },
      },
    ],
    phone: "281-555-0187",
    address: {
      street: "1427 Pelican Trellis Lane",
      city: "League City",
      state: "TX",
      zip: "77573",
    },
    filingStatus: "married_filing_jointly",
    sources: [
      ...BANKS,
      source(
        "1099-div",
        GROWTH_FUND,
        {
          lastYear: { box1a: 8412.77, box1b: 8011.3, box2a: 3906.48 },
          thisYear: { box1a: 8706.94, box1b: 8295.12, box2a: 4417.03 },
        },
        { to: "joint" },
      ),
      /* The foreign tax is under $600, so it is a credit without Form 1116. */
      source(
        "1099-div",
        WORLD_FUND,
        {
          lastYear: { box1a: 6240.15, box1b: 4702.88, box7: 412.36 },
          thisYear: { box1a: 6588.02, box1b: 4981.4, box7: 437.9 },
        },
        { to: "joint" },
      ),
      source(
        "1099-div",
        BOND_FUND,
        {
          lastYear: { box1a: 41.07, box12: 5618.4 },
          thisYear: { box1a: 36.55, box12: 5702.16 },
        },
        { to: "joint" },
      ),
      /* $100,000 of a Treasury note at 4.125% is in it. */
      source(
        "consolidated",
        "vellacott",
        {
          lastYear: {
            dividends: { box1a: 9884.52, box1b: 9120.04, box2a: 1220.75 },
            interest: { box1: 188.17, box3: 4125 },
            sales: [
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "farm-stores-2024",
                  description: "Haygate Farm Stores",
                  quantity: 220,
                  dateAcquired: "08/19/2014",
                  dateSold: "06/12/2024",
                  proceeds: 31_406.18,
                  costBasis: 13_166.4,
                },
              },
            ],
          },
          thisYear: {
            dividends: { box1a: 10_122.36, box1b: 9377.81, box2a: 1388.9 },
            interest: { box1: 171.05, box3: 4125 },
            sales: [
              {
                box: "partI.boxA",
                trade: {
                  tradeId: "kiln-2025",
                  description: "Ochre Kiln Ceramics",
                  quantity: 150,
                  dateAcquired: "02/04/2025",
                  dateSold: "10/21/2025",
                  proceeds: 5218.77,
                  costBasis: 6422.87,
                },
              },
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "farm-stores-2025",
                  description: "Haygate Farm Stores",
                  quantity: 180,
                  dateAcquired: "08/19/2014",
                  dateSold: "03/27/2025",
                  proceeds: 27_914.05,
                  costBasis: 10_772.51,
                },
              },
              /* Shares of before 2011: the broker reports no cost to the IRS. */
              {
                box: "partII.boxE",
                trade: {
                  tradeId: "tannery-2025",
                  description: "Old Tannery Water Works",
                  quantity: 64,
                  dateAcquired: "11/03/2006",
                  dateSold: "10/21/2025",
                  proceeds: 9377.92,
                  costBasis: 2310.4,
                },
              },
            ],
          },
        },
        { layout: "ledger", to: "joint", printedAs: { lastYear: "VELLACOTT" } },
      ),
      /*
       * Beatrix's mother: twelve of $1,254.00, less the premium of Medicare. She puts more than half
       * of it in the bank, and money that is saved is not support: she pays for about a third of
       * hers and they pay for the rest (Pub. 501, "Support Test").
       */
      source(
        "ssa-1099",
        "ssa",
        { thisYear: { box3: 15_048, box4: 0, box5: 15_048, box6: 0, medicarePremiums: 2220 } },
        { id: "ssa-leonora", to: "Leonora", noFacts: true },
      ),
      /* $8,000 a month from his IRA, 15% withheld. They wait for Social Security until he is 70. */
      source(
        "1099-r",
        "ashlarton",
        {
          both: {
            box1: 96_000,
            box2a: 96_000,
            box2b: { taxableAmountNotDetermined: true },
            box4: 14_400,
            box7: "7",
            box7IraSepSimple: true,
          },
          lastYear: {},
          thisYear: {},
        },
        { layout: "custodian" },
      ),
    ],
    answers: [
      ["foreign_tax_credit", "foreign_tax_credit.some_tax_not_creditable", false],
      ["estimated_payments", "estimated_tax.payment.q1", { date: "2025-04-15", amount: 2400 }],
      ["estimated_payments", "estimated_tax.payment.q2", { date: "2025-06-16", amount: 2400 }],
      ["estimated_payments", "estimated_tax.payment.q3", { date: "2025-09-15", amount: 2400 }],
      ["estimated_payments", "estimated_tax.payment.q4", { date: "2026-01-15", amount: 2400 }],
    ],
    /* Every contribution to his IRA was deducted, so all that comes out is taxed. */
    decisions: { "decisions.scope.must_file_8606": false },
    lastYear: {
      form1040: {
        line2a: 5618,
        line2b: 61_183,
        line3a: 21_834,
        line3b: 24_579,
        line4b: 96_000,
        line7: 23_367,
        line9: 205_129,
        line11: 205_129,
        /* $29,200, and $1,550 for each of the two over 65. */
        line12: 32_300,
        line15: 172_829,
        line16: 24_964,
        line20: 412,
        line22: 24_552,
        line24: 24_552,
        line25d: 14_400,
        line26: 10_400,
        line34: 248,
      },
      schedule3: { line1: 412, line8: 412 },
      scheduleD: { line15: 23_367, line16: 23_367 },
      packet: {},
    },
  },
  expected,
  lastYearCheck,
);
