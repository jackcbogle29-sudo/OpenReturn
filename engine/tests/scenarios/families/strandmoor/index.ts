import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { ownIssuer } from "../issuers.js";
import { pay } from "../pay.js";
import { brokerage } from "./brokerage.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";
import { carWashes, CONDO, condoMortgage, passiveAnswers } from "./passive.js";

const MEDICAL_GROUP = ownIssuer(8, 1, {
  id: "vetchling-bay",
  name: "Vetchling Bay Medical Group",
  street: "4400 Linnet Pier Boulevard",
  city: "Long Beach",
  state: "CA",
  zip: "90806",
  phone: "562-555-0191",
});

const ENGINEERS = ownIssuer(8, 2, {
  id: "brockspan",
  name: "Brockspan Engineers Inc.",
  spellings: ["BROCKSPAN ENGINEERS, INC."],
  street: "880 Trestle Finch Street, Suite 600",
  city: "Los Angeles",
  state: "CA",
  zip: "90017",
  phone: "213-555-0193",
});

/* His pay stub's totals: the dental and vision plans are in no wage box. */
const beforeDental = (grossPay: number) => ({
  grossPay,
  less: [
    {
      label: "Dental and vision",
      amount: 444,
      boxes: ["box1", "box3", "box5", "box16"] as ["box1", "box3", "box5", "box16"],
    },
  ],
});

const ONLINE_BANK = ownIssuer(8, 4, {
  id: "kittiwake",
  name: "Kittiwake Online Bank",
  street: "300 Puffin Ledger Way",
  city: "Wilmington",
  state: "DE",
  zip: "19801",
  phone: "302-555-0194",
});

export const strandmoor = defineFamily(
  {
    name: "strandmoor",
    number: 8,
    story:
      "A pharmacist and a bridge engineer in Long Beach with two teenagers, a condo that they let when they moved out in 2019 and a small share of a college friend's car washes. In May 2024 they sold shares, with a gain of $90,000, to build a room over the garage; in 2025 they sold nothing. Two raises, less interest at the old bank, a new online account, four payers whose names are spelled another way, no more heat pump credit, no clothes given away, a daughter of 17: nearly every number moved, every form is in, and nothing is worth a question.",
    taxpayer: {
      first: "Imogen",
      last: "Strandmoor",
      dob: "10/02/1978",
      occupation: "Pharmacy director",
    },
    spouse: {
      first: "Rafael",
      last: "Strandmoor",
      dob: "06/17/1976",
      occupation: "Bridge engineer",
    },
    dependents: [
      { first: "Elodie", last: "Strandmoor", dob: "03/19/2008", relationship: "Daughter" },
      { first: "Casper", last: "Strandmoor", dob: "08/02/2012", relationship: "Son" },
    ],
    phone: "562-555-0190",
    address: {
      street: "6114 Bracken Gull Street",
      city: "Long Beach",
      state: "CA",
      zip: "90808",
      county: "Los Angeles",
    },
    filingStatus: "married_filing_jointly",
    sources: [
      /*
       * Both have the box for two jobs on Form W-4, and a Form DE 4 with $30,000 and $24,000 of
       * estimated deductions; 22% and 10.23% of a bonus are withheld.
       * Imogen: 26 paydays of $10,585.00 and a bonus of $24,500, then $11,114.25 and $31,000.
       * After the balance due of April 2025 her Form W-4 adds $200 to each of 17 paydays.
       */
      source(
        "w-2",
        MEDICAL_GROUP,
        {
          lastYear: {
            ...pay("lastYear", {
              gross: 299_710,
              pretax: 5512,
              deferred: 23_000,
              healthPlanCost: 28_416,
              state: "CA",
            }),
            box2: 57_347.88,
            box17: 20_444.01,
          },
          thisYear: {
            ...pay("thisYear", {
              gross: 319_970.5,
              pretax: 5824,
              deferred: 23_500,
              healthPlanCost: 30_121.2,
              state: "CA",
            }),
            box2: 65_569.84,
            box17: 22_294.04,
          },
        },
        { layout: "four-up", quality: "photo" },
      ),
      /*
       * Rafael: 24 paydays of $8,960.00 and a bonus of $12,000, then $9,273.60 and $14,500. Dental
       * and vision are $18.50 a payday, and 8% of it all goes to the 401(k).
       */
      source(
        "w-2",
        ENGINEERS,
        {
          lastYear: {
            ...pay("lastYear", {
              gross: 227_040,
              pretax: 444,
              deferred: 18_163.2,
              state: "CA",
            }),
            box2: 39_341.52,
            box17: 14_637.07,
            earnings: beforeDental(227_040),
          },
          thisYear: {
            ...pay("thisYear", {
              gross: 237_066.4,
              pretax: 444,
              deferred: 18_965.36,
              state: "CA",
            }),
            box2: 41_217.92,
            box17: 15_440.92,
            earnings: beforeDental(237_066.4),
          },
        },
        { layout: "stacked", to: "spouse", printedAs: { thisYear: "BROCKSPAN ENGINEERS, INC." } },
      ),
      /* The money market pays 3.00% in both years. */
      source(
        "1099-int",
        "alderstone",
        {
          lastYear: {
            box1: 5918.46,
            accounts: [
              { accountNumber: "****7730", description: "Premium Money Market", box1: 5904.35 },
              { accountNumber: "****2214", description: "Interest Checking", box1: 14.11 },
            ],
          },
          thisYear: {
            box1: 5012.86,
            accounts: [
              { accountNumber: "****7730", description: "Premium Money Market", box1: 5001.38 },
              { accountNumber: "****2214", description: "Interest Checking", box1: 11.48 },
            ],
          },
        },
        {
          layout: "letter",
          to: "joint",
          printedAs: { lastYear: "ALDERSTONE NATIONAL BANK, N.A." },
        },
      ),
      /* $48,000 moved here in May 2025, for the better rate. */
      source("1099-int", ONLINE_BANK, { thisYear: { box1: 1312.4 } }, { to: "joint" }),
      /* The children's savings account of long ago, closed in January 2025. */
      source("1099-int", "mossgate", { lastYear: { box1: 14.87 } }, { to: "joint" }),
      brokerage,
      carWashes,
      /*
       * The home, bought in June 2019: $664,000 at 2.875% over 30 years from January 2021, which
       * replaced the first loan and took no cash out. $2,754.89 a month.
       */
      source(
        "1098",
        "winterbourne",
        {
          both: { box3: "01/22/2021", box7SameAddress: true },
          lastYear: {
            box1: 17_704.73,
            box2: 622_816.76,
            account: {
              propertyTax: 11_394.23,
              escrow: {
                beginning: 3912.4,
                deposits: 13_776,
                payments: [
                  {
                    date: "04/05/2024",
                    paidTo: "County tax collector",
                    kind: "property tax",
                    amount: 5640.71,
                  },
                  {
                    date: "08/13/2024",
                    paidTo: "Ridgelark Home Insurance",
                    kind: "insurance",
                    amount: 2318,
                  },
                  {
                    date: "12/05/2024",
                    paidTo: "County tax collector",
                    kind: "property tax",
                    amount: 5753.52,
                  },
                ],
                ending: 3976.17,
              },
              principal: { beginning: 622_816.76, paid: 15_353.95, ending: 607_462.81 },
            },
          },
          thisYear: {
            box1: 17_257.44,
            box2: 607_462.81,
            account: {
              propertyTax: 11_622.11,
              escrow: {
                beginning: 3976.17,
                deposits: 14_112,
                payments: [
                  {
                    date: "04/04/2025",
                    paidTo: "County tax collector",
                    kind: "property tax",
                    amount: 5753.52,
                  },
                  {
                    date: "08/12/2025",
                    paidTo: "Ridgelark Home Insurance",
                    kind: "insurance",
                    amount: 2604,
                  },
                  {
                    date: "12/04/2025",
                    paidTo: "County tax collector",
                    kind: "property tax",
                    amount: 5868.59,
                  },
                ],
                ending: 3862.06,
              },
              principal: { beginning: 607_462.81, paid: 15_801.24, ending: 591_661.57 },
            },
          },
        },
        { layout: "servicer", to: "joint", quality: "hard-photo" },
      ),
      condoMortgage,
    ],
    answers: [
      ...passiveAnswers,
      ["health_coverage", "health_coverage.full_year_mec", true],
      ["use_tax", "use_tax.owed_amount", 94],
      ["foreign", "foreign_tax_credit.some_tax_not_creditable", false],
      ["medical", "medical.expenses_total", 3480.15],
      /* $11,622.11 from escrow, and a supplemental bill of $1,083.90 for the new room, paid in October. */
      ["state_local_tax", "state_local_tax.real_estate", 12_706.01],
      ["state_local_tax", "state_local_tax.personal_property", 611],
      ["state_local_tax", "state_local_tax.estimated_payments", 0],
      ["state_local_tax", "state_local_tax.prior_year_balance_paid", 11_084],
      ["state_local_tax", "state_local_tax.allocable_to_investment_income", 0],
      ["charitable", "charitable.cash", 5350],
      ["charitable", "charitable.noncash", 0],
      ["charitable", "charitable.carryover", 0],
      ["charitable", "charitable.all_to_fifty_percent_organizations", true],
      ["misc_deductions", "misc_deductions.investment_fees", 0],
    ],
    decisions: {
      "decisions.itemize_vs_standard": "itemized",
      /* "Losses (including prior year unallowed losses)" file FTB 3801, and there are none (ca-3801-inst-2025::sec::b-who-must-file::b01). */
      "decisions.scope.must_file_3801": false,
    },
    lastYear: {
      copiesInPacket: true,
      /*
       * The tax on the gain was paid in April 2025: the withholding was over 110% of the tax of
       * 2023, so no estimated payment was due and there was no penalty.
       */
      form1040: {
        line1z: 479_631,
        line2b: 7690,
        line3a: 19_870,
        line3b: 24_319,
        line7: 92_102,
        line8: 1014,
        line9: 604_756,
        line11: 604_756,
        line12: 34_305,
        line13: 583,
        line15: 569_868,
        line16: 118_696,
        line20: 2071,
        line22: 116_625,
        line23: 7192,
        line24: 123_817,
        line25d: 97_776,
        line37: 26_041,
      },
      schedule1: { line5: 1014, line10: 1014 },
      schedule2: { line11: 2437, line12: 4755, line21: 7192 },
      /* The foreign tax, and $2,000 for the heat pump of that spring (Form 5695). */
      schedule3: { line1: 71, line8: 2071 },
      scheduleA: {
        line5a: 40_810,
        line5b: 11_394,
        line5c: 648,
        line5d: 52_852,
        line5e: 10_000,
        line8a: 17_705,
        line11: 6180,
        line12: 420,
        line14: 6600,
        line17: 34_305,
      },
      scheduleD: { line7: -628, line15: 92_730, line16: 92_102 },
      form540: {
        line17: 604_053,
        line19: 574_608,
        line31: 46_523,
        line48: 46_165,
        line64: 46_165,
        line71: 35_081,
        line100: 11_084,
      },
      rentals: [
        {
          description: CONDO,
          address: CONDO,
          propertyType: "single_family",
          priorYearDepreciation: 6767,
          caPriorYearDepreciation: 6767,
        },
      ],
      k1s: { "suds-harrow": { owner: "spouse", endingBasis: 101_730 } },
    },
  },
  expected,
  lastYearCheck,
);
