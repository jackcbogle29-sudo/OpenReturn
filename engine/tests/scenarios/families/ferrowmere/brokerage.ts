/* Stonequay keeps his Quarrowby shares and an index fund. Its form comes late, as each year. */

import { source } from "../family.js";

const SHARES = "Quarrowby Systems";
const FUND = "Fernhollow 500 Index Fund";

/* The fund pays four times a year. The dates say which payments California taxes. */
const paid = (date: string, qualified: number, nonqualified: number) => [
  { date, description: FUND, kind: "qualified" as const, amount: qualified },
  { date, description: FUND, kind: "nonqualified" as const, amount: nonqualified },
];

/* Of 110 shares that vest, 77 reach the account: the rest pays the tax. */
export const brokerage = source(
  "consolidated",
  "stonequay",
  {
    lastYear: {
      dividends: { box1a: 1211.36, box1b: 1044.1 },
      sales: [
        {
          box: "partI.boxB",
          stockPlan: "RSU",
          trade: {
            tradeId: "qsi-mar-2024",
            description: SHARES,
            quantity: 77,
            dateAcquired: "11/17/2023",
            dateSold: "03/05/2024",
            proceeds: 3753.75,
            costBasis: 3395.7,
          },
        },
        {
          box: "partII.boxD",
          trade: {
            tradeId: "fund-aug-2024",
            description: FUND,
            quantity: 21.406,
            dateAcquired: "03/11/2020",
            dateSold: "08/27/2024",
            proceeds: 2960.12,
            costBasis: 2104.88,
          },
        },
      ],
    },
    thisYear: {
      dividends: { box1a: 1398.72, box1b: 1201.55 },
      dividendPayments: [
        ...paid("03/20/2025", 272.91, 45.53),
        ...paid("06/20/2025", 292.47, 48.8),
        ...paid("09/19/2025", 299.6, 49.98),
        ...paid("12/22/2025", 336.57, 52.86),
      ],
      sales: [
        {
          box: "partI.boxB",
          stockPlan: "RSU",
          trade: {
            tradeId: "qsi-apr-2025",
            description: SHARES,
            quantity: 77,
            dateAcquired: "11/18/2024",
            dateSold: "04/22/2025",
            proceeds: 5713.4,
            costBasis: 4836.37,
          },
        },
        {
          box: "partI.boxB",
          stockPlan: "RSU",
          trade: {
            tradeId: "qsi-sep-2025",
            description: SHARES,
            quantity: 77,
            dateAcquired: "02/18/2025",
            dateSold: "09/10/2025",
            proceeds: 7534.45,
            costBasis: 5486.25,
          },
        },
        {
          box: "partII.boxD",
          trade: {
            tradeId: "fund-jun-2025",
            description: FUND,
            quantity: 58.214,
            dateAcquired: "03/11/2020",
            dateSold: "06/30/2025",
            proceeds: 9214.77,
            costBasis: 5724.18,
          },
        },
      ],
    },
  },
  { layout: "columns", late: true },
);
