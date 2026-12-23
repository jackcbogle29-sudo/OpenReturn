/* The brokerage account. It holds the shares of the employer that vest, and a few funds. */

import type { DividendKind, InterestKind } from "../../documents/consolidated1099.js";
import { source } from "../family.js";

const QUARTERS_2024 = ["03/22/2024", "06/21/2024", "09/20/2024", "12/20/2024"];
const QUARTERS_2025 = ["03/21/2025", "06/20/2025", "09/19/2025", "12/19/2025"];

const paid = <Kind extends DividendKind | InterestKind>(
  description: string,
  kind: Kind,
  dates: string[],
  amounts: number[],
) => amounts.map((amount, index) => ({ date: dates[index] ?? "", description, kind, amount }));

const HALVERGATE = "Halvergate Logistics Corp.";
const EQUITY = "Wrenport Global Equity ETF";
const BONDS = "Cobbstone Core Bond ETF";
const REALTY = "Larch Harbor REIT Index Fund";
const MUNI = "Quayside Intermediate Muni Fund";
const SWEEP = "Cash sweep";
const NOTE = "U.S. Treasury Note 4.25% 11/15/2027";

export const brokerage = source(
  "consolidated",
  "harrowick",
  {
    lastYear: {
      dividends: {
        box1a: 10_238.77,
        box1b: 8011.29,
        box2a: 986.41,
        box5: 296.12,
        box7: 187.4,
        box12: 2964.35,
      },
      dividendPayments: [
        ...paid(EQUITY, "qualified", QUARTERS_2024, [1281.9, 1502.77, 1246.31, 1733.05]),
        ...paid(HALVERGATE, "qualified", QUARTERS_2024, [540.1, 540.1, 561.9, 605.16]),
        ...paid(BONDS, "nonqualified", QUARTERS_2024, [473.2, 481.66, 488.39, 488.11]),
        ...paid(REALTY, "section199A", ["06/28/2024", "12/27/2024"], [140.07, 156.05]),
        ...paid(EQUITY, "capitalGain", ["12/20/2024"], [986.41]),
        ...paid(MUNI, "exemptInterest", QUARTERS_2024, [735.2, 741.86, 739.02, 748.27]),
        ...paid(EQUITY, "foreignTax", ["12/20/2024"], [187.4]),
      ],
      interest: { box1: 2418.63, box3: 2675 },
      interestPayments: [
        ...paid(SWEEP, "interest", QUARTERS_2024, [640.12, 622.05, 605.3, 551.16]),
        ...paid("U.S. Treasury Note 2.75% 04/30/2024", "treasury", ["04/30/2024"], [550]),
        ...paid(NOTE, "treasury", ["05/15/2024", "11/15/2024"], [1062.5, 1062.5]),
      ],
      sales: [
        {
          box: "partI.boxB",
          stockPlan: "RSU",
          trade: {
            tradeId: "hw24-1",
            description: HALVERGATE,
            quantity: 900,
            dateAcquired: "02/15/2024",
            dateSold: "06/04/2024",
            proceeds: 55_817.62,
            costBasis: 52_578,
          },
        },
        {
          box: "partII.boxD",
          trade: {
            tradeId: "hw24-2",
            description: "Larkfield Semiconductor Holdings",
            quantity: 250,
            dateAcquired: "05/19/2022",
            dateSold: "03/12/2024",
            proceeds: 17_866.9,
            costBasis: 9204.75,
          },
        },
        {
          box: "partII.boxD",
          trade: {
            tradeId: "hw24-3",
            description: EQUITY,
            quantity: 300,
            dateAcquired: "06/11/2019",
            dateSold: "10/22/2024",
            proceeds: 21_340.45,
            costBasis: 14_202.32,
          },
        },
      ],
    },
    thisYear: {
      dividends: {
        box1a: 11_482.36,
        box1b: 8906.51,
        box2a: 1204.88,
        box5: 318.44,
        box7: 241.17,
        box12: 3218.9,
      },
      dividendPayments: [
        ...paid(EQUITY, "qualified", QUARTERS_2025, [1412.08, 1688.3, 1377.65, 1905.11]),
        ...paid(HALVERGATE, "qualified", QUARTERS_2025, [594, 611.82, 611.82, 705.73]),
        ...paid(BONDS, "nonqualified", QUARTERS_2025, [561.2, 570.94, 558.17, 567.1]),
        ...paid(REALTY, "section199A", ["06/27/2025", "12/26/2025"], [151.3, 167.14]),
        ...paid(EQUITY, "capitalGain", ["12/19/2025"], [1204.88]),
        ...paid(MUNI, "exemptInterest", QUARTERS_2025, [861.15, 848.07, 752.3, 757.38]),
        ...paid(EQUITY, "foreignTax", ["12/19/2025"], [241.17]),
      ],
      interest: { box1: 1893.27, box3: 2125 },
      interestPayments: [
        ...paid(SWEEP, "interest", QUARTERS_2025, [512.44, 490.16, 463.02, 427.65]),
        ...paid(NOTE, "treasury", ["05/15/2025", "11/17/2025"], [1062.5, 1062.5]),
      ],
      sales: [
        /* 1,000 of the shares that vested in February at $66.85. */
        {
          box: "partI.boxB",
          stockPlan: "RSU",
          trade: {
            tradeId: "hw25-1",
            description: HALVERGATE,
            quantity: 1000,
            dateAcquired: "02/18/2025",
            dateSold: "05/06/2025",
            proceeds: 69_894.36,
            costBasis: 66_850,
          },
        },
        /* She bought back 100 of the 300 shares two weeks later: a third of the loss waits. */
        {
          box: "partI.boxA",
          trade: {
            tradeId: "hw25-2",
            description: "Larkfield Semiconductor Holdings",
            quantity: 300,
            dateAcquired: "01/22/2025",
            dateSold: "04/08/2025",
            proceeds: 14_211.07,
            costBasis: 19_476.3,
            adjustmentCode: "W",
            adjustmentAmount: 1755.08,
          },
        },
        {
          box: "partII.boxE",
          stockPlan: "RSU",
          trade: {
            tradeId: "hw25-3",
            description: HALVERGATE,
            quantity: 800,
            dateAcquired: "08/15/2024",
            dateSold: "11/12/2025",
            proceeds: 58_204.71,
            costBasis: 50_536,
          },
        },
        {
          box: "partII.boxD",
          trade: {
            tradeId: "hw25-4",
            description: EQUITY,
            quantity: 420,
            dateAcquired: "06/11/2019",
            dateSold: "09/18/2025",
            proceeds: 31_706.4,
            costBasis: 19_883.25,
          },
        },
        {
          box: "partII.boxD",
          trade: {
            tradeId: "hw25-5",
            description: MUNI,
            quantity: 1211.604,
            dateAcquired: "VARIOUS",
            dateSold: "07/02/2025",
            proceeds: 12_455.29,
            costBasis: 12_980.11,
          },
        },
        {
          box: "partII.boxD",
          trade: {
            tradeId: "hw25-6",
            description: "Bramblewick Retail Group Inc.",
            quantity: 900,
            dateAcquired: "03/03/2021",
            dateSold: "12/16/2025",
            proceeds: 6318.55,
            costBasis: 22_140.9,
          },
        },
      ],
    },
  },
  { layout: "ledger", to: "joint", printedAs: { lastYear: "HARROWICK" } },
);
