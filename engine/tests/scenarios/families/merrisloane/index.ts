import {
  CA_PAYMENT_KEYS,
  ESTIMATED_TAX_KEYS,
  makeCaEstimatedTaxPaymentFactKey,
  makeEstimatedTaxPaymentFactKey,
} from "../../../../src/facts/index.js";
import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import type { FactDraft } from "../formTypeSpec.js";
import { ownIssuer } from "../issuers.js";
import { pay } from "../pay.js";
import { carriedFrom2024, ownersAnswers, ownersPay, share } from "./company.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const college = ownIssuer(19, 2, {
  id: "santa-lirio",
  name: "Santa Lirio Community College District",
  spellings: ["SANTA LIRIO CCD"],
  street: "700 Mission Heron Road",
  city: "Camarillo",
  state: "CA",
  zip: "93010",
  phone: "805-555-0188",
});

/*
 * Ten paychecks a year for two French courses. The teachers' pension plan takes 10.25% before
 * tax. California's teachers pay no Social Security, and this district is not in SDI.
 */
const lecturer = (year: "lastYear" | "thisYear", gross: number, pension: number) => {
  const { box5, box6 } = pay(year, { gross });
  const box1 = gross - pension;
  return {
    box1,
    box5,
    box6,
    box13: { retirementPlan: true },
    box14: [{ label: "CALSTRS", amount: pension }],
    box15: "CA",
    box16: box1,
  };
};

const estimated: FactDraft[] = ["2025-04-15", "2025-06-16", "2025-09-15", "2026-01-15"].map(
  (date) => ["estimated_payments", makeEstimatedTaxPaymentFactKey(date), { date, amount: 27_500 }],
);

/* Form 540-ES wants 30%, 40%, nothing and 30%. */
const californiaEstimated: FactDraft[] = [
  { date: "2025-04-15", amount: 4200 },
  { date: "2025-06-16", amount: 5600 },
  { date: "2026-01-15", amount: 4200 },
].map((payment) => ["estimated_payments", makeCaEstimatedTaxPaymentFactKey(payment.date), payment]);

export const merrisloane = defineFamily(
  {
    name: "merrisloane",
    number: 19,
    story:
      "Lucan Merrisloane owns 60% of a stage-rigging firm in Oxnard, California, an S corporation, and his wife Odile teaches two French courses at a community college. The firm's accountant filed for more time, so its Schedule K-1, two thirds of the couple's income, is not in yet. In 2024 they sold old railroad shares for a new roof and a kitchen; in 2025 they sold nothing.",
    taxpayer: {
      first: "Lucan",
      last: "Merrisloane",
      dob: "03/19/1967",
      occupation: "President, stage rigging",
    },
    spouse: {
      first: "Odile",
      last: "Merrisloane",
      dob: "10/02/1969",
      occupation: "College lecturer",
    },
    phone: "805-555-0186",
    address: {
      street: "918 Pepper Gull Avenue",
      city: "Ventura",
      state: "CA",
      zip: "93003",
      county: "Ventura",
    },
    filingStatus: "married_filing_jointly",
    sources: [
      ownersPay,
      source(
        "w-2",
        college,
        {
          lastYear: { ...lecturer("lastYear", 38_416.5, 3937.7), box2: 2484.1, box17: 371 },
          thisYear: { ...lecturer("thisYear", 39_873.2, 4087), box2: 2595.6, box17: 387 },
        },
        {
          to: "spouse",
          unusual:
            "A California college district: its staff are in no State Disability Insurance, so box 14 shows none.",
        },
      ),
      share,
      source(
        "consolidated",
        "stonequay",
        {
          lastYear: {
            dividends: { box1a: 15_204.61, box1b: 12_918.4, box5: 812.4, box7: 88.2 },
            dividendForeignCountry: "VARIOUS",
            interest: { box1: 214.36 },
            sales: [
              {
                box: "partI.boxA",
                trade: {
                  tradeId: "skelbrooke-2024",
                  description: "60 sh Skelbrooke Tidal Power",
                  quantity: 60,
                  dateAcquired: "01/22/2024",
                  dateSold: "05/09/2024",
                  proceeds: 2784.3,
                  costBasis: 3196.05,
                },
              },
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "threlgate-2024",
                  description: "640 sh Threlgate Rail Group",
                  quantity: 640,
                  dateAcquired: "04/18/2012",
                  dateSold: "05/09/2024",
                  proceeds: 118_956.8,
                  costBasis: 41_203.15,
                },
              },
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "dunlinmoor-2024",
                  description: "350 sh Dunlinmoor Harbors",
                  quantity: 350,
                  dateAcquired: "11/03/2015",
                  dateSold: "05/09/2024",
                  proceeds: 33_180,
                  costBasis: 21_544.9,
                },
              },
            ],
          },
          thisYear: {
            dividends: { box1a: 13_718.35, box1b: 11_640.72, box5: 846.12, box7: 71.55 },
            dividendForeignCountry: "VARIOUS",
            interest: { box1: 176.9 },
          },
        },
        { layout: "ledger", to: "joint" },
      ),
      source(
        "1099-int",
        "copperline",
        { lastYear: { box1: 1906.22 }, thisYear: { box1: 1377.85 } },
        { to: "joint" },
      ),
      /* $612,000 for 30 years at 2.875%, first payment December 1, 2020: $2,539.14 a month. */
      source(
        "1098",
        "winterbourne",
        {
          both: { box3: "10/21/2020", box7SameAddress: true },
          lastYear: {
            box1: 16_216.24,
            box2: 570_542.29,
            account: {
              propertyTax: 9775.31,
              escrow: {
                beginning: 4802.1,
                deposits: 13_440,
                payments: [
                  {
                    date: "04/08/2024",
                    paidTo: "County tax collector",
                    kind: "property tax",
                    amount: 4839.26,
                  },
                  {
                    date: "08/19/2024",
                    paidTo: "Ashmeadow Home Insurance",
                    kind: "insurance",
                    amount: 3412,
                  },
                  {
                    date: "12/06/2024",
                    paidTo: "County tax collector",
                    kind: "property tax",
                    amount: 4936.05,
                  },
                ],
                ending: 5054.79,
              },
              principal: { beginning: 570_542.29, paid: 14_253.44, ending: 556_288.85 },
            },
          },
          thisYear: {
            box1: 15_801.02,
            box2: 556_288.85,
            account: {
              propertyTax: 9970.82,
              escrow: {
                beginning: 5054.79,
                deposits: 14_247,
                payments: [
                  {
                    date: "04/07/2025",
                    paidTo: "County tax collector",
                    kind: "property tax",
                    amount: 4936.05,
                  },
                  {
                    date: "08/18/2025",
                    paidTo: "Ashmeadow Home Insurance",
                    kind: "insurance",
                    amount: 4266,
                  },
                  {
                    date: "12/05/2025",
                    paidTo: "County tax collector",
                    kind: "property tax",
                    amount: 5034.77,
                  },
                ],
                ending: 5064.97,
              },
              principal: { beginning: 556_288.85, paid: 14_668.66, ending: 541_620.19 },
            },
          },
        },
        { layout: "servicer", to: "joint" },
      ),
    ],
    answers: [
      ...ownersAnswers,
      ...estimated,
      ["estimated_payments", ESTIMATED_TAX_KEYS.priorYearOverpaymentApplied, 560],
      ...californiaEstimated,
      ["ca_payments", CA_PAYMENT_KEYS.estimatedTax, 14_000],
      ["ca_payments", CA_PAYMENT_KEYS.k1EstimatedTax, 0],
      ["health_coverage", "health_coverage.full_year_mec", true],
      ["use_tax", "use_tax.owed_amount", 64],
      ["foreign", "foreign_tax_credit.some_tax_not_creditable", false],
      ["state_local_tax", "state_local_tax.real_estate", 9970.82],
      ["state_local_tax", "state_local_tax.personal_property", 438],
      /* Paid during 2025: the January payment for 2024, then April and June, $14,000 as well. */
      ["state_local_tax", "state_local_tax.estimated_payments", 14_000],
      ["state_local_tax", "state_local_tax.prior_year_balance_paid", 0],
      ["state_local_tax", "state_local_tax.allocable_to_investment_income", 0],
      ["charitable", "charitable.cash", 6250],
      ["charitable", "charitable.noncash", 0],
      ["charitable", "charitable.carryover", 0],
      ["charitable", "charitable.all_to_fifty_percent_organizations", true],
      /* The premiums in Lucan's pay, $23,214.36, and $3,190.50 at dentists and pharmacies. */
      ["medical", "medical.expenses_total", 26_404.86],
      ["misc_deductions", "misc_deductions.investment_fees", 0],
    ],
    decisions: { "decisions.itemize_vs_standard": "itemized" },
    lastYear: {
      form1040: {
        line1z: 212_647,
        line2b: 3623,
        line3a: 12_918,
        line3b: 15_205,
        line7: 88_977,
        line8: 413_809,
        line9: 734_261,
        line11: 734_261,
        line12: 34_116,
        line13: 82_924,
        line15: 617_221,
        line16: 138_071,
        line20: 88,
        line22: 137_983,
        line23: 4097,
        line24: 142_080,
        line25d: 20_640,
        /* Four payments of $30,500: the shares sold in May 2024 made it a dear year. */
        line26: 122_000,
        line34: 560,
        line36: 560,
      },
      schedule1: { line5: 413_809, line10: 413_809 },
      schedule2: { line12: 4097, line21: 4097 },
      schedule3: { line1: 88, line8: 88 },
      /* Line 5a: 7,623.56 withheld, 2,059.20 of SDI, 12,500 of Form 540-ES. Line 11: 5,800 and the firm's 2,100. */
      scheduleA: {
        line5a: 22_183,
        line5b: 9775,
        line5c: 412,
        line5d: 32_370,
        line5e: 10_000,
        line8a: 16_216,
        line11: 7900,
        line14: 7900,
        line17: 34_116,
      },
      scheduleD: { line7: -412, line15: 89_389, line16: 88_977 },
      form540: {
        line17: 788_892,
        line19: 769_262,
        line31: 65_106,
        line48: 21_401,
        line64: 21_401,
        line71: 7624,
        line72: 14_000,
        line97: 223,
      },
      k1s: carriedFrom2024,
    },
  },
  expected,
  lastYearCheck,
);
