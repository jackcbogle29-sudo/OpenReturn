/*
 * A made-up taxpayer (README.md): every name and amount is invented. The W-2,
 * the 1099-INT and the 1099-OIDs are in docs/, made by generate-docs.ts from the
 * values below.
 */

import {
  AMT_KEYS,
  BOND_PREMIUM_ELECTION_KEY,
  caScheduleCaAdditionKey,
  makeInterestFactKey,
  makeOidFactKey,
  makeW2FactKey,
  OID_AS_PRINTED_KEY,
  type InterestFactValue,
  type OidFactValue,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { identityFact } from "../../../helpers/fixtureBuilders.js";

export const TYLEE_USER_ID = "tylee-synthetic";
export const TYLEE_TAX_YEAR = 2025;

const CREATED_AT = "2026-12-23T00:00:00Z";

export const TYLEE = {
  firstName: "Tylee",
  lastName: "Brackenfell",
  ssn: "666-00-1212",
  street: "418 Oso Vista Lane",
  city: "San Luis Obispo",
  state: "CA",
  zip: "93401",
};

const address = { line1: TYLEE.street, city: TYLEE.city, state: TYLEE.state, zip: TYLEE.zip };

export const w2: W2FactValue = {
  employerName: "Pelican Grade Robotics, Inc.",
  employerEin: "00-0001212",
  employerAddress: {
    line1: "75 Tank Farm Way",
    city: "San Luis Obispo",
    state: "CA",
    zip: "93401",
  },
  employee: { firstName: TYLEE.firstName, lastName: TYLEE.lastName, ssn: TYLEE.ssn, address },
  box1: 412000,
  box2: 104000,
  box3: 176100,
  box4: 10918.2,
  box5: 412000,
  box6: 7882,
  box15: "CA",
  box16: 412000,
  box17: 34000,
};

const GRANITE = { payerName: "Granite Peak Brokerage", payerTin: "00-0021212" };

/* The broker's 1099-INT: box 3 and box 12 are the coupon and the premium of the inflation-protected bond below. */
export const graniteInterest: InterestFactValue = {
  ...GRANITE,
  box1: 218.4,
  box3: 1187.5,
  box12: 1903.25,
};

/* The broker's three bonds. CUSIP numbers that start 999 are never assigned to an issuer. */
export const graniteBonds: Record<"tips" | "note" | "municipal", OidFactValue> = {
  tips: {
    ...GRANITE,
    cusip: "99900TA12",
    description: "U.S. TREASURY INFLATION INDEXED NOTE 1.125% 2033",
    box8: 2914.5,
  },
  note: {
    ...GRANITE,
    cusip: "99900CN34",
    description: "ALDER COAST RAILWAY CO NOTE 2.25% 2034",
    box1: 1260,
    box2: 450,
    box6: 84,
  },
  municipal: {
    ...GRANITE,
    cusip: "99900MU56",
    description: "HARROWGATE, NEW YORK, WATER DISTRICT 0% 2039",
    box6: 62.4,
    box11: 812.4,
  },
};

/* A three-year certificate of deposit, closed early, with backup withholding. */
export const harborlineCd: OidFactValue = {
  payerName: "Harborline Bank",
  payerTin: "00-0031212",
  description: "3-YEAR CD 2027",
  box1: 640.15,
  box3: 118.2,
  box4: 35,
  box12: "CA",
  box13: "000-1212-3",
  box14: 12,
};

const idFact = (suffix: string, value: string) =>
  identityFact({ userId: TYLEE_USER_ID, taxYear: TYLEE_TAX_YEAR, suffix, value });

const fact = (category: string, key: string, value: unknown, sourceNote: string): TaxFactRow => ({
  id: `f-${key}`,
  userId: TYLEE_USER_ID,
  taxYear: TYLEE_TAX_YEAR,
  category,
  key,
  value,
  sourceNote,
  createdAt: CREATED_AT,
});

const income = (key: string, value: unknown, sourceNote: string) =>
  fact("investment_income", key, value, sourceNote);

const GRANITE_OID_PDF = "docs/03-1099-oid-granite-peak.pdf";

export const tyleeFacts: TaxFactRow[] = [
  idFact("name.first", TYLEE.firstName),
  idFact("name.last", TYLEE.lastName),
  idFact("ssn", TYLEE.ssn),
  idFact("dob", "09/14/1981"),
  idFact("address.street", TYLEE.street),
  idFact("address.city", TYLEE.city),
  idFact("address.state", TYLEE.state),
  idFact("address.zip", TYLEE.zip),
  idFact("address.county", "San Luis Obispo"),
  idFact("occupation", "Robotics engineer"),
  idFact("phone", "805-555-0112"),
  idFact("email", "tylee@example.test"),
  fact("wages", makeW2FactKey("pelican-grade-robotics"), w2, "W-2 (docs/01-w2-pelican-grade.pdf)."),
  income(
    makeInterestFactKey("granite-peak"),
    graniteInterest,
    "1099-INT (docs/02-1099-int-granite-peak.pdf).",
  ),
  income(
    makeOidFactKey("granite-peak", "99900ta12"),
    graniteBonds.tips,
    `1099-OID (${GRANITE_OID_PDF}, page 1).`,
  ),
  income(
    makeOidFactKey("granite-peak", "99900cn34"),
    graniteBonds.note,
    `1099-OID (${GRANITE_OID_PDF}, page 2).`,
  ),
  income(
    makeOidFactKey("granite-peak", "99900mu56"),
    graniteBonds.municipal,
    `1099-OID (${GRANITE_OID_PDF}, page 3).`,
  ),
  income(
    makeOidFactKey("harborline-bank", "3-year-cd-2027"),
    harborlineCd,
    "1099-OID (docs/04-1099-oid-harborline-bank.pdf).",
  ),
  income(
    OID_AS_PRINTED_KEY,
    true,
    "Verbal: no stripped, noncovered or contingent payment bond among them.",
  ),
  income(BOND_PREMIUM_ELECTION_KEY, true, "Verbal: amortizes bond premium since the 2022 return."),
  fact(
    "state_local_tax",
    caScheduleCaAdditionKey("2b"),
    { amount: 750, taxExemptInterest: 750 },
    "Verbal: the Harrowgate bond is the only tax-exempt one, from New York ($812.40 less $62.40).",
  ),
  fact("other", AMT_KEYS.privateActivityBondOid, 0, "Verbal: not a private activity bond."),
  fact("health_coverage", "health_coverage.full_year_mec", true, "Verbal: employer plan all year."),
  fact("use_tax", "use_tax.owed_amount", 0, "Verbal: no purchases that owe use tax."),
];
