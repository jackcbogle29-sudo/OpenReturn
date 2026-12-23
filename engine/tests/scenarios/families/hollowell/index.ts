import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { pay } from "../pay.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const LARKMOOR = "Larkmoor Instruments";
const INDEX_FUND = "Fernhollow 500 Index Fund";

/* Medical, dental and a health FSA, 26 times; group life insurance over $50,000 is pay (code C). */
const wade2024 = pay("lastYear", {
  gross: 245_016.88,
  pretax: 4875,
  deferred: 23_000,
  healthPlanCost: 25_918.4,
});
const wade2025 = pay("thisYear", {
  gross: 362_463.44,
  pretax: 5102.5,
  deferred: 23_500,
  healthPlanCost: 27_404.2,
});

export const hollowell = defineFamily(
  {
    name: "hollowell",
    number: 1,
    story:
      "An engineer and a nurse near Austin with two children, $435,000 of income in 2025 after a promotion and a large stock vest. They itemize for the mortgage and the property tax. Everything has arrived but the letter of the bank that holds their savings and a CD.",
    taxpayer: { first: "Wade", last: "Hollowell", dob: "03/22/1982", occupation: "Test engineer" },
    spouse: {
      first: "Imani",
      last: "Hollowell",
      dob: "11/08/1984",
      occupation: "Registered nurse",
    },
    dependents: [
      { first: "Tess", last: "Hollowell", dob: "06/14/2014", relationship: "Daughter" },
      { first: "Jonah", last: "Hollowell", dob: "01/27/2018", relationship: "Son" },
    ],
    phone: "512-555-0162",
    address: {
      street: "1180 Cedar Thimble Trail",
      city: "Round Rock",
      state: "TX",
      zip: "78665",
    },
    filingStatus: "married_filing_jointly",
    sources: [
      /*
       * Wade: 7 paydays of $7,250.00 and 19 of $7,467.50 in 2024, then 7 of
       * $7,467.50 and 19 of $8,250.00 after the promotion; a bonus each March; and
       * shares that vest four times a year. In August 2025 a grant of 1,000 more
       * vested at once. Tax on the pay by his Form W-4 (two jobs, $4,000 for the
       * children), and 22% on the bonus and the shares.
       */
      source(
        "w-2",
        "larkmoor",
        {
          lastYear: {
            ...wade2024,
            box2: 36_516.27,
            box12: [{ code: "C", amount: 402.58 }, ...(wade2024.box12 ?? [])],
            box14: [{ label: "RSU", amount: 34_262.8 }],
          },
          thisYear: {
            ...wade2025,
            box2: 62_207.34,
            box12: [{ code: "C", amount: 442.59 }, ...(wade2025.box12 ?? [])],
            box14: [{ label: "RSU", amount: 131_641.3 }],
          },
        },
        { layout: "four-up", quality: "photo" },
      ),
      /* Imani: 1,838.5 hours at $43.75 in 2024 and 1,851.25 at $45.50 in 2025, with weekend pay. */
      source(
        "w-2",
        "pecan-bend",
        {
          lastYear: {
            ...pay("lastYear", { gross: 82_646.88, pretax: 555.1, deferred: 4958.81 }),
            box2: 8810.36,
          },
          thisYear: {
            ...pay("thisYear", { gross: 86_549.88, pretax: 574.6, deferred: 5192.99 }),
            box2: 9391.27,
          },
        },
        { to: "spouse" },
      ),
      source(
        "1099-int",
        "first-prairie",
        {
          lastYear: {
            box1: 2069.36,
            accounts: [
              { accountNumber: "****4471", description: "Household Savings", box1: 1318.44 },
              { accountNumber: "****9026", description: "12-Month CD", box1: 742.15 },
              { accountNumber: "****0762", description: "Kids' Savings", box1: 8.77 },
            ],
          },
          thisYear: {
            box1: 1689.38,
            accounts: [
              { accountNumber: "****4471", description: "Household Savings", box1: 1024.36 },
              { accountNumber: "****9026", description: "12-Month CD", box1: 655.9 },
              { accountNumber: "****0762", description: "Kids' Savings", box1: 9.12 },
            ],
          },
        },
        { layout: "letter", to: "joint", late: true },
      ),
      /*
       * Harrowick keeps Wade's shares and their index funds. Larkmoor holds back a
       * part of each vest for the tax. Shares are sold soon after, so the gains are
       * small. In 2025 fund shares of 2019 and most of the August vest paid for a kitchen.
       */
      source(
        "consolidated",
        "harrowick",
        {
          lastYear: {
            dividends: { box1a: 4612.38, box1b: 3907.11, box2a: 1204.66, box7: 31.4 },
            dividendForeignCountry: "Various",
            interest: { box1: 212.07 },
            sales: [
              {
                box: "partI.boxB",
                stockPlan: "RSU",
                trade: {
                  tradeId: "larkmoor-jun-2024",
                  description: LARKMOOR,
                  quantity: 96,
                  dateAcquired: "02/20/2024",
                  dateSold: "06/12/2024",
                  proceeds: 6529.71,
                  costBasis: 5936.64,
                },
              },
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "intl-dec-2024",
                  description: "Fernhollow International Index Fund",
                  quantity: 88.207,
                  dateAcquired: "10/02/2018",
                  dateSold: "12/05/2024",
                  proceeds: 2318.07,
                  costBasis: 2544.9,
                },
              },
            ],
          },
          thisYear: {
            dividends: { box1a: 5968.15, box1b: 5043.72, box2a: 1517.92, box7: 36.18 },
            dividendForeignCountry: "Various",
            interest: { box1: 168.9 },
            sales: [
              {
                box: "partI.boxB",
                stockPlan: "RSU",
                trade: {
                  tradeId: "larkmoor-jun-2025",
                  description: LARKMOOR,
                  quantity: 97,
                  dateAcquired: "11/20/2024",
                  dateSold: "06/11/2025",
                  proceeds: 7916.92,
                  costBasis: 6940.35,
                },
              },
              {
                box: "partI.boxB",
                stockPlan: "RSU",
                trade: {
                  tradeId: "larkmoor-sep-2025",
                  description: LARKMOOR,
                  quantity: 640,
                  dateAcquired: "08/20/2025",
                  dateSold: "09/04/2025",
                  proceeds: 57_707.2,
                  costBasis: 56_544,
                },
              },
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "index-jun-2025",
                  description: INDEX_FUND,
                  quantity: 148.612,
                  dateAcquired: "05/09/2019",
                  dateSold: "06/11/2025",
                  proceeds: 21_486.33,
                  costBasis: 11_902.47,
                },
              },
            ],
          },
        },
        { layout: "columns", to: "joint" },
      ),
      /* $538,000 at 4.875% over 30 years from May 2022: $2,847.14 a month. */
      source(
        "1098",
        "cedar-gate",
        {
          both: { box3: "05/27/2022", box7SameAddress: true, box9: 1 },
          lastYear: {
            box1: 25_433.12,
            box2: 525_672.51,
            box10Other: "Property tax paid $10,946.18",
          },
          thisYear: {
            box1: 24_997.78,
            box2: 516_939.95,
            box10Other: "Property tax paid $11,262.07",
          },
        },
        { to: "joint" },
      ),
    ],
    answers: [
      ["medical", "medical.expenses_total", 3184.55],
      /*
       * The 2025 table for Texas, four people, $300,000 or more: $2,167, and 2/6.25 of it for
       * Round Rock's 2% (irs-1040sa-inst-2025::sec::total-itemized-deductions::b24).
       */
      ["state_local_tax", "state_local_tax.general_sales_tax", 2860.44],
      ["state_local_tax", "state_local_tax.real_estate", 11_262.07],
      ["state_local_tax", "state_local_tax.personal_property", 0],
      ["charitable", "charitable.cash", 4725],
      ["charitable", "charitable.noncash", 415],
      ["charitable", "charitable.carryover", 0],
      ["charitable", "charitable.all_to_fifty_percent_organizations", true],
      ["foreign", "foreign_tax_credit.some_tax_not_creditable", false],
      ["state_local_tax", "state_local_tax.allocable_to_investment_income", 0],
    ],
    decisions: {
      "decisions.itemize_vs_standard": "itemized",
      "decisions.itemized.elect_general_sales_tax": true,
    },
    lastYear: {
      form1040: {
        line1z: 294_275,
        line2b: 2281,
        line3a: 3907,
        line3b: 4612,
        line7: 1571,
        line9: 302_739,
        line11: 302_739,
        line12: 39_963,
        line15: 262_776,
        line16: 48_712,
        line19: 4000,
        line20: 31,
        line22: 44_681,
        line23: 972,
        line24: 45_653,
        line25d: 45_689,
        line34: 36,
      },
      schedule2: { line11: 650, line12: 322, line21: 972 },
      schedule3: { line1: 31, line8: 31 },
      /* The property tax alone is over the limit of $10,000, so no sales tax is claimed. */
      scheduleA: {
        line5b: 10_946,
        line5d: 10_946,
        line5e: 10_000,
        line8a: 25_433,
        line11: 4150,
        line12: 380,
        line14: 4530,
        line17: 39_963,
      },
      scheduleD: { line7: 593, line15: 978, line16: 1571 },
      packet: {
        lines: {
          schedule8812: {
            line4: 2,
            line5: 4000,
            line9: 400_000,
            line10: 0,
            line11: 0,
            line13: 48_681,
            line14: 4000,
            line27: 0,
          },
          form8959: { line5: 250_000, line7: 650, line21: 4672 },
          form8960: { line5a: 1571, line14: 250_000, line16: 8464, line17: 322 },
        },
      },
    },
  },
  expected,
  lastYearCheck,
);
