/*
 * What the sixteen 1040bench-tb-* scenarios share. Each one is a public task of
 * 1040Bench: a taxpayer's note and documents, and the answer key of the federal
 * return. The README of each scenario names the source, the license and what
 * the facts add to the documents. The facts leave out a phone number and an
 * occupation, which the note and the documents mostly lack and no amount reads.
 */

import {
  AMT_KEYS,
  FILER_ITIN_KEYS,
  HSA_COVERAGE_KEYS,
  RENTAL_KEYS,
  SPOUSE_KEYS,
  makeEstimatedTaxPaymentFactKey,
  makeHsaDistributionFactKey,
  makeRentalFactKey,
  makeTradeFactKey,
  type HsaDistributionFactValue,
  type PartnershipK1FactValue,
  type RentalFactValue,
  type SCorporationK1FactValue,
  type TradeFactValue,
  type W2Address,
} from "../../src/facts/index.js";
import type { AIDecisionRow, TaxFactRow } from "../../src/facts/rows.js";
import type { ExpectedResults, Scenario } from "../types.js";
import { decisionRow } from "./fixtureBuilders.js";

const USER_ID = "1040bench-integration";
const TAX_YEAR = 2025;
const CREATED_AT = "2026-12-23T00:00:00Z";

/* The source of an answer: the taxpayer's own words. */
export const NOTE = "The taxpayer's note (docs/note.txt).";

export const fact = (
  category: string,
  key: string,
  value: unknown,
  sourceNote: string,
): TaxFactRow => ({
  id: `f-${key}`,
  userId: USER_ID,
  taxYear: TAX_YEAR,
  category,
  key,
  value,
  sourceNote,
  createdAt: CREATED_AT,
});

/* The documents print SSNs as XXX-XX-1234. The facts hold 900-00-1234, which could be an ITIN, so they say it is not. */
interface Person {
  firstName: string;
  middleInitial?: string;
  lastName: string;
  ssn: string;
}

/* The person of a W-2's boxes a, e and f, as the W-2 fact holds them. */
export interface Taxpayer extends Person {
  address: W2Address;
}

const identityFacts = (
  values: Record<string, string | boolean | undefined>,
  source: string,
): TaxFactRow[] =>
  Object.entries(values).flatMap(([key, value]) =>
    value === undefined ? [] : [fact("identity", key, value, source)],
  );

export const taxpayerFacts = (person: Taxpayer, dob: string): TaxFactRow[] =>
  identityFacts(
    {
      "identity.name.first": person.firstName,
      "identity.name.middle_initial": person.middleInitial,
      "identity.name.last": person.lastName,
      "identity.ssn": person.ssn,
      [FILER_ITIN_KEYS.taxpayer]: false,
      "identity.address.street": person.address.line1,
      "identity.address.apt": person.address.line2,
      "identity.address.city": person.address.city,
      "identity.address.state": person.address.state,
      "identity.address.zip": person.address.zip,
      "identity.dob": dob,
    },
    "W-2 boxes a, e and f; the note for the date of birth.",
  );

export const spouseFacts = (person: Person, dob: string): TaxFactRow[] =>
  identityFacts(
    {
      [SPOUSE_KEYS.firstName]: person.firstName,
      [SPOUSE_KEYS.middleInitial]: person.middleInitial,
      [SPOUSE_KEYS.lastName]: person.lastName,
      [SPOUSE_KEYS.ssn]: person.ssn,
      [FILER_ITIN_KEYS.spouse]: false,
      [SPOUSE_KEYS.dob]: dob,
    },
    "The note; README for the last name and the SSN.",
  );

/* Boxes 1 to 6 of every W-2 in the set but those of tb-14 and tb-16. */
export const W2_BOXES_1_TO_6 = {
  box1: 60000,
  box2: 6000,
  box3: 60000,
  box4: 3720,
  box5: 60000,
  box6: 870,
};

/* One fact per lot of a broker's statement, in the order printed; `shared` is what the lots have in common. */
export const saleFacts = <Shared extends Partial<TradeFactValue>>(
  account: string,
  source: string,
  shared: Shared,
  lots: Array<Omit<TradeFactValue, keyof Shared> & { tradeId: string }>,
): TaxFactRow[] =>
  lots.map((lot) =>
    fact(
      "investment_income",
      makeTradeFactKey(account, lot.tradeId),
      { ...shared, ...lot },
      source,
    ),
  );

/* The two HSAs of tb-01 and tb-04: the employer's is W-2 box 12 code W, the taxpayer's own is `bank`. */
export const hsaFacts = (
  account: string,
  bank: Pick<HsaDistributionFactValue, "payerName" | "payerTin">,
  source: string,
): TaxFactRow[] => [
  fact(
    "hsa",
    makeHsaDistributionFactKey(account, "code-1"),
    { ...bank, box1: 1100, box3: "1", box5: "HSA" } satisfies HsaDistributionFactValue,
    source,
  ),
  fact("hsa", HSA_COVERAGE_KEYS.coverageType, "family", NOTE),
  fact("hsa", HSA_COVERAGE_KEYS.coverageMonths, 12, NOTE),
  fact("hsa", HSA_COVERAGE_KEYS.ownContributions, 3000, NOTE),
  fact("hsa", HSA_COVERAGE_KEYS.distributionsAllQualified, true, NOTE),
];

/* The answers for a Form 3921 whose shares the taxpayer still holds (tb-01, tb-04, tb-13). */
export const isoAnswerFacts: TaxFactRow[] = [
  fact("other", AMT_KEYS.isoSharesHeldAtYearEnd, true, NOTE),
  fact("other", AMT_KEYS.isoVestedNothingPaid, true, "Not in the note: the ordinary case."),
];

/*
 * The rental of tb-03, tb-06 and tb-08: the same amounts at three addresses.
 * The rental's own Form 1098 gives the interest and the taxes, the note the rest.
 */
export const rentalFacts = (
  propertyId: string,
  address: RentalFactValue["address"],
  form1098: string,
): TaxFactRow[] => [
  fact(
    "rental",
    makeRentalFactKey(propertyId),
    {
      owner: "joint",
      propertyType: "single_family",
      address,
      fairRentalDays: 365,
      personalUseDays: 0,
      rentsReceived: 24000,
      expenses: { mortgageInterest: 8000, taxes: 4000, depreciationOrDepletion: 6000 },
      activeParticipation: true,
      allInvestmentAtRisk: true,
      priorYearUnallowedLoss: 0,
      disposedOfEntirely: false,
      qualifiedBusiness: false, // not in the note; the key has no Form 8995
    } satisfies RentalFactValue,
    `${form1098} (boxes 1 and 10); ${NOTE}`,
  ),
  fact("rental", RENTAL_KEYS.realEstateProfessional, false, NOTE),
  fact("rental", RENTAL_KEYS.paymentsRequire1099, false, NOTE),
];

/* Four payments of $1,000 for 2025 (tb-03, tb-08). The January 2025 payment was for 2024. */
export const estimatedPaymentFacts: TaxFactRow[] = [
  "2025-04-15",
  "2025-06-16",
  "2025-09-15",
  "2026-01-15",
].map((date, i) =>
  fact(
    "estimated_payments",
    makeEstimatedTaxPaymentFactKey(`q${i + 1}`),
    { date, amount: 1000 },
    NOTE,
  ),
);

/*
 * A Schedule K-1 (Form 1120-S). Every S corporation of the set has one
 * shareholder, 100 shares all year and no shareholder loans.
 */
export const soleShareholderK1 = (
  k1: Pick<SCorporationK1FactValue, "entityName" | "entityEin" | "boxes" | "amendedK1">,
): SCorporationK1FactValue => ({
  form: "1120-S",
  ...k1,
  allocationPercent: 100,
  sharesAtStart: 100,
  sharesAtEnd: 100,
  loansAtStart: 0,
  loansAtEnd: 0,
});

/*
 * A Schedule K-1 (Form 1065). Every partner of the set is a limited partner or
 * a member who is not a manager, has the same share of profit, loss and capital
 * (item J), and put in and took out nothing during the year (item L).
 */
export const limitedPartnerK1 = ({
  percent,
  capitalAtStart,
  netIncome,
  ...k1
}: Pick<
  PartnershipK1FactValue,
  "entityName" | "entityEin" | "boxes" | "liabilitiesAtStart" | "liabilitiesAtEnd"
> & { percent: number; capitalAtStart: number; netIncome: number }): PartnershipK1FactValue => ({
  form: "1065",
  ...k1,
  partnerType: "limited",
  profitPercent: percent,
  lossPercent: percent,
  capitalPercent: percent,
  capitalAccount: {
    beginning: capitalAtStart,
    currentYearNetIncome: netIncome,
    ending: capitalAtStart + netIncome,
  },
});

export const dec = (key: string, decision: unknown, rationale: string): AIDecisionRow =>
  decisionRow({ userId: USER_ID, taxYear: TAX_YEAR, key, decision, rationale });

/* Schedule D asks (tb-01, tb-03, tb-04, tb-05, tb-09, tb-11, tb-12). */
export const noOpportunityFund = dec(
  "decisions.scope.must_file_8997",
  false,
  "No qualified opportunity fund in the note or the documents.",
);

/* Part III of Schedule B asks (tb-01, tb-04). */
export const noForeignAccounts = [
  dec("decisions.scope.has_foreign_financial_account", false, "None in the note or the documents."),
  dec("decisions.scope.has_foreign_trust", false, "None in the note or the documents."),
];

/* The filing status box that each status of the key checks on Form 1040. */
const FILING_STATUS_BOX = {
  single: "form-1040.header.filing_status_single",
  married_filing_jointly: "form-1040.header.filing_status_mfj",
  married_filing_separately: "form-1040.header.filing_status_mfs",
  head_of_household: "form-1040.header.filing_status_hoh",
};

type FilingStatus = keyof typeof FILING_STATUS_BOX;

/* The answers that every task needs. `own` adds the task's other answers, and replaces a shared one. */
export const benchDecisions = (
  filingStatus: FilingStatus,
  own: AIDecisionRow[] = [],
): AIDecisionRow[] => {
  const shared = [
    dec("decisions.scope.must_file_federal", true, "The wages are over the filing threshold."),
    dec("decisions.scope.filing_status", filingStatus, NOTE),
    dec("decisions.scope.must_file_ca_540", false, "The answer key is the federal return only."),
    dec("decisions.scope.has_digital_assets", false, "None in the note or the documents."),
    dec(
      "decisions.refund.refund_full_overpayment_federal",
      true,
      "The note asks for no amount to be applied to 2026.",
    ),
  ];
  const ownKeys = new Set(own.map((row) => row.decisionKey));
  return [...shared.filter((row) => !ownKeys.has(row.decisionKey)), ...own];
};

/* `answerKey` of a task: the filing status, and the amount on each line of each form. */
export interface BenchKey {
  filingStatus: FilingStatus;
  /* By form, a form before the forms that read it; then by field id. */
  forms: Record<string, Record<string, number>>;
}

/* Lists each line with the reason it does not match yet (Scenario.knownMismatches). */
export const knownMismatches = (cause: string, fieldIds: string[]): Record<string, string> =>
  Object.fromEntries(fieldIds.map((fieldId) => [fieldId, cause]));

/*
 * The key totals covered sales with no adjustment on Schedule D lines 1a and 8a
 * (Exception 1). The engine lists every sale on Form 8949, so the same amounts
 * are on lines 1b and 8b (DECISION schedule-d-1). No dollar changes.
 */
export const SALES_ON_FORM_8949 =
  "Reporting choice, no dollars: the key uses Schedule D line 1a or 8a for covered sales with no adjustment; the engine lists them on Form 8949 (DECISION schedule-d-1).";

export const SCHEDULE_D_LINE_1A = [
  "schedule-d.0.line.1a_proceeds",
  "schedule-d.0.line.1a_cost",
  "schedule-d.0.line.1a_gain_loss",
];

export function benchScenario(
  scenario: Pick<Scenario, "name" | "description" | "facts" | "decisions" | "knownMismatches"> & {
    key: BenchKey;
  },
): Scenario {
  const { key, ...rest } = scenario;
  const expected = (formId: string, engineFields: Record<string, number>): ExpectedResults => ({
    engineFields,
    renderedText: {},
    renderedBlank: [],
    renderedChecked: formId === "form-1040" ? [FILING_STATUS_BOX[key.filingStatus]] : [],
  });
  return {
    ...rest,
    taxYear: TAX_YEAR,
    userId: USER_ID,
    forms: Object.entries(key.forms).map(([formId, engineFields]) => ({
      formId,
      expected: expected(formId, engineFields),
    })),
  };
}
