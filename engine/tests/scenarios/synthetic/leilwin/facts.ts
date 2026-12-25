/*
 * Made-up taxpayer (README.md): one W-2, three purchases through an employee
 * stock purchase plan (Forms 3922), and a 1099-B with a sale of two of them. One
 * sale met the holding period and its income is on no W-2; the other did not,
 * and its income is in W-2 box 1. Every document fact has its PDF in docs/.
 */

import { bindEsppIncome } from "../../../../src/espp/w2Answer.js";
import {
  ESPP_SALES_CATEGORY,
  makeEsppIncomeInW2FactKey,
  makeEsppPurchaseFactKey,
  makeEsppSalesFactKey,
  makeOtherSharesFactKey,
  makeTradeFactKey,
  makeW2FactKey,
  type EsppPurchaseFactValue,
  type EsppSalesFactValue,
  type TradeFactValue,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { identityFact } from "../../../helpers/fixtureBuilders.js";

export const LEILWIN_USER_ID = "leilwin-synthetic";
export const LEILWIN_TAX_YEAR = 2025;

const CREATED_AT = "2026-12-23T00:00:00Z";
const EMPLOYER = "brightwater-instruments";
const BROKER = "harborline";

export const HOME = {
  firstName: "Leilwin",
  lastName: "Shipless",
  ssn: "400-00-3922",
  street: "77 Embarcadero Terrace",
  city: "Alameda",
  state: "CA",
  zip: "94501",
};

const fact = (category: string, key: string, value: unknown, sourceNote: string): TaxFactRow => ({
  id: `f-${key}`,
  userId: LEILWIN_USER_ID,
  taxYear: LEILWIN_TAX_YEAR,
  category,
  key,
  value,
  sourceNote,
  createdAt: CREATED_AT,
});

const idFact = (suffix: string, value: string) =>
  identityFact({ userId: LEILWIN_USER_ID, taxYear: LEILWIN_TAX_YEAR, suffix, value });

export const w2: W2FactValue = {
  employerName: "Brightwater Instruments Inc.",
  employerEin: "00-0000421",
  employerAddress: { line1: "1200 Harbor Bay Parkway", city: "Alameda", state: "CA", zip: "94502" },
  employee: {
    ssn: HOME.ssn,
    firstName: HOME.firstName,
    lastName: HOME.lastName,
    address: { line1: HOME.street, city: HOME.city, state: HOME.state, zip: HOME.zip },
  },
  /* $180,000 of salary and $5,800 from the March sale, which is not in box 5. */
  box1: 185800,
  box2: 34000,
  box3: 176100,
  box4: 10918.2,
  box5: 180000,
  box6: 2610,
  box14: [
    { label: "CA SDI", amount: 2160 },
    { label: "ESPP DISQ", amount: 5800 },
  ],
  box15: "CA",
  box16: 185800,
  box17: 14000,
};

/* The plan sells at 85% of the lower of the grant and the exercise value, so box 8 is 85% of box 3. */
const corporation = { employerName: w2.employerName, employerTin: w2.employerEin };

export const purchases = {
  june2023: {
    ...corporation,
    box1: "01/03/2023",
    box2: "06/30/2023",
    box3: 50,
    box4: 44,
    box5: 37.4,
    box6: 400,
    box7: "07/05/2023",
    box8: 42.5,
  },
  december2024: {
    ...corporation,
    box1: "07/01/2024",
    box2: "12/31/2024",
    box3: 60,
    box4: 80,
    box5: 51,
    box6: 200,
    box7: "01/03/2025",
    box8: 51,
  },
  june2025: {
    ...corporation,
    box1: "01/02/2025",
    box2: "06/30/2025",
    box3: 78,
    box4: 70,
    box5: 59.5,
    box6: 150,
    box7: "07/02/2025",
    box8: 66.3,
  },
} satisfies Record<string, EsppPurchaseFactValue>;

const PURCHASE_KEYS = {
  june2023: makeEsppPurchaseFactKey(EMPLOYER, "2023-06-30", "2023-01-03"),
  december2024: makeEsppPurchaseFactKey(EMPLOYER, "2024-12-31", "2024-07-01"),
  june2025: makeEsppPurchaseFactKey(EMPLOYER, "2025-06-30", "2025-01-02"),
};

const stock = {
  description: "BRIGHTWATER INSTRUMENTS INC",
  symbol: "BWTR",
  cusip: "00000BW10",
};

/* Box 1e of each is the price paid: the broker leaves the income out. */
export const sales = {
  march: {
    ...stock,
    tradeId: "bwtr-2025-03-14-q200",
    quantity: 200,
    dateAcquired: "12/31/24",
    dateSold: "03/14/25",
    proceeds: 14800,
    costBasis: 10200,
  },
  september: {
    ...stock,
    tradeId: "bwtr-2025-09-15-q300",
    quantity: 300,
    dateAcquired: "06/30/23",
    dateSold: "09/15/25",
    proceeds: 21300,
    costBasis: 11220,
  },
} satisfies Record<string, TradeFactValue>;

const tradeKey = (sale: TradeFactValue) => makeTradeFactKey(BROKER, sale.tradeId);

const purchaseFact = (purchase: keyof typeof purchases, file: string) =>
  fact("other", PURCHASE_KEYS[purchase], purchases[purchase], `Form 3922 (docs/${file}).`);

const salesFact = (purchase: keyof typeof purchases, value: EsppSalesFactValue, note: string) =>
  fact(ESPP_SALES_CATEGORY, makeEsppSalesFactKey(PURCHASE_KEYS[purchase]), value, note);

const tradeFact = (sale: TradeFactValue) =>
  fact("investment_income", tradeKey(sale), sale, "Form 1099-B (docs/05-harborline-1099-b.pdf).");

const documentsAndSales: TaxFactRow[] = [
  idFact("name.first", HOME.firstName),
  idFact("name.last", HOME.lastName),
  idFact("ssn", HOME.ssn),
  idFact("dob", "03/09/1988"),
  idFact("address.street", HOME.street),
  idFact("address.city", HOME.city),
  idFact("address.state", HOME.state),
  idFact("address.zip", HOME.zip),
  idFact("address.county", "Alameda"),
  idFact("occupation", "Instrument engineer"),
  idFact("phone", "510-555-0139"),
  fact("wages", makeW2FactKey(EMPLOYER), w2, "Form W-2 (docs/01-brightwater-w2.pdf)."),
  purchaseFact("june2023", "02-form-3922-june-2023.pdf"),
  purchaseFact("december2024", "03-form-3922-december-2024.pdf"),
  purchaseFact("june2025", "04-form-3922-june-2025.pdf"),
  tradeFact(sales.march),
  tradeFact(sales.september),
  salesFact(
    "june2023",
    { sales: [{ tradeKey: tradeKey(sales.september), shares: 300 }], otherDisposition: false },
    "Verbal: sold 300 of the 400 shares in September 2025 and still owns the rest.",
  ),
  salesFact(
    "december2024",
    { sales: [{ tradeKey: tradeKey(sales.march), shares: 200 }], otherDisposition: false },
    "Verbal: sold all 200 shares in March 2025.",
  ),
  salesFact(
    "june2025",
    { sales: [], otherDisposition: false },
    "Verbal: still owns all 150 shares.",
  ),
];

const incomeKey = makeEsppIncomeInW2FactKey(EMPLOYER);
export const leilwinFacts: TaxFactRow[] = [
  ...documentsAndSales,
  fact(
    "other",
    incomeKey,
    bindEsppIncome(documentsAndSales, incomeKey, 5800),
    "Form W-2 box 14, ESPP DISQ; payroll confirmed it is income from the March sale and is in box 1.",
  ),
  fact(
    "capital_gains",
    makeOtherSharesFactKey(tradeKey(sales.march)),
    0,
    "Verbal: no other Brightwater shares from February 12 to April 13, 2025.",
  ),
  fact(
    "health_coverage",
    "health_coverage.full_year_mec",
    true,
    "Verbal: employer plan covered all of 2025.",
  ),
  fact("use_tax", "use_tax.owed_amount", 0, "Verbal: no out-of-state purchases."),
];
