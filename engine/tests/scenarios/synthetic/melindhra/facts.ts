/*
 * A made-up couple in Texas (README.md): every name and amount is invented. The
 * W-2s, the eight Schedules K-1 and the one Schedule K-3 are made PDFs in docs/
 * (generate-docs.ts).
 */

import {
  FOREIGN_TAX_CREDIT_KEYS,
  NET_INVESTMENT_INCOME_KEYS,
  PRIOR_YEAR_KEYS,
  SPOUSE_KEYS,
  attachmentFactKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeTrustK1FactKey,
  makeW2FactKey,
  type K1HoldingFactValue,
  type PartnershipK1FactValue,
  type TrustK1FactValue,
  type W2FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { identityFact } from "../../../helpers/fixtureBuilders.js";

export const MELINDHRA_USER_ID = "melindhra-synthetic";
export const MELINDHRA_TAX_YEAR = 2025;

const CREATED_AT = "2026-12-24T00:00:00Z";
const VERBAL = "Verbal, 2026-12-24";

const fact = (category: string, key: string, value: unknown, sourceNote: string): TaxFactRow => ({
  id: `f-${key}`,
  userId: MELINDHRA_USER_ID,
  taxYear: MELINDHRA_TAX_YEAR,
  category,
  key,
  value,
  sourceNote,
  createdAt: CREATED_AT,
});

export const HOME = { line1: "1904 Pecan Hollow Drive", city: "Austin", state: "TX", zip: "78746" };
export const MELINDHRA = { firstName: "Melindhra", lastName: "Vasquelle", ssn: "400-00-6795" };
export const SPOUSE = { firstName: "Corin", lastName: "Vasquelle", ssn: "400-00-6796" };

export const melindhraW2: W2FactValue = {
  owner: "taxpayer",
  employerName: "Barton Ridge Orthopedics PA",
  employerEin: "00-0006800",
  employerAddress: { line1: "910 Live Oak Parkway", city: "Austin", state: "TX", zip: "78735" },
  employee: { ...MELINDHRA, address: HOME },
  box1: 320000,
  box2: 72000,
  box3: 176100,
  box4: 10918.2,
  box5: 320000,
  box6: 5720,
  box13: { retirementPlan: false },
};

export const spouseW2: W2FactValue = {
  owner: "spouse",
  employerName: "Shoal Creek Systems Inc",
  employerEin: "00-0006801",
  employerAddress: { line1: "22 Limestone Way", city: "Austin", state: "TX", zip: "78758" },
  employee: { ...SPOUSE, address: HOME },
  box1: 180000,
  box2: 36000,
  box3: 176100,
  box4: 10918.2,
  box5: 180000,
  box6: 2610,
  box13: { retirementPlan: false },
};

type Boxes = PartnershipK1FactValue["boxes"];

/*
 * A limited partner's K-1 from a U.S. partnership, with 0.5% of it unless the K-1
 * says more. Each has a Schedule K-3 with their share of its gross income; only the
 * credit fund's shows foreign income.
 */
const partnership = (
  entityName: string,
  entityEin: string,
  totalGrossIncome: number,
  boxes: Boxes,
  more: Partial<PartnershipK1FactValue> = {},
): PartnershipK1FactValue => ({
  form: "1065",
  entityName,
  entityEin,
  finalK1: false,
  amendedK1: false,
  publiclyTraded: false,
  partnerType: "limited",
  profitPercent: 0.5,
  lossPercent: 0.5,
  capitalPercent: 0.5,
  scheduleK3Attached: true,
  scheduleK3: { foreignIncome: [], totalGrossIncome, otherParts: false },
  boxes,
  ...more,
});

/* An investor who only put money in; `basis` is the tax basis at the start of the year. */
const investor = (
  owner: "taxpayer" | "spouse",
  basis: number,
  more: K1HoldingFactValue = {},
): K1HoldingFactValue => ({
  owner,
  materiallyParticipated: false,
  netIncomeSource: "none",
  allInvestmentAtRisk: true,
  partnershipBasisAtStart: basis,
  capitalContributions: 0,
  carriedLosses: {},
  ...more,
});
const LANDLORD: K1HoldingFactValue = {
  realEstateProfessional: false,
  activelyParticipated: false,
};

export interface Fund {
  id: string;
  k1: PartnershipK1FactValue;
  holding: K1HoldingFactValue;
}

/*
 * A lender with loans in Canada: $8,000 of its interest, and all of the foreign
 * tax, is Canadian (Schedule K-3). Its interest is not from a lending business.
 */
export const creditFund: Fund = {
  id: "san-marcos-credit-fund",
  k1: partnership(
    "San Marcos Credit Fund LP",
    "00-0006802",
    40000,
    [
      { box: "1", amount: 1000 },
      { box: "5", amount: 10000 },
      { box: "21", amount: 800 },
    ],
    {
      scheduleK3: {
        foreignIncome: [{ country: "Canada", interest: 8000, foreignTax: 800 }],
        totalGrossIncome: 40000,
        otherParts: false,
      },
    },
  ),
  holding: investor("taxpayer", 180000),
};

const propertyFund: Fund = {
  id: "blanco-river-property-fund",
  k1: partnership("Blanco River Property Fund LP", "00-0006803", 17000, [
    { box: "2", amount: 2000 },
    { box: "6a", amount: 5000 },
    { box: "6b", amount: 4000 },
  ]),
  holding: investor("taxpayer", 90000, LANDLORD),
};

const growthFund: Fund = {
  id: "comal-growth-fund",
  k1: partnership("Comal Growth Fund II LP", "00-0006804", 12000, [
    { box: "1", amount: 3000 },
    { box: "8", amount: 3000 },
  ]),
  holding: investor("spouse", 75000),
};

const warehouseFund: Fund = {
  id: "llano-warehouse-fund",
  k1: partnership("Llano Warehouse Fund LP", "00-0006805", 35000, [
    { box: "2", amount: 4000 },
    { box: "9a", amount: 20000 },
  ]),
  holding: investor("spouse", 120000, LANDLORD),
};

/* A new apartment fund: its first years are losses. */
const apartmentFund: Fund = {
  id: "guadalupe-apartment-fund",
  k1: partnership("Guadalupe Apartment Fund LP", "00-0006806", 25000, [
    { box: "2", amount: -20000 },
  ]),
  holding: investor("taxpayer", 100000, LANDLORD),
};

/*
 * The statements of the two publicly traded partnerships: codes V and AA have no
 * entry on this return, and code Z states the qualified PTP income (section 199A).
 */
const STATEMENTS: Boxes = [
  { box: "20", code: "V" },
  { box: "20", code: "Z" },
  { box: "20", code: "AA" },
];
const tradedStatement = (businessName: string, qualifiedPtpIncome: number) => ({
  section199A: { businessName, qualifiedPtpIncome },
});
const TRADED = {
  publiclyTraded: true,
  profitPercent: 0.001,
  lossPercent: 0.001,
  capitalPercent: 0.001,
};

const midstream: Fund = {
  id: "permian-crest-midstream",
  k1: partnership(
    "Permian Crest Midstream LP",
    "00-0006807",
    60000,
    [{ box: "1", amount: -12000 }, ...STATEMENTS],
    { ...TRADED, ...tradedStatement("Permian Crest Midstream LP", -12000) },
  ),
  holding: investor("taxpayer", 40000, { netIncomeSource: undefined }),
};

const terminals: Fund = {
  id: "gulf-lantern-terminals",
  k1: partnership(
    "Gulf Lantern Terminals LP",
    "00-0006808",
    20000,
    [{ box: "1", amount: 5000 }, ...STATEMENTS],
    { ...TRADED, ...tradedStatement("Gulf Lantern Terminals LP", 5000) },
  ),
  holding: investor("spouse", 30000, { netIncomeSource: undefined }),
};

export const FUNDS = [
  creditFund,
  propertyFund,
  growthFund,
  warehouseFund,
  apartmentFund,
  midstream,
  terminals,
];

/*
 * A trust that Melindhra's grandmother made. It ended in 2025: it paid everything
 * out, and its last year's fees were more than its income. It passes on the rest
 * of the fees (code A), its unused capital losses (C, D), an estimated tax payment
 * and backup withholding (box 13), and tax-exempt interest (box 14).
 */
export const trustK1: TrustK1FactValue = {
  form: "1041",
  entityName: "Aurelle Vasquelle Family Trust",
  entityEin: "00-0006809",
  finalK1: true,
  amendedK1: false,
  finalYearOfEntity: true,
  isEstate: false,
  boxes: [
    { box: "11", code: "A", amount: 4000 },
    { box: "11", code: "C", amount: 2000 },
    { box: "11", code: "D", amount: 9000 },
    { box: "13", code: "A", amount: 5000 },
    { box: "13", code: "B", amount: 120 },
    { box: "14", code: "A", amount: 700 },
  ],
};
const TRUST = "aurelle-vasquelle-family-trust";

const idFact = (suffix: string, value: string) =>
  identityFact({ userId: MELINDHRA_USER_ID, taxYear: MELINDHRA_TAX_YEAR, suffix, value });

const spouseFact = (key: string, value: string) =>
  fact("identity", key, value, `${VERBAL}: Corin's details.`);

/* Its K-1 (docs/03 to docs/09, in this order) and the owner's answers about it. */
const fundFacts = ({ id, k1, holding }: Fund, index: number): TaxFactRow[] => [
  fact(
    "k1",
    makePartnershipK1FactKey(id),
    k1,
    `Schedule K-1 (Form 1065) (docs/0${index + 3}-schedule-k1-${id}.pdf).`,
  ),
  fact(
    "k1",
    makeK1HoldingFactKey(id),
    holding,
    `${VERBAL}: what they paid in, and last year's return.`,
  ),
];

export const melindhraFacts: TaxFactRow[] = [
  idFact("name.first", MELINDHRA.firstName),
  idFact("name.last", MELINDHRA.lastName),
  idFact("ssn", MELINDHRA.ssn),
  idFact("dob", "10/05/1976"),
  idFact("address.street", HOME.line1),
  idFact("address.city", HOME.city),
  idFact("address.state", HOME.state),
  idFact("address.zip", HOME.zip),
  idFact("occupation", "Physician"),
  idFact("phone", "512-555-0129"),
  spouseFact(SPOUSE_KEYS.firstName, SPOUSE.firstName),
  spouseFact(SPOUSE_KEYS.lastName, SPOUSE.lastName),
  spouseFact(SPOUSE_KEYS.ssn, SPOUSE.ssn),
  spouseFact(SPOUSE_KEYS.dob, "01/27/1975"),
  spouseFact(SPOUSE_KEYS.occupation, "Software engineer"),
  fact(
    "wages",
    makeW2FactKey("barton-ridge-orthopedics"),
    melindhraW2,
    "W-2 (docs/01-w2-barton-ridge-orthopedics.pdf).",
  ),
  fact(
    "wages",
    makeW2FactKey("shoal-creek-systems"),
    spouseW2,
    "W-2 (docs/02-w2-shoal-creek-systems.pdf).",
  ),
  ...FUNDS.flatMap(fundFacts),
  fact(
    "k1",
    makeTrustK1FactKey(TRUST),
    trustK1,
    "Schedule K-1 (Form 1041) (docs/10-schedule-k1-aurelle-vasquelle-family-trust.pdf).",
  ),
  fact("k1", makeK1HoldingFactKey(TRUST), { owner: "taxpayer" }, VERBAL),
  /* The K-1 goes with the return, because of its box 13 code B (1040/requiredAttachments.ts). */
  fact(
    "k1",
    attachmentFactKey("1040.schedule-k-1-withholding", TRUST),
    { documentId: "melindhra-trust-k1" },
    "The uploaded Schedule K-1 (docs/10-schedule-k1-aurelle-vasquelle-family-trust.pdf).",
  ),
  fact(
    "investment_income",
    NET_INVESTMENT_INCOME_KEYS.additionalModifications,
    3000,
    `${VERBAL}: the trustee's letter says that $3,000 of the $4,000 of fees is for the investments.`,
  ),
  fact(
    "foreign",
    FOREIGN_TAX_CREDIT_KEYS.someTaxNotCreditable,
    false,
    `${VERBAL}: Canada withheld the tax it may.`,
  ),
  fact("other", PRIOR_YEAR_KEYS.foreignTaxCarryoverPassive, 0, `${VERBAL}: no credit left over.`),
  fact("other", PRIOR_YEAR_KEYS.foreignLossAccounts, false, `${VERBAL}: no foreign losses.`),
];
