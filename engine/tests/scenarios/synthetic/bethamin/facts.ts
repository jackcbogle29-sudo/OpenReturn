/*
 * A made-up couple in California (README.md): every name and amount is
 * invented. The W-2s, the four federal Schedules K-1 and the four California
 * ones are made PDFs in docs/ (generate-docs.ts). The California forms are not
 * facts of their own: their columns (c) and (d) answer the questions on the
 * holding facts below.
 */

import {
  CA_PAYMENT_KEYS,
  CA_RETURN_AMOUNT_KEYS,
  SPOUSE_KEYS,
  makeCaPassiveCarryoverKey,
  makeCaPteElectiveCreditFactKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeW2FactKey,
  type K1HoldingFactValue,
  type PartnershipK1FactValue,
  type SCorporationK1FactValue,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { identityFact } from "../../../helpers/fixtureBuilders.js";

export const BETHAMIN_USER_ID = "bethamin-synthetic";
export const BETHAMIN_TAX_YEAR = 2025;

const CREATED_AT = "2026-12-24T00:00:00Z";
const VERBAL = "Verbal, 2026-12-24";

const fact = (category: string, key: string, value: unknown, sourceNote: string): TaxFactRow => ({
  id: `f-${key}`,
  userId: BETHAMIN_USER_ID,
  taxYear: BETHAMIN_TAX_YEAR,
  category,
  key,
  value,
  sourceNote,
  createdAt: CREATED_AT,
});

export const HOME = { line1: "3316 Marisma Court", city: "San Diego", state: "CA", zip: "92117" };
export const BETHAMIN = { firstName: "Bethamin", lastName: "Zeami", ssn: "400-00-6790" };
export const SPOUSE = { firstName: "Orrin", lastName: "Zeami", ssn: "400-00-6791" };

/* Both work in San Diego; the State disability insurance (SDI) is 1.2% of all wages. */
export const bethaminW2: W2FactValue = {
  owner: "taxpayer",
  employerName: "Mission Estuary Biologics Inc",
  employerEin: "00-0006790",
  employerAddress: { line1: "5400 Tern Harbor Way", city: "San Diego", state: "CA", zip: "92121" },
  employee: { ...BETHAMIN, address: HOME },
  box1: 210000,
  box2: 42000,
  box3: 176100,
  box4: 10918.2,
  box5: 210000,
  box6: 3135,
  box13: { retirementPlan: false },
  box14: [{ label: "CA SDI", amount: 2520 }],
  box15: "CA",
  box16: 210000,
  box17: 14000,
};

export const spouseW2: W2FactValue = {
  owner: "spouse",
  employerName: "Pacific Mesa School of Design",
  employerEin: "00-0006791",
  employerAddress: { line1: "780 Eucalyptus Terrace", city: "La Mesa", state: "CA", zip: "91942" },
  employee: { ...SPOUSE, address: HOME },
  box1: 120000,
  box2: 18000,
  box3: 120000,
  box4: 7440,
  box5: 120000,
  box6: 1740,
  box13: { retirementPlan: false },
  box14: [{ label: "CA SDI", amount: 1440 }],
  box15: "CA",
  box16: 120000,
  box17: 7000,
};

const LIMITED = {
  form: "1065",
  finalK1: false,
  amendedK1: false,
  publiclyTraded: false,
  partnerType: "limited",
} as const;

/* An apartment building owned by an LLC that Bethamin manages with two friends. */
export const apartmentsK1: PartnershipK1FactValue = {
  ...LIMITED,
  entityName: "Kestrel Lane Apartments LLC",
  entityEin: "00-0006792",
  partnerType: "general",
  profitPercent: 30,
  lossPercent: 30,
  capitalPercent: 30,
  boxes: [{ box: "2", amount: -30000 }],
};

/* She does real work in it, but her main work is her job, so the rental stays passive. */
export const apartmentsHolding: K1HoldingFactValue = {
  owner: "taxpayer",
  materiallyParticipated: true,
  activelyParticipated: true,
  activelyParticipatedWhenLossArose: true,
  realEstateProfessional: false,
  allInvestmentAtRisk: true,
  partnershipBasisAtStart: 150000,
  capitalContributions: 0,
  carriedLosses: { passive: 4000 },
  californiaScheduleEAdjustment: 6000,
};

/* A brewery run by Orrin's sister. Orrin owns 10% and does no work there. */
export const breweryK1: SCorporationK1FactValue = {
  form: "1120-S",
  entityName: "Saltbush Brewing Inc",
  entityEin: "00-0006793",
  finalK1: false,
  amendedK1: false,
  allocationPercent: 10,
  boxes: [
    { box: "1", amount: 20000 },
    { box: "16", code: "D", amount: 5000 },
    { box: "17", code: "V" },
  ],
  section199A: {
    businessName: "Saltbush Brewing Inc",
    qualifiedBusinessIncome: 20000,
    w2Wages: 60000,
    qualifiedPropertyUbia: 0,
    specifiedService: false,
  },
};

export const breweryHolding: K1HoldingFactValue = {
  owner: "spouse",
  materiallyParticipated: false,
  netIncomeSource: "none",
  stockBasisAtStart: 60000,
  capitalContributions: 0,
  stockAcquiredAs: "original_shareholder",
  allInvestmentAtRisk: true,
  carriedLosses: {},
  californiaScheduleEAdjustment: -1000,
};

/*
 * A bond fund organized as a partnership. Of its taxable interest, $300 is from
 * U.S. Treasury bills, which California does not tax; of its tax-exempt
 * interest, $7,000 is from bonds of other states, which California taxes.
 */
export const bondFundK1: PartnershipK1FactValue = {
  ...LIMITED,
  entityName: "Lindero Municipal Bond Fund LP",
  entityEin: "00-0006794",
  profitPercent: 0.4,
  lossPercent: 0.4,
  capitalPercent: 0.4,
  boxes: [
    { box: "5", amount: 800 },
    { box: "18", code: "A", amount: 12000 },
    { box: "19", code: "A", amount: 12800 },
  ],
};

export const bondFundHolding: K1HoldingFactValue = {
  owner: "taxpayer",
  allInvestmentAtRisk: true,
  partnershipBasisAtStart: 300000,
  capitalContributions: 0,
  carriedLosses: {},
  californiaInterestAdjustment: -300,
  californiaTaxExemptInterestAdjustment: 7000,
};

/* A publicly traded pipeline partnership with the numbers of the FTB 3801 instructions' example. */
export const pipelineK1: PartnershipK1FactValue = {
  ...LIMITED,
  entityName: "Ridgeback Pipeline Partners LP",
  entityEin: "00-0006795",
  publiclyTraded: true,
  profitPercent: 0.001,
  lossPercent: 0.001,
  capitalPercent: 0.001,
  boxes: [{ box: "1", amount: 8000 }],
};

export const pipelineHolding: K1HoldingFactValue = {
  owner: "taxpayer",
  materiallyParticipated: false,
  allInvestmentAtRisk: true,
  partnershipBasisAtStart: 90000,
  capitalContributions: 0,
  carriedLosses: { passive: 3500 },
  californiaScheduleEAdjustment: -1000,
};

const APARTMENTS = "kestrel-lane-apartments";
const BREWERY = "saltbush-brewing";
const BOND_FUND = "lindero-municipal-bond-fund";
const PIPELINE = "ridgeback-pipeline-partners";

const idFact = (suffix: string, value: string) =>
  identityFact({ userId: BETHAMIN_USER_ID, taxYear: BETHAMIN_TAX_YEAR, suffix, value });

const spouseFact = (key: string, value: string) =>
  fact("identity", key, value, `${VERBAL}: Orrin's details.`);

/* Last year's California loss: FTB 3801 (2024) Part VII column (c). */
const californiaCarryover = (k1Key: string, amount: number, note: string) =>
  fact("rental", makeCaPassiveCarryoverKey(k1Key), amount, `${VERBAL}: ${note}`);

/* None of the entities chose to pay California's elective tax for its owners. */
const noElectiveCredit = (id: string, { entityName, entityEin }: K1Entity) =>
  fact(
    "state_local_tax",
    makeCaPteElectiveCreditFactKey(id),
    { entityName, entityId: entityEin, credit: 0 },
    `${VERBAL}: no such credit on the California Schedule K-1.`,
  );
type K1Entity = Pick<PartnershipK1FactValue, "entityName" | "entityEin">;

export const bethaminFacts: TaxFactRow[] = [
  idFact("name.first", BETHAMIN.firstName),
  idFact("name.last", BETHAMIN.lastName),
  idFact("ssn", BETHAMIN.ssn),
  idFact("dob", "03/22/1979"),
  idFact("address.street", HOME.line1),
  idFact("address.city", HOME.city),
  idFact("address.state", HOME.state),
  idFact("address.zip", HOME.zip),
  idFact("address.county", "San Diego"),
  idFact("occupation", "Biochemist"),
  idFact("phone", "619-555-0167"),
  spouseFact(SPOUSE_KEYS.firstName, SPOUSE.firstName),
  spouseFact(SPOUSE_KEYS.lastName, SPOUSE.lastName),
  spouseFact(SPOUSE_KEYS.ssn, SPOUSE.ssn),
  spouseFact(SPOUSE_KEYS.dob, "08/14/1981"),
  spouseFact(SPOUSE_KEYS.occupation, "Instructor"),
  fact(
    "wages",
    makeW2FactKey("mission-estuary-biologics"),
    bethaminW2,
    "W-2 (docs/01-w2-mission-estuary-biologics.pdf).",
  ),
  fact(
    "wages",
    makeW2FactKey("pacific-mesa-school"),
    spouseW2,
    "W-2 (docs/02-w2-pacific-mesa-school.pdf).",
  ),
  fact(
    "k1",
    makePartnershipK1FactKey(APARTMENTS),
    apartmentsK1,
    "Schedule K-1 (Form 1065) (docs/03-schedule-k1-kestrel-lane-apartments.pdf).",
  ),
  fact(
    "k1",
    makeK1HoldingFactKey(APARTMENTS),
    apartmentsHolding,
    `${VERBAL}, and Schedule K-1 (568) line 2 (docs/07-ca-schedule-k1-kestrel-lane-apartments.pdf).`,
  ),
  californiaCarryover(
    makePartnershipK1FactKey(APARTMENTS),
    2500,
    "2024 FTB 3801 Part VII column (c), the apartments.",
  ),
  fact(
    "k1",
    makeSCorporationK1FactKey(BREWERY),
    breweryK1,
    "Schedule K-1 (Form 1120-S) (docs/04-schedule-k1-saltbush-brewing.pdf).",
  ),
  fact(
    "k1",
    makeK1HoldingFactKey(BREWERY),
    breweryHolding,
    `${VERBAL}, and Schedule K-1 (100S) line 1 (docs/08-ca-schedule-k1-saltbush-brewing.pdf).`,
  ),
  californiaCarryover(
    makeSCorporationK1FactKey(BREWERY),
    0,
    "the brewery has made money every year.",
  ),
  fact(
    "k1",
    makePartnershipK1FactKey(BOND_FUND),
    bondFundK1,
    "Schedule K-1 (Form 1065) (docs/05-schedule-k1-lindero-municipal-bond-fund.pdf).",
  ),
  fact(
    "k1",
    makeK1HoldingFactKey(BOND_FUND),
    bondFundHolding,
    `${VERBAL}, and Schedule K-1 (565) with its statement (docs/09-ca-schedule-k1-lindero-municipal-bond-fund.pdf).`,
  ),
  fact(
    "k1",
    makePartnershipK1FactKey(PIPELINE),
    pipelineK1,
    "Schedule K-1 (Form 1065) (docs/06-schedule-k1-ridgeback-pipeline-partners.pdf).",
  ),
  fact(
    "k1",
    makeK1HoldingFactKey(PIPELINE),
    pipelineHolding,
    `${VERBAL}, and Schedule K-1 (565) line 1 (docs/10-ca-schedule-k1-ridgeback-pipeline-partners.pdf).`,
  ),
  californiaCarryover(
    makePartnershipK1FactKey(PIPELINE),
    5000,
    "her own 2024 worksheet; FTB 3801 has no line for a publicly traded partnership.",
  ),
  noElectiveCredit(APARTMENTS, apartmentsK1),
  noElectiveCredit(BREWERY, breweryK1),
  noElectiveCredit(PIPELINE, pipelineK1),
  fact(
    "estimated_payments",
    CA_PAYMENT_KEYS.k1EstimatedTax,
    0,
    `${VERBAL}: Schedule K-1 (100S) shows no estimated tax paid for Orrin.`,
  ),
  fact("estimated_payments", CA_RETURN_AMOUNT_KEYS.withholding592B, 0, `${VERBAL}: no Form 592-B.`),
  fact("health_coverage", "health_coverage.full_year_mec", true, `${VERBAL}: covered all year.`),
  fact("use_tax", "use_tax.owed_amount", 0, `${VERBAL}: no out-of-state purchases.`),
];
