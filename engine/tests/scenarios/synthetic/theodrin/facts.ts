/*
 * A made-up taxpayer (README.md): every name, address and amount is invented.
 * The Form 1099-S is an input document (generate-docs.ts); the W-2 and the
 * Form 593 are the boxes as the forms would print them, and the rest is what
 * he states.
 */

import {
  CA_MISC_DEDUCTION_KEYS,
  CA_RETURN_AMOUNT_KEYS,
  RENTAL_KEYS,
  SECTION_1231_KEYS,
  makeBusinessPropertySaleFactKey,
  makeCaPassiveCarryoverKey,
  makeForm1099SFactKey,
  makeRentalFactKey,
  makeW2FactKey,
  type BusinessPropertySaleFactValue,
  type Form1099SFactValue,
  type RentalFactValue,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { identityFact } from "../../../helpers/fixtureBuilders.js";

export const THEODRIN_USER_ID = "theodrin-synthetic";
export const THEODRIN_TAX_YEAR = 2025;

const CREATED_AT = "2026-12-23T00:00:00Z";

const fact = (category: string, key: string, value: unknown, sourceNote: string): TaxFactRow => ({
  id: `f-${key}`,
  userId: THEODRIN_USER_ID,
  taxYear: THEODRIN_TAX_YEAR,
  category,
  key,
  value,
  sourceNote,
  createdAt: CREATED_AT,
});

export const THEODRIN = {
  firstName: "Theodrin",
  lastName: "Maddock",
  ssn: "400-00-6741",
  street: "905 Harkness Street",
  city: "Clovis",
  state: "CA",
  zip: "93612",
};

const address = {
  line1: THEODRIN.street,
  city: THEODRIN.city,
  state: THEODRIN.state,
  zip: THEODRIN.zip,
};

/* After the sale he had his employer withhold more, so his withholding is over 90% of each tax. */
const w2: W2FactValue = {
  owner: "taxpayer",
  employerName: "Kings River Irrigation Controls Inc",
  employerEin: "00-0006741",
  employerAddress: { line1: "4400 Shaw Avenue", city: "Fresno", state: "CA", zip: "93722" },
  employee: {
    firstName: THEODRIN.firstName,
    lastName: THEODRIN.lastName,
    ssn: THEODRIN.ssn,
    address,
  },
  box1: 200000,
  box2: 95000,
  box3: 176100,
  box4: 10918.2,
  box5: 200000,
  box6: 2900,
  box15: "CA",
  box16: 200000,
  box17: 26000,
};

const PROPERTY_ID = "612-sycamore-avenue";
const RENTAL_KEY = makeRentalFactKey(PROPERTY_ID);

/* The Fresno house he rented out from 2014 until the sale: $12,000 of rent, $17,000 of expenses. */
const house: RentalFactValue = {
  owner: "taxpayer",
  propertyType: "single_family",
  address: { street: "612 Sycamore Avenue", city: "Fresno", state: "CA", zip: "93728" },
  fairRentalDays: 212,
  personalUseDays: 0,
  rentsReceived: 12000,
  expenses: {
    insurance: 1100,
    mortgageInterest: 5200,
    repairs: 2400,
    taxes: 3300,
    depreciationOrDepletion: 5000,
  },
  californiaDepreciation: 5000,
  activeParticipation: true,
  activeParticipationWhenLossArose: true,
  allInvestmentAtRisk: true,
  priorYearUnallowedLoss: 20000,
  disposedOfEntirely: true,
  qualifiedBusiness: false,
};

/* The key that ingest-1099-s makes: the filer, then the closing date and the street. */
const SALE_ID = "2025-08-08-612-sycamore-avenue";
const FILER = "san-joaquin-escrow-co";
export const FORM_KEY = makeForm1099SFactKey(FILER, SALE_ID);

export const form1099S: Form1099SFactValue = {
  filerName: "San Joaquin Escrow Co",
  filerTin: "00-0006742",
  box1: "2025-08-08",
  box2: 600000,
  box3: "612 Sycamore Avenue, Fresno, CA 93728",
};

/*
 * The sale as record-real-estate-sale writes it: the building and its land,
 * with the price and the $36,000 of selling expenses split 400,000 to 200,000.
 * Cost $320,000, $80,000 of it land; straight line depreciation $100,000.
 */
const sold = {
  dateAcquired: "2014-02-10",
  dateSold: "2025-08-08",
  form1099SKey: FORM_KEY,
  rentalId: PROPERTY_ID,
} as const;
const building: BusinessPropertySaleFactValue = {
  ...sold,
  description: "612 Sycamore Avenue, Fresno, CA (building)",
  kind: "section_1250",
  grossSalesPrice: 400000,
  costOrOtherBasis: 240000,
  expenseOfSale: 24000,
  depreciationAllowed: 100000,
};
const land: BusinessPropertySaleFactValue = {
  ...sold,
  description: "612 Sycamore Avenue, Fresno, CA (land)",
  kind: "land",
  grossSalesPrice: 200000,
  costOrOtherBasis: 80000,
  expenseOfSale: 12000,
};

const idFact = (suffix: string, value: string) =>
  identityFact({ userId: THEODRIN_USER_ID, taxYear: THEODRIN_TAX_YEAR, suffix, value });

export const theodrinFacts: TaxFactRow[] = [
  idFact("name.first", THEODRIN.firstName),
  idFact("name.last", THEODRIN.lastName),
  idFact("ssn", THEODRIN.ssn),
  idFact("dob", "06/19/1976"),
  idFact("address.street", THEODRIN.street),
  idFact("address.city", THEODRIN.city),
  idFact("address.state", THEODRIN.state),
  idFact("address.zip", THEODRIN.zip),
  idFact("address.county", "Fresno"),
  idFact("occupation", "Controls engineer"),
  idFact("phone", "559-555-0174"),
  fact("wages", makeW2FactKey("kings-river"), w2, "W-2 from Kings River Irrigation Controls."),
  fact("other", FORM_KEY, form1099S, "docs/01-1099-s-san-joaquin-escrow.pdf"),
  fact(
    "estimated_payments",
    CA_RETURN_AMOUNT_KEYS.withholding593,
    19980,
    "Form 593 from San Joaquin Escrow, line 37: 3.33% of $600,000.",
  ),
  fact("rental", RENTAL_KEY, house, "Stated: rents and expenses to the sale; 2024 Form 8582."),
  fact(
    "rental",
    makeCaPassiveCarryoverKey(RENTAL_KEY),
    20000,
    "Stated: 2024 FTB 3801 Part VII, column (c).",
  ),
  fact("rental", RENTAL_KEYS.realEstateProfessional, false, "Stated: he works full time."),
  fact("rental", RENTAL_KEYS.paymentsRequire1099, false, "Stated: no payments needing a 1099."),
  fact(
    "other",
    makeBusinessPropertySaleFactKey(`${FILER}-${SALE_ID}-building`),
    building,
    "Stated: the 2014 and 2025 closing statements, the depreciation schedule and the county's land and building values.",
  ),
  fact(
    "other",
    makeBusinessPropertySaleFactKey(`${FILER}-${SALE_ID}-land`),
    land,
    "Stated: the same records.",
  ),
  fact(
    "other",
    SECTION_1231_KEYS.nonrecapturedLosses,
    0,
    "Stated: no Form 4797 loss in 2020 to 2024.",
  ),
  fact("health_coverage", "health_coverage.full_year_mec", true, "Stated: employer plan all year."),
  fact("other", CA_MISC_DEDUCTION_KEYS.investmentFees, 0, "Stated: no investment fees."),
  fact("other", "use_tax.owed_amount", 0, "Stated: no out-of-state purchases."),
];
