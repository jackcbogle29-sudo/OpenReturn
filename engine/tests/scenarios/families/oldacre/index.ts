import { defineFamily } from "../defineFamily.js";
import { source } from "../family.js";
import { ownIssuer } from "../issuers.js";
import { expected } from "./expected.js";
import { lastYearCheck } from "./lastYear.js";

const EQUITY_FUND = "Tidewrack Equity Income Fund";
const BOND_FUND = "Tidewrack Short Bond Fund";
const STOCK = "Plumbline Tools common";
const NOTE = "U.S. Treasury Note 4.125%";
const SWEEP = "Cash sweep";

/* The 2025 payments of one kind from one holding: "01/31": 84.22. */
const paid = <Kind extends string>(
  description: string,
  kind: Kind,
  payments: Record<string, number>,
) =>
  Object.entries(payments).map(([day, amount]) => ({
    date: `${day}/2025`,
    description,
    kind,
    amount,
  }));

const PENSION_PLAN = ownIssuer(4, 1, {
  id: "norringham-plan",
  name: "Norringham Aerospace Retirement Plan",
  street: "6100 Plover Field Road",
  city: "Seattle",
  state: "WA",
  zip: "98108",
  phone: "206-555-0181",
});

export const oldacre = defineFamily(
  {
    name: "oldacre",
    number: 4,
    story:
      "A retired couple in Tacoma, 74 and 72, with a pension, Social Security, his IRA and three brokerage accounts. Their adviser changed firms in May 2025 and the joint account followed. The old broker's form is not in, nor is the one for his IRA, and a second account at the credit union has none.",
    taxpayer: { first: "Warren", last: "Oldacre", dob: "02/19/1951", occupation: "Retired" },
    spouse: { first: "Lorna", last: "Oldacre", dob: "10/03/1953", occupation: "Retired" },
    phone: "253-555-0163",
    address: {
      street: "2916 North Alder Lantern Street",
      apt: "Unit 3",
      city: "Tacoma",
      state: "WA",
      zip: "98407",
    },
    filingStatus: "married_filing_jointly",
    sources: [
      /* $4,182.55 a month for life, with no yearly increase. Tax by his Form W-4P and $150 more. */
      source(
        "1099-r",
        PENSION_PLAN,
        {
          both: { box1: 50_190.6, box2a: 50_190.6, box7: "7", box7IraSepSimple: false },
          lastYear: { box4: 5402.88 },
          thisYear: { box4: 5293.92 },
        },
        { layout: "irs", quality: "fuzzy" },
      ),
      /*
       * His IRA: the yearly withdrawal that the law requires from age 73, taken in
       * December. $486,310.42 over 26.5 for 2024, $512,476.88 over 25.5 for 2025.
       */
      source(
        "1099-r",
        "ashlarton",
        {
          both: {
            box2b: { taxableAmountNotDetermined: true },
            box7: "7",
            box7IraSepSimple: true,
          },
          lastYear: { box1: 18_351.34, box2a: 18_351.34, box4: 2752.7 },
          thisYear: { box1: 20_097.13, box2a: 20_097.13, box4: 3014.57 },
        },
        { layout: "custodian", late: true },
      ),
      /* $2,874.00 a month in 2024 and $2,945.80 in 2025 (2.5% more); 10% withheld. */
      source(
        "ssa-1099",
        "ssa",
        {
          lastYear: { box3: 34_488, box4: 0, box5: 34_488, box6: 3448.8 },
          thisYear: { box3: 35_349.6, box4: 0, box5: 35_349.6, box6: 3534.96 },
        },
        { id: "warren" },
      ),
      /* $1,716.00 a month, then $1,758.90. */
      source(
        "ssa-1099",
        "ssa",
        {
          lastYear: { box3: 20_592, box4: 0, box5: 20_592, box6: 0 },
          thisYear: { box3: 21_106.8, box4: 0, box5: 21_106.8, box6: 0 },
        },
        { id: "lorna", to: "spouse" },
      ),
      source(
        "1099-int",
        "mossgate",
        {
          lastYear: {
            box1: 486.32,
            accounts: [
              { accountNumber: "****2218", description: "Regular Share Savings", box1: 470.21 },
              { accountNumber: "****2226", description: "Dividend Checking", box1: 16.11 },
            ],
          },
          thisYear: {
            box1: 402.17,
            accounts: [
              { accountNumber: "****2218", description: "Regular Share Savings", box1: 388.06 },
              { accountNumber: "****2226", description: "Dividend Checking", box1: 14.11 },
            ],
          },
        },
        { layout: "letter", to: "joint", printedAs: { thisYear: "MOSSGATE CU" } },
      ),
      /* Lorna's own membership: $51,000 for 15 months, matured on December 30, 2024. */
      source(
        "1099-int",
        "mossgate",
        {
          lastYear: {
            box1: 2418.6,
            accounts: [
              { accountNumber: "****7730", description: "15-Month Certificate", box1: 2418.6 },
            ],
          },
        },
        { id: "mossgate-certificate", layout: "letter", to: "spouse" },
      ),
      source(
        "1099-int",
        "alderstone",
        { lastYear: { box1: 1246.08 }, thisYear: { box1: 968.54 } },
        { layout: "irs", to: "joint", printedAs: { lastYear: "ALDERSTONE NATIONAL BANK, N.A." } },
      ),
      /* Lorna's account, from her mother. */
      source(
        "consolidated",
        "harrowick",
        {
          lastYear: {
            dividends: { box1a: 3864.21, box1b: 3512.9, box2a: 940.33 },
            interest: { box1: 23.71 },
          },
          thisYear: {
            dividends: { box1a: 4018.77, box1b: 3655.14, box2a: 1126.48 },
            interest: { box1: 19.02 },
          },
        },
        {
          layout: "columns",
          to: "spouse",
          printedAs: { lastYear: "Harrowick Brokerage LLC", thisYear: "HARROWICK" },
        },
      ),
      /*
       * The joint account until May 16, 2025. It held $40,000 of a Treasury note,
       * which pays $825 each February and August.
       */
      source(
        "consolidated",
        "vellacott",
        {
          lastYear: {
            dividends: { box1a: 7304.61, box1b: 5429, box2a: 1630.55 },
            interest: { box1: 318.44, box3: 1650 },
            sales: [
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "equity-oct-2024",
                  description: EQUITY_FUND,
                  quantity: 118.42,
                  dateAcquired: "04/17/2013",
                  dateSold: "10/09/2024",
                  proceeds: 7204.67,
                  costBasis: 4411.15,
                },
              },
            ],
          },
          thisYear: {
            dividends: { box1a: 1903.26, box1b: 1307.54 },
            dividendPayments: [
              ...paid(BOND_FUND, "nonqualified", {
                "01/31": 84.22,
                "02/28": 83.1,
                "03/31": 85.47,
                "04/30": 89.34,
              }),
              ...paid(EQUITY_FUND, "qualified", { "03/21": 1189.54 }),
              ...paid(EQUITY_FUND, "nonqualified", { "03/21": 253.59 }),
              ...paid(STOCK, "qualified", { "03/14": 118 }),
            ],
            interest: { box1: 71.09, box3: 825 },
            interestPayments: [
              ...paid(SWEEP, "interest", {
                "01/31": 17.22,
                "02/28": 15.9,
                "03/31": 17.66,
                "04/30": 14.02,
                "05/16": 6.29,
              }),
              ...paid(NOTE, "treasury", { "02/18": 825 }),
            ],
          },
        },
        { layout: "columns", to: "joint", late: true },
      ),
      /* The same account from May 19, 2025. The shares and their cost came along. */
      source(
        "consolidated",
        "stonequay",
        {
          thisYear: {
            dividends: { box1a: 5738.65, box1b: 4325.15, box2a: 1744.1 },
            dividendPayments: [
              ...paid(BOND_FUND, "nonqualified", {
                "05/30": 86.05,
                "06/30": 87.72,
                "07/31": 88.3,
                "08/29": 86.91,
                "09/30": 84.66,
                "10/31": 83.79,
                "11/28": 56.87,
                "12/31": 41.69,
              }),
              ...paid(EQUITY_FUND, "qualified", {
                "06/20": 1204.36,
                "09/19": 1217.83,
                "12/19": 1643.36,
              }),
              ...paid(EQUITY_FUND, "nonqualified", {
                "06/20": 261.9,
                "09/19": 258.47,
                "12/19": 277.14,
              }),
              ...paid(EQUITY_FUND, "capitalGain", { "12/19": 1744.1 }),
              ...paid(STOCK, "qualified", { "06/13": 118, "09/12": 118, "12/12": 23.6 }),
            ],
            interest: { box1: 102.36, box3: 825 },
            interestPayments: [
              ...paid(SWEEP, "interest", {
                "05/30": 3.11,
                "06/30": 9.84,
                "07/31": 10.02,
                "08/29": 12.37,
                "09/30": 12.9,
                "10/31": 13.44,
                "11/28": 17.96,
                "12/31": 22.72,
              }),
              ...paid(NOTE, "treasury", { "08/15": 825 }),
            ],
            sales: [
              {
                box: "partII.boxE",
                trade: {
                  tradeId: "plumbline-nov-2025",
                  description: STOCK,
                  quantity: 160,
                  dateAcquired: "06/11/1998",
                  dateSold: "11/12/2025",
                  proceeds: 12_694.11,
                  costBasis: 2730,
                },
              },
              {
                box: "partII.boxD",
                trade: {
                  tradeId: "bond-nov-2025",
                  description: BOND_FUND,
                  quantity: 1012.66,
                  dateAcquired: "09/22/2020",
                  dateSold: "11/12/2025",
                  proceeds: 9812.68,
                  costBasis: 10_207.61,
                },
              },
            ],
          },
        },
        { layout: "columns", to: "joint" },
      ),
    ],
    answers: [],
    /* Every contribution to his IRA was deducted, so all that comes out is taxed. */
    decisions: { "decisions.scope.must_file_8606": false },
    lastYear: {
      form1040: {
        line2b: 6143,
        line3a: 8942,
        line3b: 11_169,
        line4b: 18_351,
        line5b: 50_191,
        line6a: 55_080,
        line6b: 46_818,
        line7: 5365,
        line9: 138_037,
        line11: 138_037,
        line12: 32_300,
        line15: 105_737,
        line16: 12_260,
        line22: 12_260,
        line24: 12_260,
        line25d: 11_604,
        line37: 656,
      },
      scheduleD: { line15: 5365, line16: 5365 },
      packet: {},
    },
  },
  expected,
  lastYearCheck,
);
