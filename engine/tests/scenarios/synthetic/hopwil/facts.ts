/*
 * A made-up taxpayer (README.md): every name and amount is invented. The W-2 and
 * the 1099-OIDs are in docs/, made by generate-docs.ts from the values below.
 */

import {
  makeOidFactKey,
  makeTaxableOidKey,
  makeW2FactKey,
  OID_AS_PRINTED_KEY,
  type OidFactValue,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { identityFact } from "../../../helpers/fixtureBuilders.js";

export const HOPWIL_USER_ID = "hopwil-synthetic";
export const HOPWIL_TAX_YEAR = 2025;

const CREATED_AT = "2026-12-23T00:00:00Z";

export const HOPWIL = {
  firstName: "Hopwil",
  lastName: "Tarrensen",
  ssn: "400-00-1286",
  street: "2260 Quarry Bend Road",
  city: "Folsom",
  state: "CA",
  zip: "95630",
};

const address = { line1: HOPWIL.street, city: HOPWIL.city, state: HOPWIL.state, zip: HOPWIL.zip };

export const w2: W2FactValue = {
  employerName: "Granite Bar Surveying Co.",
  employerEin: "00-0001286",
  employerAddress: { line1: "14 Natoma Yard", city: "Folsom", state: "CA", zip: "95630" },
  employee: { firstName: HOPWIL.firstName, lastName: HOPWIL.lastName, ssn: HOPWIL.ssn, address },
  box1: 79000,
  box2: 9420,
  box3: 79000,
  box4: 4898,
  box5: 79000,
  box6: 1145.5,
  box15: "CA",
  box16: 79000,
  box17: 3100,
};

/* A Treasury STRIPS bought in 2012: the broker prints the OID of the original holder. */
export const cobaltStrips: OidFactValue = {
  payerName: "Cobalt Securities LLC",
  payerTin: "00-0021286",
  cusip: "99900SP78",
  description: "U.S. TREASURY STRIPS PRINCIPAL 0% 2030",
  box8: 1480,
};

export const harborlineCd: OidFactValue = {
  payerName: "Harborline Bank",
  payerTin: "00-0031212",
  description: "5-YEAR CD 2028",
  box1: 312,
};

const STRIPS_KEY = makeOidFactKey("cobalt-securities", "99900sp78");
const CD_KEY = makeOidFactKey("harborline-bank", "5-year-cd-2028");

const idFact = (suffix: string, value: string) =>
  identityFact({ userId: HOPWIL_USER_ID, taxYear: HOPWIL_TAX_YEAR, suffix, value });

const fact = (category: string, key: string, value: unknown, sourceNote: string): TaxFactRow => ({
  id: `f-${key}`,
  userId: HOPWIL_USER_ID,
  taxYear: HOPWIL_TAX_YEAR,
  category,
  key,
  value,
  sourceNote,
  createdAt: CREATED_AT,
});

const income = (key: string, value: unknown, sourceNote: string) =>
  fact("investment_income", key, value, sourceNote);

export const hopwilFacts: TaxFactRow[] = [
  idFact("name.first", HOPWIL.firstName),
  idFact("name.last", HOPWIL.lastName),
  idFact("ssn", HOPWIL.ssn),
  idFact("dob", "03/02/1988"),
  idFact("address.street", HOPWIL.street),
  idFact("address.city", HOPWIL.city),
  idFact("address.state", HOPWIL.state),
  idFact("address.zip", HOPWIL.zip),
  idFact("address.county", "Sacramento"),
  idFact("occupation", "Land surveyor"),
  idFact("phone", "916-555-0128"),
  idFact("email", "hopwil@example.test"),
  fact("wages", makeW2FactKey("granite-bar-surveying"), w2, "W-2 (docs/01-w2-granite-bar.pdf)."),
  income(STRIPS_KEY, cobaltStrips, "1099-OID (docs/02-1099-oid-cobalt-securities.pdf)."),
  income(CD_KEY, harborlineCd, "1099-OID (docs/03-1099-oid-harborline-bank.pdf)."),
  income(OID_AS_PRINTED_KEY, false, "Verbal: the STRIPS was bought from another holder in 2012."),
  income(
    makeTaxableOidKey(STRIPS_KEY),
    { oid: 1105.6, printedOid: 1480 },
    "Verbal: the OID the broker figured from the 2012 purchase price (Pub. 1212).",
  ),
  income(makeTaxableOidKey(CD_KEY), "as_printed", "Verbal: the CD was opened at the bank."),
  fact("health_coverage", "health_coverage.full_year_mec", true, "Verbal: employer plan all year."),
  fact("use_tax", "use_tax.owed_amount", 0, "Verbal: no purchases that owe use tax."),
];
