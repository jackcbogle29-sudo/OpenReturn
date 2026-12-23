import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { pay } from "../pay.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

/* 24 paydays of $9,295.00, a bonus of 13.2%, and the shares that vested in May and November. */
const renata2025 = pay("thisYear", {
  gross: 328_741.36,
  pretax: 4446,
  deferred: 23_500,
  healthPlanCost: 27_144,
  state: "CA",
});
/*
 * The pay in the two stock plan lots sold in June 2025, 3,782.80 and 1,103.40. The
 * lot of February 2025: 140 shares worth $102.16, bought at $75.14. The lot of August
 * 2022, held for more than two years from the grant: 15% of $61.30, the price at the
 * grant, for 120 shares. It is in box 1, and in no Social Security, Medicare or SDI wages.
 */
const STOCK_PLAN_PAY = 4886.2;

export const castellmare = defineFamily(
  {
    name: "castellmare",
    number: 2,
    story:
      "Two software salaries in Fremont, California, with shares that vest, a stock purchase plan and a mortgage refinanced in September 2025. One spouse's W-2 and the old lender's Form 1098 have not come, and the couple says that no loss was carried over, though they sold two bad investments in 2024. Their 2024 state refund is not income: the $10,000 limit had cut the tax they deducted.",
    taxpayer: {
      first: "Renata",
      last: "Castellmare",
      dob: "02/27/1984",
      occupation: "Software engineer",
    },
    spouse: {
      first: "Anselm",
      last: "Castellmare",
      dob: "11/06/1982",
      occupation: "Product designer",
    },
    phone: "510-555-0178",
    address: {
      street: "4176 Quince Harrow Terrace",
      city: "Fremont",
      state: "CA",
      zip: "94536",
      county: "Alameda",
    },
    filingStatus: "married_filing_jointly",
    sources: [
      /*
       * Bonus and shares: 22% federal and 10.23% California withheld. The rest by a
       * Form W-4 with the box for two jobs, and a Form DE 4 with $60,000 of
       * estimated deductions.
       */
      source(
        "w-2",
        "quillstone",
        {
          lastYear: {
            ...pay("lastYear", {
              gross: 301_630.9,
              pretax: 4212,
              deferred: 23_000,
              healthPlanCost: 25_908,
              state: "CA",
            }),
            box2: 53_656.42,
            box17: 17_583.02,
          },
          thisYear: {
            ...renata2025,
            box1: renata2025.box1 + STOCK_PLAN_PAY,
            box2: 59_324.66,
            box14: [
              ...(renata2025.box14 ?? []),
              { label: "RSU", amount: 76_214.8 },
              { label: "ESPP", amount: STOCK_PLAN_PAY },
            ],
            box16: renata2025.box1 + STOCK_PLAN_PAY,
            box17: 20_263.22,
            earnings: {
              grossPay: 328_741.36,
              plus: [
                {
                  label: "Stock purchase plan income",
                  amount: STOCK_PLAN_PAY,
                  boxes: ["box1", "box16"],
                },
              ],
              less: [
                {
                  label: "Medical, dental and vision",
                  amount: 4446,
                  boxes: ["box1", "box3", "box5", "box16"],
                },
              ],
            },
          },
        },
        { layout: "stacked", quality: "hard-photo" },
      ),
      /* 24 paydays of $10,075.00, then of $10,377.25, and a bonus. */
      source(
        "w-2",
        "tarnbrook",
        {
          lastYear: {
            ...pay("lastYear", { gross: 278_070, pretax: 1248, deferred: 23_000, state: "CA" }),
            box2: 50_610.54,
            box17: 21_613.95,
          },
          thisYear: {
            ...pay("thisYear", { gross: 280_185.75, pretax: 1326, deferred: 23_500, state: "CA" }),
            box2: 50_864.94,
            box17: 21_753.16,
          },
        },
        { layout: "stacked", to: "spouse", late: true },
      ),
      source(
        "1099-int",
        "alderstone",
        {
          lastYear: { box1: 1212.48 },
          thisYear: {
            box1: 931.06,
            accounts: [
              { accountNumber: "****4471", description: "Online Savings", box1: 922.03 },
              { accountNumber: "****0926", description: "Everyday Checking", box1: 9.03 },
            ],
          },
        },
        {
          layout: "letter",
          to: "joint",
          printedAs: { lastYear: "ALDERSTONE NATIONAL BANK, N.A." },
        },
      ),
      source(
        "consolidated",
        "vellacott",
        {
          /* Long-term loss 22,342 after the gain distributions, short-term gain 1,312. */
          lastYear: {
            dividends: { box1a: 5947.71, box1b: 4688.15, box2a: 1066.3, box7: 84.17 },
            interest: { box1: 131.27 },
            sales: [
              {
                box: "partI.boxA",
                trade: {
                  tradeId: "brindlewick-2024",
                  description: "55 sh Brindlewick Networks",
                  quantity: 55,
                  dateAcquired: "02/12/2024",
                  dateSold: "08/19/2024",
                  proceeds: 6204.45,
                  costBasis: 4892.3,
                },
              },
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "hollowmere-2024",
                  description: "410 sh Hollowmere Robotics",
                  quantity: 410,
                  dateAcquired: "06/15/2021",
                  dateSold: "10/21/2024",
                  proceeds: 9118.35,
                  costBasis: 30_996.45,
                },
              },
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "ternlark-2024",
                  description: "95 sh Ternlark Cloud Fund",
                  quantity: 95,
                  dateAcquired: "11/08/2021",
                  dateSold: "10/21/2024",
                  proceeds: 7215.15,
                  costBasis: 8745.05,
                },
              },
            ],
          },
          thisYear: {
            dividends: { box1a: 6318.44, box1b: 5102.8, box2a: 1420.16, box7: 91.36 },
            dividendForeignCountry: "VARIOUS",
            dividendPayments: [
              {
                date: "03/28/2025",
                description: "Marlpit Total Market Fund",
                kind: "qualified",
                amount: 1204.3,
              },
              {
                date: "06/27/2025",
                description: "Marlpit Total Market Fund",
                kind: "qualified",
                amount: 1262.75,
              },
              {
                date: "09/26/2025",
                description: "Marlpit Total Market Fund",
                kind: "qualified",
                amount: 1288.1,
              },
              {
                date: "12/19/2025",
                description: "Fallowmere World Stock Fund",
                kind: "qualified",
                amount: 1347.65,
              },
              {
                date: "06/27/2025",
                description: "Oxlip Short Bond Fund",
                kind: "nonqualified",
                amount: 512.24,
              },
              {
                date: "12/19/2025",
                description: "Oxlip Short Bond Fund",
                kind: "nonqualified",
                amount: 703.4,
              },
              {
                date: "12/19/2025",
                description: "Fallowmere World Stock Fund",
                kind: "capitalGain",
                amount: 1420.16,
              },
              {
                date: "12/19/2025",
                description: "Fallowmere World Stock Fund",
                kind: "foreignTax",
                amount: 91.36,
              },
            ],
            interest: { box1: 148.02 },
            sales: [
              {
                box: "partI.boxA",
                stockPlan: "ESPP",
                trade: {
                  tradeId: "espp-2025-02",
                  description: "140 sh Quillstone Systems",
                  quantity: 140,
                  dateAcquired: "02/14/2025",
                  dateSold: "06/11/2025",
                  proceeds: 14_562.8,
                  costBasis: 10_519.6,
                  adjustmentCode: "B",
                  adjustmentAmount: -3782.8,
                },
              },
              {
                box: "partI.boxB",
                stockPlan: "RSU",
                trade: {
                  tradeId: "rsu-2025-05",
                  description: "210 sh Quillstone Systems",
                  quantity: 210,
                  dateAcquired: "05/20/2025",
                  dateSold: "06/11/2025",
                  proceeds: 21_844.2,
                  costBasis: 20_972.7,
                },
              },
              {
                box: "partII.boxD",
                stockPlan: "ESPP",
                trade: {
                  tradeId: "espp-2022-08",
                  description: "120 sh Quillstone Systems",
                  quantity: 120,
                  dateAcquired: "08/15/2022",
                  dateSold: "06/11/2025",
                  proceeds: 12_482.4,
                  costBasis: 5898,
                  adjustmentCode: "B",
                  adjustmentAmount: -1103.4,
                },
              },
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "marlpit-2025",
                  description: "88 sh Marlpit Total Market Fund",
                  quantity: 88,
                  dateAcquired: "04/12/2019",
                  dateSold: "03/04/2025",
                  proceeds: 11_306.24,
                  costBasis: 6148.19,
                },
              },
            ],
          },
        },
        { layout: "ledger", to: "joint", printedAs: { thisYear: "VELLACOTT" } },
      ),
      /*
       * $744,000 at 7.375% for 30 years: $5,138.62 a month from January 2024. Paid
       * off on September 17, 2025, with 16 days of interest. It comes first, so the
       * app has its balance and date: the new loan took its place and is smaller.
       */
      source(
        "1098",
        "cedar-gate",
        {
          both: { box3: "11/17/2023", box7SameAddress: true },
          lastYear: {
            box1: 54_635.6,
            box2: 744_000,
            account: {
              propertyTax: 14_861,
              escrow: {
                beginning: 6180.24,
                deposits: 17_797.8,
                payments: [
                  {
                    date: "04/05/2024",
                    paidTo: "County tax collector",
                    kind: "property tax",
                    amount: 7252.58,
                  },
                  {
                    date: "11/04/2024",
                    paidTo: "Ridgelark Home Insurance",
                    kind: "insurance",
                    amount: 2893,
                  },
                  {
                    date: "12/03/2024",
                    paidTo: "County tax collector",
                    kind: "property tax",
                    amount: 7608.42,
                  },
                ],
                ending: 6224.04,
              },
              principal: { beginning: 744_000, paid: 7027.84, ending: 736_972.16 },
            },
          },
          thisYear: {
            box1: 42_991.38,
            box2: 736_972.16,
            box10Other: "Real estate taxes paid 04/04/2025: $7,608.42",
          },
        },
        { layout: "servicer", to: "joint", late: true, quality: "scan" },
      ),
      /* $729,500 at 6.125%: 14 days of interest at closing, then the payments of November and December. */
      source(
        "1098",
        "winterbourne",
        {
          thisYear: {
            box1: 9157.24,
            box2: 729_500,
            box3: "09/17/2025",
            box7SameAddress: true,
            account: {
              propertyTax: 7771.55,
              escrow: {
                beginning: 0,
                deposits: 9548.98,
                payments: [
                  {
                    date: "12/02/2025",
                    paidTo: "County tax collector",
                    kind: "property tax",
                    amount: 7771.55,
                  },
                ],
                ending: 1777.43,
              },
              principal: { beginning: 729_500, paid: 1421.68, ending: 728_078.32 },
            },
          },
        },
        { layout: "servicer", to: "joint", quality: "scan" },
      ),
    ],
    answers: [
      ["health_coverage", "health_coverage.full_year_mec", true],
      ["use_tax", "use_tax.owed_amount", 118],
      ["foreign", "foreign_tax_credit.some_tax_not_creditable", false],
      /* The two installments: $7,608.42 from the old escrow account, $7,771.55 from the new one. */
      ["state_local_tax", "state_local_tax.real_estate", 15_379.97],
      ["state_local_tax", "state_local_tax.personal_property", 386],
      ["state_local_tax", "state_local_tax.estimated_payments", 0],
      ["state_local_tax", "state_local_tax.prior_year_balance_paid", 0],
      ["state_local_tax", "state_local_tax.allocable_to_investment_income", 0],
      ["charitable", "charitable.cash", 5900],
      ["charitable", "charitable.noncash", 0],
      ["charitable", "charitable.carryover", 0],
      ["charitable", "charitable.all_to_fifty_percent_organizations", true],
      ["medical", "medical.expenses_total", 2310],
      ["misc_deductions", "misc_deductions.investment_fees", 0],
      /* "Nothing was carried over." The 2024 return says otherwise: lastYear.ts. */
      ["capital_gains", "capital_gains.long_term_loss_carryover", 0],
    ],
    answersWhenAsked: [["capital_gains", "capital_gains.long_term_loss_carryover", 18_030]],
    decisions: { "decisions.itemize_vs_standard": "itemized" },
    lastYear: {
      form1040: {
        line1z: 528_241,
        line2b: 1344,
        line3a: 4688,
        line3b: 5948,
        line7: -3000,
        line9: 532_533,
        line11: 532_533,
        line12: 70_401,
        line15: 462_132,
        line16: 102_458,
        line20: 84,
        line22: 102_374,
        line23: 3081,
        line24: 105_455,
        line25d: 105_836,
        line34: 381,
      },
      schedule2: { line11: 2918, line12: 163, line21: 3081 },
      schedule3: { line1: 84, line8: 84 },
      scheduleA: {
        line5a: 45_514,
        line5b: 14_861,
        line5c: 412,
        line5d: 60_787,
        line5e: 10_000,
        line8a: 54_636,
        line11: 5350,
        line12: 415,
        line14: 5765,
        line17: 70_401,
      },
      /* To 2025: 22,342 less the short-term gain of 1,312 and the 3,000 deducted, 18,030 of long-term loss. */
      scheduleD: { line7: 1312, line15: -22_342, line16: -21_030, line21: -3000 },
      form540: {
        line17: 532_533,
        line19: 459_428,
        line31: 35_812,
        line48: 35_730,
        line64: 35_730,
        line71: 39_197,
        line97: 3467,
      },
    },
  },
  expected,
  lastYearCheck,
);
