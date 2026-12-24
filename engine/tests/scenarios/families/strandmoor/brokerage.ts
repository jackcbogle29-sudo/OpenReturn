/* The consolidated statement: three sales in May 2024 for the room over the garage, and none in 2025. */

import { source } from "../family.js";

/* What they kept of the fund that they sold from in 2024. All of it is qualified. */
const marlpitDividends = (
  [
    ["03/27/2025", 3402.18],
    ["06/26/2025", 3611.4],
    ["09/25/2025", 3718.77],
    ["12/18/2025", 4154.93],
  ] as const
).map(([date, amount]) => ({
  ...{ date, amount, kind: "qualified" as const },
  description: "Marlpit Total Market Fund",
}));

export const brokerage = source(
  "consolidated",
  "harrowick",
  {
    /* Long-term: 69,839.40 + 20,285.65 and the gain distributions. Short-term: a loss of 628.20. */
    lastYear: {
      dividends: { box1a: 24_318.55, box1b: 19_870.12, box2a: 2604.9, box7: 71.3 },
      /* The $177,000 of the sales lay in cash until the builder was paid in June. */
      interest: { box1: 1013.22, box3: 702.6 },
      sales: [
        {
          box: "partI.boxA",
          trade: {
            tradeId: "ternlark-2024",
            description: "90 sh Ternlark Cloud Fund",
            quantity: 90,
            dateAcquired: "02/05/2024",
            dateSold: "05/16/2024",
            proceeds: 7812.9,
            costBasis: 8441.1,
          },
        },
        {
          box: "partII.boxD",
          trade: {
            tradeId: "marlpit-2024",
            description: "1,020 sh Marlpit Total Market Fund",
            quantity: 1020,
            dateAcquired: "03/11/2016",
            dateSold: "05/14/2024",
            proceeds: 131_447.4,
            costBasis: 61_608,
          },
        },
        {
          box: "partII.boxD",
          trade: {
            tradeId: "plumbline-2024",
            description: "385 sh Plumbline Tools",
            quantity: 385,
            dateAcquired: "09/19/2018",
            dateSold: "05/14/2024",
            proceeds: 38_226.65,
            costBasis: 17_941,
          },
        },
      ],
    },
    thisYear: {
      dividends: { box1a: 19_442.07, box1b: 16_035.9, box2a: 1913.28, box7: 58.92 },
      dividendForeignCountry: "VARIOUS",
      dividendPayments: [
        ...marlpitDividends,
        {
          date: "12/18/2025",
          description: "Oxlip Short Bond Fund",
          kind: "nonqualified",
          amount: 3406.17,
        },
        /* A fund passes on foreign tax only with foreign dividends, and box 1a counts that tax in. */
        {
          date: "12/19/2025",
          description: "Fallowmere World Stock Fund",
          kind: "qualified",
          amount: 1148.62,
        },
        {
          date: "12/19/2025",
          description: "Fallowmere World Stock Fund",
          kind: "capitalGain",
          amount: 1913.28,
        },
        {
          date: "12/19/2025",
          description: "Fallowmere World Stock Fund",
          kind: "foreignTax",
          amount: 58.92,
        },
      ],
      interest: { box1: 61.18, box3: 871.35 },
    },
  },
  {
    layout: "ledger",
    to: "joint",
    printedAs: { lastYear: "Harrowick Brokerage LLC", thisYear: "HARROWICK" },
  },
);
