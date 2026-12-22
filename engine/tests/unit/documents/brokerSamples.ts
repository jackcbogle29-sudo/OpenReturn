/* Made-up broker statements for brokerLayouts.test.ts: ordinary, extreme, and with a given number of sales. */

import type { BrokerSale } from "../../scenarios/documents/brokerSales.js";
import type { BrokerBox, ConsolidatedValue } from "../../scenarios/documents/consolidated1099.js";
import type { DocumentParties } from "../../scenarios/documents/layout.js";

export const PARTIES: DocumentParties = {
  issuer: {
    street: "1 Sample Harbor Way",
    cityStateZip: "Prairie City, IL 60000",
    phone: "(800) 555-0142",
  },
  recipient: {
    name: "Dana Larkmoor",
    tin: "400-00-9101",
    street: "12 Sample Lane",
    cityStateZip: "Sampleton, CA 90000",
  },
};

export const LONG_PARTIES: DocumentParties = {
  issuer: {
    street: "12500 North Sample Harbor Parkway, Building 7",
    cityStateZip: "North Prairie City Heights, IL 60000-0000",
    phone: "(800) 555-0199",
  },
  recipient: {
    name: "Maximiliana F. Featherston-Vandersloot & B. Quincy Vandersloot JT TEN",
    tin: "XXX-XX-9102",
    street: "10000 Upper Sample Canyon Terrace Boulevard, Apartment 1204-B",
    cityStateZip: "Rancho Sampleton Hills, CA 90000-0000",
  },
};

export const round = (amount: number, places: number) => Number(amount.toFixed(places));

const BROKER = {
  payerName: "Harbor Ridge Brokerage Services LLC",
  payerTin: "00-0090140",
  accountNumber: "HR48-220917",
};

const SALES: Array<BrokerSale<BrokerBox>> = [
  {
    box: "partI.boxA",
    trade: {
      tradeId: "a-1",
      description: "TARNWICK ROBOTICS CORP COM",
      cusip: "00000T101",
      symbol: "TRWK",
      quantity: 120,
      dateAcquired: "02/11/2025",
      dateSold: "08/19/2025",
      proceeds: 9184.4,
      costBasis: 8420.15,
    },
  },
  {
    box: "partI.boxA",
    trade: {
      tradeId: "a-2",
      description: "VELLUM GROVE FOODS INC CL A",
      cusip: "00000V202",
      symbol: "VGFD",
      quantity: 75.25,
      dateAcquired: "VARIOUS",
      dateSold: "03/14/2025",
      proceeds: 3012.18,
      costBasis: 4100.02,
      adjustmentCode: "W",
      adjustmentAmount: 612.4,
    },
  },
  {
    box: "partI.boxB",
    trade: {
      tradeId: "b-1",
      description: "LARKMOOR INSTRUMENTS INC",
      cusip: "00000L103",
      symbol: "LRKM",
      quantity: 91.626,
      dateAcquired: "05/15/2025",
      dateSold: "05/16/2025",
      proceeds: 36122.35,
      costBasis: 37702.28,
    },
    stockPlan: "RSU",
  },
  {
    box: "partII.boxD",
    trade: {
      tradeId: "d-1",
      description: "LARKMOOR INSTRUMENTS INC",
      cusip: "00000L103",
      symbol: "LRKM",
      quantity: 200,
      dateAcquired: "05/31/2023",
      dateSold: "09/03/2025",
      proceeds: 24410.02,
      costBasis: 15725,
      adjustmentCode: "B",
      adjustmentAmount: -2775,
    },
    stockPlan: "ESPP",
  },
  {
    box: "partII.boxD",
    trade: {
      tradeId: "d-2",
      description: "COUNTY OF SAMPLE WATER 4.25% 08/01/2031",
      cusip: "00000WAB1",
      quantity: 10000,
      noShareCount: true,
      dateAcquired: "07/22/2022",
      dateSold: "11/05/2025",
      proceeds: 10140,
      costBasis: 9655,
      adjustmentCode: "D",
      adjustmentAmount: -118.3,
    },
    marketDiscount: 118.3,
  },
  {
    box: "partII.boxE",
    trade: {
      tradeId: "e-1",
      description: "OLD MERIDIAN BALANCED FUND",
      cusip: "00000M888",
      quantity: 310.114,
      dateSold: "12/09/2025",
      proceeds: 7411.72,
    },
  },
  {
    box: "partII.boxE",
    trade: {
      tradeId: "e-2",
      description: "BRACKENFELL TIMBER TRUST UNITS",
      cusip: "00000B455",
      symbol: "BRKN",
      quantity: 40,
      dateAcquired: "06/15/2009",
      dateSold: "12/09/2025",
      proceeds: 2904,
      costBasis: 1010.5,
    },
  },
];

export const ORDINARY: ConsolidatedValue = {
  ...BROKER,
  dividends: {
    box1a: 4215.61,
    box1b: 3110.4,
    box2a: 1822.07,
    box3: 96.12,
    box5: 212.88,
    box7: 88.41,
    box12: 640.25,
    box14: "CA",
    box15: "000-0000-9",
    box16: 41.1,
  },
  dividendForeignCountry: "Various",
  dividendPayments: [
    {
      date: "03/28/2025",
      description: "BRACKENFELL WORLD EQUITY INDEX FUND",
      cusip: "00000B810",
      kind: "qualified",
      amount: 1500.2,
    },
    {
      date: "09/26/2025",
      description: "BRACKENFELL WORLD EQUITY INDEX FUND",
      cusip: "00000B810",
      kind: "qualified",
      amount: 1610.2,
    },
    {
      date: "09/26/2025",
      description: "BRACKENFELL WORLD EQUITY INDEX FUND",
      cusip: "00000B810",
      kind: "foreignTax",
      amount: 88.41,
    },
    {
      date: "12/19/2025",
      description: "BRACKENFELL WORLD EQUITY INDEX FUND",
      cusip: "00000B810",
      kind: "capitalGain",
      amount: 1822.07,
    },
    {
      date: "06/30/2025",
      description: "STONEBRIDGE REALTY INCOME TRUST",
      cusip: "00000S330",
      kind: "section199A",
      amount: 212.88,
    },
    {
      date: "06/30/2025",
      description: "STONEBRIDGE REALTY INCOME TRUST",
      cusip: "00000S330",
      kind: "nonqualified",
      amount: 892.33,
    },
    {
      date: "12/31/2025",
      description: "STONEBRIDGE REALTY INCOME TRUST",
      cusip: "00000S330",
      kind: "nondividend",
      amount: 96.12,
    },
    {
      date: "12/31/2025",
      description: "GOLDEN COAST MUNICIPAL BOND FUND",
      kind: "exemptInterest",
      amount: 640.25,
    },
  ],
  interest: { box1: 311.09, box3: 455, box8: 425 },
  interestPayments: [
    { date: "12/31/2025", description: "CASH SWEEP PROGRAM", kind: "interest", amount: 311.09 },
    {
      date: "05/15/2025",
      description: "U.S. TREASURY NOTE 4.55% 05/15/2027",
      cusip: "00000UST4",
      kind: "treasury",
      amount: 455,
    },
    {
      date: "08/01/2025",
      description: "COUNTY OF SAMPLE WATER 4.25% 08/01/2031",
      cusip: "00000WAB1",
      kind: "taxExempt",
      amount: 425,
    },
  ],
  sales: SALES,
};

const LONG_NAME = "NORTHWESTERN CONSOLIDATED HLDGS CO DEP SHS REPSTG 1/1000TH PFD SER QQ";

export const EXTREME: ConsolidatedValue = {
  payerName: "Harbor Ridge Brokerage & Securities Clearing Corporation LLC",
  payerTin: "00-0090141",
  accountNumber: "HR48-0000-220917-000417-JTWROS-0001",
  corrected: true,
  dividends: {
    box1a: 98765432.1,
    box1b: 87654321.09,
    box2a: 12345678.9,
    box2b: 1234567.89,
    box2d: 234567.8,
    box3: 3456789.01,
    box4: 23703703.7,
    box5: 1111111.11,
    box6: 0.01,
    box7: 7654321.98,
    box9: 10000000,
    box10: 0.07,
    box12: 5555555.55,
    box13: 4444444.44,
    box14: "CA",
    box15: "000-00000000-00",
    box16: 9876543.21,
  },
  dividendForeignCountry: "Switzerland and Liechtenstein",
  interest: {
    box1: 45678901.23,
    box2: 1234.56,
    box3: 34567890.12,
    box4: 19259229.6,
    box5: 12.34,
    box6: 2345678.9,
    box7: "United Kingdom of Great Britain",
    box8: 23456789.01,
    box9: 12345678.9,
    box10: 1234567.8,
    box11: 2345678.91,
    box12: 345678.9,
    box13: 456789.01,
    box15: "CA",
    box16: "000-00000000-00",
    box17: 3456789.01,
  },
  sales: [
    {
      box: "partI.boxA",
      trade: {
        tradeId: "x-1",
        description: LONG_NAME,
        cusip: "00000X999",
        symbol: "NWCIMpQQ.A",
        quantity: 12345678.123456,
        dateAcquired: "01/02/2025",
        dateSold: "12/31/2025",
        proceeds: 123456789.01,
        costBasis: 234567890.12,
        adjustmentCode: "W",
        adjustmentAmount: 111111101.11,
      },
    },
    {
      box: "partI.boxA",
      trade: {
        tradeId: "x-2",
        description: LONG_NAME,
        cusip: "00000X999",
        quantity: 0.000001,
        dateAcquired: "INHERITED",
        dateSold: "12/31/2025",
        proceeds: 0.01,
        costBasis: 0,
      },
    },
    {
      box: "partII.boxD",
      trade: {
        tradeId: "x-3",
        description: LONG_NAME,
        cusip: "00000X999",
        quantity: 1000000,
        dateAcquired: "01/02/1998",
        dateSold: "12/31/2025",
        proceeds: 99999999.99,
        costBasis: 100000000,
        adjustmentCode: "BW",
        adjustmentAmount: -12344444.44,
      },
      washSale: 1234.56,
      marketDiscount: 1234567.89,
      stockPlan: "ESPP",
    },
  ],
};

/* A statement of only sales, spread over the four groups. */
export function withSales(count: number): ConsolidatedValue {
  const boxes: BrokerBox[] = ["partI.boxA", "partII.boxD", "partI.boxB", "partII.boxE"];
  const sales = Array.from({ length: count }, (_, index) => {
    const model = SALES[index % 2]!;
    const box = boxes[Math.min(Math.floor((index * 5) / Math.max(count, 5)), 3)]!;
    const day = String((index % 27) + 1).padStart(2, "0");
    return {
      box,
      trade: {
        ...model.trade,
        tradeId: `s-${index + 1}`,
        quantity: 10 + index,
        dateAcquired: box.startsWith("partI.") ? `01/${day}/2025` : `01/${day}/2020`,
        dateSold: `10/${day}/2025`,
        proceeds: round(1000 + index * 137.31, 2),
        costBasis: round(950.5 + index * 141.07, 2),
        ...(model.trade.adjustmentCode === "W" && { adjustmentAmount: round(12.05 + index, 2) }),
      },
    };
  });
  return { ...BROKER, sales };
}
