/* Made-up exchange statements for brokerLayouts.test.ts: ordinary, extreme, and with a given number of sales. */

import type { ExchangeBox, ExchangeValue } from "../../scenarios/documents/form1099Da.js";
import { round } from "./brokerSamples.js";

const COINS = {
  payerName: "Quillmark Digital Exchange LLC",
  payerTin: "00-0090160",
  accountNumber: "QX-7741-0093",
};

/* One sale or more for each box, G to L. */
export const EXCHANGE: ExchangeValue = {
  ...COINS,
  sales: [
    {
      box: "partI.boxH",
      code: "SAMPLE001",
      trade: {
        tradeId: "h-1",
        description: "Bitcoin",
        symbol: "BTC",
        quantity: 0.242151,
        dateAcquired: "VARIOUS",
        dateSold: "08/30/2025",
        proceeds: 26112.44,
        costBasis: 24890.07,
      },
    },
    {
      box: "partI.boxH",
      code: "SAMPLE002",
      trade: {
        tradeId: "h-2",
        description: "Ether",
        symbol: "ETH",
        quantity: 0.0000122,
        dateAcquired: "03/17/2025",
        dateSold: "05/24/2025",
        proceeds: 0.03,
        costBasis: 0.02,
      },
    },
    {
      box: "partI.boxG",
      code: "SAMPLE003",
      trade: {
        tradeId: "g-1",
        description: "Solana",
        symbol: "SOL",
        quantity: 40,
        dateAcquired: "03/10/2025",
        dateSold: "09/22/2025",
        proceeds: 6400,
        costBasis: 5200,
      },
    },
    {
      box: "partII.boxK",
      code: "SAMPLE001",
      trade: {
        tradeId: "k-1",
        description: "Bitcoin",
        symbol: "BTC",
        quantity: 0.5,
        dateSold: "11/03/2025",
        proceeds: 53120.5,
      },
    },
    {
      box: "partII.boxJ",
      code: "SAMPLE004",
      trade: {
        tradeId: "j-1",
        description: "Avalanche",
        symbol: "AVAX",
        quantity: 50.75,
        dateAcquired: "07/07/2023",
        dateSold: "07/08/2025",
        proceeds: 1200,
        costBasis: 2000.4,
      },
    },
    {
      box: "partI.boxI",
      trade: {
        tradeId: "i-1",
        description: "USD Coin",
        symbol: "USDC",
        quantity: 1500,
        dateAcquired: "VARIOUS",
        dateSold: "VARIOUS",
        proceeds: 1500,
        costBasis: 1500,
      },
    },
    {
      box: "partII.boxL",
      trade: {
        tradeId: "l-1",
        description: "USD Coin",
        symbol: "USDC",
        quantity: 220.5,
        dateAcquired: "01/04/2022",
        dateSold: "02/19/2025",
        proceeds: 220.5,
        costBasis: 220.61,
      },
    },
  ],
};

export const EXTREME_EXCHANGE: ExchangeValue = {
  payerName: "Quillmark Digital Exchange and Intercontinental Custody Services LLC",
  payerTin: "00-0090161",
  accountNumber: "QX-7741-0093-4417-2208-0001",
  corrected: true,
  sales: [
    {
      box: "partI.boxH",
      code: "SAMPLE009",
      trade: {
        tradeId: "h-1",
        description: "Wrapped Liquid Staked Ether",
        symbol: "wstETH2.0",
        quantity: 123456789.123456,
        dateAcquired: "VARIOUS",
        dateSold: "12/31/2025",
        proceeds: 123456789.01,
        costBasis: 234567890.12,
      },
    },
    {
      box: "partII.boxK",
      code: "SAMPLE009",
      trade: {
        tradeId: "k-1",
        description: "Shiba Sample Inu",
        quantity: 0.000000000012,
        dateAcquired: "01/02/2015",
        dateSold: "12/31/2025",
        proceeds: 0,
        costBasis: 0,
      },
    },
  ],
};

export function withCoinSales(count: number): ExchangeValue {
  const boxes: ExchangeBox[] = ["partI.boxH", "partII.boxK"];
  const sales = Array.from({ length: count }, (_, index) => {
    const box = boxes[index < count / 2 ? 0 : 1]!;
    const day = String((index % 27) + 1).padStart(2, "0");
    return {
      ...EXCHANGE.sales[index % 2]!,
      box,
      trade: {
        ...EXCHANGE.sales[index % 2]!.trade,
        tradeId: `s-${index + 1}`,
        quantity: round(0.01 + index / 1000, 3),
        dateAcquired: box === "partI.boxH" ? `01/${day}/2025` : `01/${day}/2021`,
        dateSold: `10/${day}/2025`,
        proceeds: round(1000 + index * 37.31, 2),
        costBasis: round(950.5 + index * 41.07, 2),
      },
    };
  });
  return { ...COINS, sales };
}
