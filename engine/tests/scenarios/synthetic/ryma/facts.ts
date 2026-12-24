/*
 * A made-up single filer (README.md): every name and amount is invented. The
 * W-2 and the Schedule K-1 (Form 1065) are made PDFs in docs/ (generate-docs.ts).
 */

import {
  INVESTMENT_INTEREST_KEYS,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeW2FactKey,
  type K1HoldingFactValue,
  type PartnershipK1FactValue,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { identityFact } from "../../../helpers/fixtureBuilders.js";

export const RYMA_USER_ID = "ryma-synthetic";
export const RYMA_TAX_YEAR = 2025;

const CREATED_AT = "2026-12-23T00:00:00Z";
const VERBAL = "Verbal, 2026-12-23";

const fact = (category: string, key: string, value: unknown, sourceNote: string): TaxFactRow => ({
  id: `f-${key}`,
  userId: RYMA_USER_ID,
  taxYear: RYMA_TAX_YEAR,
  category,
  key,
  value,
  sourceNote,
  createdAt: CREATED_AT,
});

export const RYMA = {
  firstName: "Ryma",
  lastName: "Galfrey",
  ssn: "400-00-6781",
  street: "2210 Mustang Draw Lane",
  city: "Lubbock",
  state: "TX",
  zip: "79407",
};

const address = { line1: RYMA.street, city: RYMA.city, state: RYMA.state, zip: RYMA.zip };

// Ryma's W-2 from a surgical practice (made up).
export const rymaW2: W2FactValue = {
  owner: "taxpayer",
  employerName: "Yellow House Surgical Associates PLLC",
  employerEin: "00-0006781",
  employerAddress: { line1: "4015 Canyon Rim Drive", city: "Lubbock", state: "TX", zip: "79410" },
  employee: { firstName: RYMA.firstName, lastName: RYMA.lastName, ssn: RYMA.ssn, address },
  box1: 450000,
  box2: 126000,
  box3: 176100,
  box4: 10918.2,
  box5: 450000,
  box6: 8775,
  box13: { retirementPlan: false },
};

const FUND_ID = "tule-canyon-trend-fund";

/*
 * A commodity fund that trades for its partners' account. Box 1 is its trading
 * expenses. Box 13 code AE is a management fee of the part of its assets it
 * holds as an investment, which nobody deducts for 2025, and box 20 code B
 * repeats it. Codes V and AA are statements with no entry on her return.
 */
export const fundK1: PartnershipK1FactValue = {
  form: "1065",
  entityName: "Tule Canyon Trend Fund LP",
  entityEin: "00-0004952",
  finalK1: false,
  amendedK1: false,
  publiclyTraded: false,
  partnerType: "limited",
  profitPercent: 1.5,
  lossPercent: 1.5,
  capitalPercent: 1.5,
  boxes: [
    { box: "1", amount: -4000 },
    { box: "5", amount: 6000 },
    { box: "6a", amount: 3000 },
    { box: "6b", amount: 2000 },
    { box: "8", amount: -1500 },
    { box: "9a", amount: 5000 },
    { box: "11", code: "C", amount: 10000 },
    { box: "13", code: "H", amount: 2500 },
    { box: "13", code: "AE", amount: 1200 },
    { box: "20", code: "A", amount: 9000 },
    { box: "20", code: "B", amount: 1200 },
    { box: "20", code: "V" },
    { box: "20", code: "AA" },
  ],
};

/* The fund's letter says that it trades for its partners' account. She does no work in it. */
const fundHolding: K1HoldingFactValue = {
  owner: "taxpayer",
  tradesFinancialInstruments: true,
  materiallyParticipated: false,
  allInvestmentAtRisk: true,
  partnershipBasisAtStart: 120000,
};

const idFact = (suffix: string, value: string) =>
  identityFact({ userId: RYMA_USER_ID, taxYear: RYMA_TAX_YEAR, suffix, value });

const none = (key: string, what: string) =>
  fact("deductions", key, 0, `${VERBAL}: no ${what} besides the K-1's.`);

export const rymaFacts: TaxFactRow[] = [
  idFact("name.first", RYMA.firstName),
  idFact("name.last", RYMA.lastName),
  idFact("ssn", RYMA.ssn),
  idFact("dob", "07/19/1981"),
  idFact("address.street", RYMA.street),
  idFact("address.city", RYMA.city),
  idFact("address.state", RYMA.state),
  idFact("address.zip", RYMA.zip),
  idFact("occupation", "Surgeon"),
  idFact("phone", "806-555-0148"),
  fact(
    "wages",
    makeW2FactKey("yellow-house-surgical"),
    rymaW2,
    "W-2 (docs/01-w2-yellow-house-surgical.pdf).",
  ),
  fact(
    "k1",
    makePartnershipK1FactKey(FUND_ID),
    fundK1,
    "Schedule K-1 (Form 1065) (docs/02-schedule-k1-tule-canyon-trend-fund.pdf).",
  ),
  fact(
    "k1",
    makeK1HoldingFactKey(FUND_ID),
    fundHolding,
    `${VERBAL}: the fund's letter with the K-1, and her records of what she paid in.`,
  ),
  none(INVESTMENT_INTEREST_KEYS.expensePaid, "investment interest"),
  none(INVESTMENT_INTEREST_KEYS.disallowedCarryover, "disallowed interest from 2024"),
  none(INVESTMENT_INTEREST_KEYS.investmentExpenses, "investment expenses"),
  fact(
    "deductions",
    INVESTMENT_INTEREST_KEYS.electedQualifiedDividendsAndGain,
    0,
    `${VERBAL}: no election on Form 4952 line 4g.`,
  ),
];
