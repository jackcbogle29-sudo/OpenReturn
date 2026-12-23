/*
 * A made-up married couple (README.md): every name, address and amount is
 * invented. The two Forms 1099-S and the Form 1098 are input documents
 * (generate-docs.ts); the two W-2s and the Form 593 are the boxes as the forms
 * would print them, and the rest is what the couple states.
 */

import {
  CA_MISC_DEDUCTION_KEYS,
  CA_RETURN_AMOUNT_KEYS,
  MORTGAGE_KEYS,
  SPOUSE_KEYS,
  makeForm1099SFactKey,
  makeW2FactKey,
  realEstateSaleKeyForForm,
  type Form1099SFactValue,
  type RealEstateSaleFactValue,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { identityFact } from "../../../helpers/fixtureBuilders.js";

export const ALIVIA_USER_ID = "alivia-synthetic";
export const ALIVIA_TAX_YEAR = 2025;

const CREATED_AT = "2026-12-23T00:00:00Z";

const fact = (category: string, key: string, value: unknown, sourceNote: string): TaxFactRow => ({
  id: `f-${key}`,
  userId: ALIVIA_USER_ID,
  taxYear: ALIVIA_TAX_YEAR,
  category,
  key,
  value,
  sourceNote,
  createdAt: CREATED_AT,
});

/* The new home, bought in June 2025 after the sale. */
export const HOME = {
  line1: "1175 Cottonwood Terrace",
  city: "Folsom",
  state: "CA",
  zip: "95630",
};
export const TAXPAYER = { firstName: "Alivia", lastName: "Renshaw", ssn: "400-00-6731" };
export const SPOUSE = { firstName: "Dorrin", lastName: "Renshaw", ssn: "400-00-6732" };

/* Social Security tax is 6.2% of box 3 and Medicare tax 1.45% of box 5; neither is paid over $200,000. */
const aliviaW2: W2FactValue = {
  owner: "taxpayer",
  employerName: "Granite Mesa Software Inc",
  employerEin: "00-0006731",
  employerAddress: { line1: "300 Capitol Mall", city: "Sacramento", state: "CA", zip: "95814" },
  employee: { ...TAXPAYER, address: HOME },
  box1: 190000,
  box2: 44000,
  box3: 176100,
  box4: 10918.2,
  box5: 190000,
  box6: 2755,
  box15: "CA",
  box16: 190000,
  box17: 16500,
};

const dorrinW2: W2FactValue = {
  owner: "spouse",
  employerName: "Folsom Lake Structural Engineers",
  employerEin: "00-0006732",
  employerAddress: { line1: "90 Natoma Street", city: "Folsom", state: "CA", zip: "95630" },
  employee: { ...SPOUSE, address: HOME },
  box1: 170000,
  box2: 38000,
  box3: 170000,
  box4: 10540,
  box5: 170000,
  box6: 2465,
  box15: "CA",
  box16: 170000,
  box17: 13500,
};

/* The two forms, on the keys that ingest-1099-s makes: the filer, then the closing date and the street. */
export const HOME_FORM_KEY = makeForm1099SFactKey(
  "sutter-pines-title-company",
  "2025-04-25-2368-larkspur-lane",
);
export const LOT_FORM_KEY = makeForm1099SFactKey(
  "gold-country-escrow-inc",
  "2025-09-12-0-meadow-creek-road",
);

export const homeForm: Form1099SFactValue = {
  filerName: "Sutter Pines Title Company",
  filerTin: "00-0006733",
  box1: "2025-04-25",
  box2: 1610000,
  box3: "2368 Larkspur Lane, San Mateo, CA 94403",
  box6: 2350,
};

/* The whole price, though Alivia owned half: each owner's form shows it. */
export const lotForm: Form1099SFactValue = {
  filerName: "Gold Country Escrow Inc",
  filerTin: "00-0006734",
  box1: "2025-09-12",
  box2: 480000,
  box3: "0 Meadow Creek Road, Nevada City, CA 95959",
};

/*
 * The San Mateo home: bought in August 2012 for $820,000 and $9,500 of closing
 * costs, a kitchen at $64,000 and a roof at $21,500, less $18,400 of
 * depreciation for Dorrin's home office of 2016 to 2019. The selling expenses:
 * commissions $80,500, and $9,900 of escrow, title and transfer tax.
 */
const homeSale: RealEstateSaleFactValue = {
  description: "2368 Larkspur Lane, San Mateo, CA",
  dateAcquired: "08/15/2012",
  dateSold: "04/25/2025",
  form1099SKey: HOME_FORM_KEY,
  basis: 896600,
  sellingExpenses: 90400,
  use: "main_home",
  mainHome: {
    ownershipTestMet: true,
    useTestMet: true,
    excludedGainOnAnotherHomeWithinTwoYears: false,
    spouseUseTestMet: true,
    spouseExcludedGainOnAnotherHomeWithinTwoYears: false,
    nonqualifiedUseAfter2008: false,
    depreciationAfterMay1997: 18400,
  },
};

/* Alivia's half of the lot that she and her brother inherited in 2021; each amount is her half. */
const lotSale: RealEstateSaleFactValue = {
  description: "Lot on Meadow Creek Road, Nevada City, CA",
  dateAcquired: "INHERITED",
  dateSold: "09/12/2025",
  form1099SKey: LOT_FORM_KEY,
  grossProceeds: 240000,
  basis: 205000,
  sellingExpenses: 15600,
  use: "investment",
  depreciation: 0,
};

const idFact = (suffix: string, value: string) =>
  identityFact({ userId: ALIVIA_USER_ID, taxYear: ALIVIA_TAX_YEAR, suffix, value });

const identity: TaxFactRow[] = [
  idFact("name.first", TAXPAYER.firstName),
  idFact("name.last", TAXPAYER.lastName),
  idFact("ssn", TAXPAYER.ssn),
  idFact("dob", "02/11/1980"),
  idFact("address.street", HOME.line1),
  idFact("address.city", HOME.city),
  idFact("address.state", HOME.state),
  idFact("address.zip", HOME.zip),
  idFact("address.county", "Sacramento"),
  idFact("occupation", "Software architect"),
  idFact("phone", "916-555-0163"),
  fact("identity", SPOUSE_KEYS.firstName, SPOUSE.firstName, "Stated by Alivia."),
  fact("identity", SPOUSE_KEYS.lastName, SPOUSE.lastName, "Stated by Alivia."),
  fact("identity", SPOUSE_KEYS.occupation, "Structural engineer", "Stated by Dorrin."),
  fact("identity", SPOUSE_KEYS.ssn, SPOUSE.ssn, "Dorrin's W-2, box a."),
  fact("identity", SPOUSE_KEYS.dob, "10/30/1978", "Stated by Dorrin."),
];

const documents: TaxFactRow[] = [
  fact("wages", makeW2FactKey("granite-mesa"), aliviaW2, "W-2 from Granite Mesa Software."),
  fact("wages", makeW2FactKey("folsom-lake"), dorrinW2, "W-2 from Folsom Lake Structural."),
  fact("other", HOME_FORM_KEY, homeForm, "docs/01-1099-s-sutter-pines-title.pdf"),
  fact("other", LOT_FORM_KEY, lotForm, "docs/02-1099-s-gold-country-escrow.pdf"),
  fact(
    "mortgage",
    MORTGAGE_KEYS.interestForm1098,
    21000,
    "docs/03-1098-american-river-home-loans.pdf, box 1; box 6 is empty.",
  ),
  fact(
    "mortgage",
    MORTGAGE_KEYS.outstandingPrincipalForm1098,
    600000,
    "docs/03-1098-american-river-home-loans.pdf, box 2.",
  ),
  fact(
    "mortgage",
    MORTGAGE_KEYS.originationDateForm1098,
    "06/20/2025",
    "docs/03-1098-american-river-home-loans.pdf, box 3: the loan that bought the Folsom home.",
  ),
  fact(
    "estimated_payments",
    CA_RETURN_AMOUNT_KEYS.withholding593,
    7992,
    "Form 593 from Gold Country Escrow, line 37: 3 1/3% of Alivia's $240,000, as the form rounds it.",
  ),
];

const answers: TaxFactRow[] = [
  fact(
    "capital_gains",
    realEstateSaleKeyForForm(HOME_FORM_KEY),
    homeSale,
    "Stated by Alivia and Dorrin: the 2012 and 2025 closing statements, the contractors' bills, the depreciation of their 2016 to 2019 returns, and the exclusion answers.",
  ),
  fact(
    "capital_gains",
    realEstateSaleKeyForForm(LOT_FORM_KEY),
    lotSale,
    "Stated by Alivia: half of the 2021 appraisal ($410,000) and half of the closing statement.",
  ),
  fact(
    "state_local_tax",
    "state_local_tax.real_estate",
    14200,
    "Stated: $6,445 on the San Mateo home in February, for January to June, and $7,755 on the Folsom home in December; before what the San Mateo buyer paid back at closing.",
  ),
  fact("state_local_tax", "state_local_tax.personal_property", 0, "Stated: none."),
  fact("state_local_tax", "state_local_tax.estimated_payments", 0, "Stated: none paid in 2025."),
  fact(
    "state_local_tax",
    "state_local_tax.prior_year_balance_paid",
    0,
    "Stated: no earlier year's state tax paid in 2025.",
  ),
  fact(
    "state_local_tax",
    "state_local_tax.allocable_to_investment_income",
    0,
    "Stated: they take no state tax against investment income on Form 8960.",
  ),
  fact("medical", "medical.expenses_total", 0, "Stated: none worth listing."),
  fact("charitable", "charitable.cash", 0, "Stated: none."),
  fact("charitable", "charitable.noncash", 0, "Stated: none."),
  fact("charitable", "charitable.carryover", 0, "Stated: none."),
  fact("health_coverage", "health_coverage.full_year_mec", true, "Stated: employer plan all year."),
  fact("other", CA_MISC_DEDUCTION_KEYS.investmentFees, 0, "Stated: no investment fees."),
  fact("other", "use_tax.owed_amount", 0, "Stated: no out-of-state purchases."),
];

export const aliviaFacts: TaxFactRow[] = [...identity, ...documents, ...answers];
