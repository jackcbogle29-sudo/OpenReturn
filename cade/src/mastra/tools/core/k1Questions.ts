/*
 * The engine's open K-1 questions (@openreturn/engine k1OpenQuestions) as Cade
 * gets them: the question for the user, and the tool and field that take the
 * answer. get-case-state returns them for every K-1, so they are there on any
 * day the user comes back; the two K-1 tools return them for the K-1 they wrote.
 */

import {
  k1OpenQuestions,
  pendingInputs,
  type EvaluatedScenario,
  type K1AnswerField,
  type K1Question,
} from "@openreturn/engine";
import {
  BUSINESS_INTEREST_LIMIT_KEY,
  BUSINESS_LOSS_LIMIT_KEYS,
  CA_AMT_ADJUSTMENT_CATEGORY,
  CA_AMT_CALIFORNIA_CATEGORY,
  CA_AMT_KEYS,
  CA_BUSINESS_LOSS_LIMIT_KEYS,
  CA_DISREGARDED_ENTITY_CREDIT_KEYS,
  CA_PAYMENT_KEYS,
  CA_PTE_CREDIT_CARRYOVER_KEY,
  CA_PTE_CREDIT_CARRYOVER_SMLLC_KEY,
  CA_RETURN_AMOUNT_KEYS,
  caCaliforniaAmountKey,
  FOREIGN_PARTNERSHIP_1099_OVERLAP_KEY,
  FOREIGN_TAX_CREDIT_KEYS,
  GENERAL_BUSINESS_CREDIT_KEYS,
  isK1FactKey,
  makeCaPassiveCarryoverKey,
  makeCaPteElectiveCreditFactKey,
  makeK1BiodieselCreditKey,
  makeK1RentalTradeOrBusinessKey,
  makeLowIncomeHousingRecaptureFactKey,
  makeSelfEmployedHealthPlanFactKey,
  makeTaxNotCreditableKey,
  NET_INVESTMENT_INCOME_KEYS,
  RENTAL_KEYS,
  SECTION_1231_KEYS,
  SECTION_1256_CARRYBACK_KEY,
  type K1HoldingFactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import type { Scope } from "../../db/appDb";
import { loadAndEvaluateScenario } from "../../loadScenario";

const PAPER = "ingest-schedule-k1 with onlyChanges true";
const OWNER = "record-k1-holding";
const TAX_FACTS = "record-tax-facts";

/* The answers whose path is the path of their field in record-k1-holding. */
type OwnerPath =
  | keyof K1HoldingFactValue
  | Extract<K1AnswerField, `section163j.${string}` | `stockBasis.${string}`>;

/* The other answers, and the owner's with more to say. A new kind of answer does not compile until it has its line here. */
export const RECORD: Record<Exclude<K1AnswerField, OwnerPath | "whole_fact">, string> &
  Partial<Record<OwnerPath, string>> = {
  owner: `${OWNER}: owner; when Part II names an IRA or another retirement account, notOnReturn alone, once the user has confirmed it`,
  "boxes.amount": `${PAPER}: boxes, each of these boxes with its amount`,
  tradesFinancialInstruments: `${OWNER}: tradesFinancialInstruments; when the statement's line is not trading after all, ${PAPER}, boxes, that box again with the right kind`,
  "boxes.kind": `${PAPER}: boxes, one entry for each line of the statement, with its amount, kind and description`,
  section199A: `${PAPER}: section199A, and moreSection199A for a second business, each with all its amounts`,
  scheduleK3: `${PAPER}: partnership.scheduleK3, sCorporation.scheduleK3 or foreignPartnership.scheduleK3, the one for the form, with all of its amounts; comparedWithK1 true in it when both papers were read again and are right`,
  liabilities: `${PAPER}: partnership.liabilitiesAtStart and partnership.liabilitiesAtEnd`,
  foreignIncome: `${PAPER}: trust.foreignIncome`,
  carriedLosses: `${OWNER}: carriedLosses; an empty object when there is none`,
  "carriedLosses.passiveByItem": `${OWNER}: carriedLosses, every carried amount again, with passiveByItem`,
  gainOnDisposition: `${OWNER}: interestSales, one entry for each purchase. When a Form 1099-B reported the sale, ingest that form first and pass brokerSales instead: each sale's fact key with the owner's tax basis, not the form's basis. When nothing was paid and there is no gain or loss, gainOnDisposition 0`,
  dispositionSaleKeys: `${OWNER}: interestSales or brokerSales, the same sales again with the right tax basis (in interestSales a partner's share of the debts goes into proceeds and into costBasis, never into one alone); or partnershipBasisAtStart, stockBasisAtStart, partialDisposal.basisAtStart or capitalContributions, when the recorded sale is right`,
  priceLeavesOutDebts: `${OWNER}: priceLeavesOutDebts true when the price has no debts in it; when it has them, interestSales, the same sales again with the share of the debts added to costBasis`,
  unrelatedSaleKeys: `${OWNER}: brokerSales with its key and the owner's tax basis for each lot of the interest (with disposedOfEntirely true, or partialDisposal for a part of the stock). Check the complete price with the owner. Include interestSales in the same call for any separate part sold without a broker. A correction of either part keeps the other. For a sale of a part of a partnership interest, ${PAPER}: partnership.decreasedBySale true. Use unrelatedSaleKeys only for the rows the owner identified as other sales, in the order shown`,
  partialDisposal: `${OWNER}: partialDisposal; for a sale also interestSales, or brokerSales when a Form 1099-B reported it; for a gift gainOnDisposition 0`,
  foreignLiabilitiesAtStart: `${OWNER}: foreignLiabilitiesAtStart and foreignLiabilitiesAtEnd; an empty object for no debts`,
  "stockBasis.loans": `${OWNER}: stockBasis.loans, one entry for each loan`,
  "atRisk.simplified": `${OWNER}: atRisk`,
  otherStateTaxes: `${OWNER}: otherStateTaxes, one entry for each state; an empty list for none. Tax on the user's own return to another state is not here: ${TAX_FACTS}, key other_state_tax.<two letters of the state>, category state_local_tax, value { state, taxPaid, otherStateAdjustedGrossIncome: the income that state taxed, items: [{ description, californiaAmount, otherStateAmount }] }, without the income of an entity that has its own entry for that state`,
};

/* The start of every key of Schedule CA (540NR) column E: "ca_540nr.california_amount.". */
const CALIFORNIA_AMOUNTS = caCaliforniaAmountKey("2b").slice(0, -"2b".length);

/* The start of every fact next to a recorded sale: only its California basis is asked here (californiaBasisKeyOf). */
const SALE_FACTS = "account.";

/*
 * The answers that are facts of their own: the category and the value that the
 * engine reads, by the start of the key.
 */
const WHOLE_FACTS: ReadonlyArray<[prefix: string, category: string, value: string]> = [
  [
    GENERAL_BUSINESS_CREDIT_KEYS.k1Research(""),
    "other",
    "{ eligibleSmallBusiness: boolean, attributableTaxableIncome: number }",
  ],
  [
    makeK1BiodieselCreditKey(""),
    "k1",
    "{ safCredit: number, agriBiodiesel?: { gallons: number, productiveCapacityGallons: number } }",
  ],
  [
    makeLowIncomeHousingRecaptureFactKey(""),
    "rental",
    '{ kind: "flow_through", building: { address, buildingIdentificationNumber, placedInServiceDate: "YYYY-MM-DD" }, priorYears: [{ taxYear, credit }], unusedCredits: number, unusedCreditsFromAdditions: number }',
  ],
  [
    makeSelfEmployedHealthPlanFactKey(""),
    "health_coverage",
    '{ description: string, establishedUnder: { kind: "partnership", factKey: the K-1\'s fact key }, healthPremiums: number, throughMarketplace?: true }',
  ],
  [FOREIGN_PARTNERSHIP_1099_OVERLAP_KEY, "k1", "true or false"],
  [FOREIGN_TAX_CREDIT_KEYS.someTaxNotCreditable, "foreign", "true or false"],
  [makeTaxNotCreditableKey(""), "foreign", "the amount, 0 for none"],
  [RENTAL_KEYS.paymentsRequire1099, "rental", "true or false"],
  [RENTAL_KEYS.filedRequired1099s, "rental", "true or false"],
  [SECTION_1231_KEYS.nonrecapturedLosses, "other", "the amount, positive"],
  [NET_INVESTMENT_INCOME_KEYS.trustMagiAdjustment, "investment_income", "the amount"],
  [NET_INVESTMENT_INCOME_KEYS.additionalModifications, "investment_income", "the amount"],
  [
    NET_INVESTMENT_INCOME_KEYS.partnershipDispositionAdjustment,
    "investment_income",
    "the part of the gain from the operating business as a negative amount (the part of a loss as a positive one), over all such sales; 0 when none of it is from the operating business",
  ],
  [NET_INVESTMENT_INCOME_KEYS.excludedLossCarriedIn, "investment_income", "the amount, positive"],
  [SECTION_1256_CARRYBACK_KEY, "capital_gains", "{ elects: boolean, amount?: number }"],
  [
    makeCaPteElectiveCreditFactKey(""),
    "state_local_tax",
    "{ entityName: string, entityId: the entity's California corporation number, or its Secretary of State file number or EIN, credit: number (0 if none), throughDisregardedSmllc: boolean }. For a credit, ask if it came through a single-member LLC disregarded for tax purposes. Record true if so, false for a direct holding",
  ],
  [CA_PTE_CREDIT_CARRYOVER_SMLLC_KEY, "state_local_tax", "true or false"],
  [
    CA_DISREGARDED_ENTITY_CREDIT_KEYS.taxOnIncome,
    "state_local_tax",
    "[{ entityName: string, taxOnIncome: number }], one per disregarded LLC that passed through a credit. Use the owner's stated California regular tax with that LLC's income less the regular tax without it, 0 for a loss or no increase",
  ],
  [CA_PTE_CREDIT_CARRYOVER_KEY, "state_local_tax", "the amount, 0 for none"],
  [CA_RETURN_AMOUNT_KEYS.withholding592B, "estimated_payments", "the amount"],
  [CALIFORNIA_AMOUNTS, "state_local_tax", "the amount"],
  [makeK1RentalTradeOrBusinessKey(""), "other", "true or false"],
  [BUSINESS_LOSS_LIMIT_KEYS.businessCapitalGain, "other", "the amount"],
  [CA_BUSINESS_LOSS_LIMIT_KEYS.businessCapitalGain, "other", "the amount"],
  [CA_BUSINESS_LOSS_LIMIT_KEYS.priorYearCarryover, "other", "the amount, positive, 0 for none"],
  [
    CA_BUSINESS_LOSS_LIMIT_KEYS.priorYearAdjustmentsIncluded,
    "other",
    "the amount, positive, 0 for none",
  ],
  [CA_PAYMENT_KEYS.k1EstimatedTax, "estimated_payments", "the amount"],
  [SALE_FACTS, "capital_gains", "the California basis of this sale, a number"],
  ["ca_amt.adjustment.", CA_AMT_ADJUSTMENT_CATEGORY, "the amount, 0 for none"],
  [
    CA_AMT_KEYS.amtiExclusion,
    CA_AMT_ADJUSTMENT_CATEGORY,
    "{ aggregateGrossReceipts: number, businessTaxableIncome: number, 0 when the sales are $1,000,000 or more }",
  ],
  ["ca_540nr.amt_california_amount.", CA_AMT_CALIFORNIA_CATEGORY, "the amount, 0 for none"],
  [makeCaPassiveCarryoverKey(""), "rental", "the amount, positive, 0 for none"],
  [
    BUSINESS_INTEREST_LIMIT_KEY,
    "other",
    "{ averageAnnualGrossReceipts: number, taxShelter: boolean, passThroughsSubjectToLimit?: boolean, partnershipCarryforwards?: [{ k1Key: the K-1's fact key, amount: number, partnershipExempt?: boolean }] }, with the answers it already has",
  ],
];

function wholeFactRecord(factKey: string): string {
  if (isK1FactKey(factKey)) return "ingest-schedule-k1, with the whole K-1 again";
  const known = WHOLE_FACTS.find(([prefix]) => factKey.startsWith(prefix));
  const shape = known === undefined ? "" : `, category ${known[1]}, value ${known[2]}`;
  return `${TAX_FACTS}: key ${factKey}${shape}`;
}

/* Where the answer to one question goes. */
export function recordOf({ fields, factKey, saleKeys = [] }: K1Question): string {
  const [first] = fields;
  if (first === "whole_fact") return wholeFactRecord(factKey);
  const record = RECORD[first as keyof typeof RECORD] ?? `${OWNER}: ${fields.join(" and ")}`;
  return saleKeys.length === 0 ? record : `${record}. The keys: ${saleKeys.join(", ")}`;
}

const openQuestion = z.object({ question: z.string(), record: z.string() });

export const openQuestionsField = z
  .array(openQuestion)
  .describe(
    "What this K-1 still needs, in the order to ask: the question in words for the user, and record: the tool and the field that take the answer. Never read record to the user.",
  );
export const notHandledField = z
  .array(z.string())
  .describe(
    "Why the return cannot take this K-1 yet, one reason each. Its lines stay blank. See the limits in the schedule-k1 skill.",
  );

export const partsNotHandledField = z
  .array(z.string())
  .describe(
    "The K-1 is on the return, but these lines of other forms cannot be figured because of it, one reason each. See the schedule-k1 skill.",
  );

export interface K1ForCade {
  entityId: string;
  entityName: string;
  openQuestions: Array<z.infer<typeof openQuestion>>;
  notHandled: string[];
  partsNotHandled: string[];
}

/* Every K-1 on the return with an open question, or with something the engine cannot take. */
export function openK1s(
  scenario: EvaluatedScenario,
  pendingFacts: ReadonlyArray<string>,
): K1ForCade[] {
  const { filingInfo, facts, forms } = scenario;
  return k1OpenQuestions({ filingInfo, facts, pendingFacts, forms }).map(
    ({ entityId, entityName, questions, notHandled, partsNotHandled }) => ({
      entityId,
      entityName,
      openQuestions: questions.map((question) => ({
        question: question.question,
        record: recordOf(question),
      })),
      notHandled,
      partsNotHandled,
    }),
  );
}

export type K1Progress = Omit<K1ForCade, "entityId" | "entityName"> & { questionsUnread?: string };

/*
 * The open questions of the K-1 a tool has just written. The fact is stored by
 * now, so a failure here must not read as a failed call: Cade would record the
 * K-1 again.
 */
export async function k1ProgressOf(
  scope: Scope,
  filing: { id: string; taxYear: number },
  entityId: string,
): Promise<K1Progress> {
  try {
    const scenario = await loadAndEvaluateScenario(scope, filing);
    const k1s = openK1s(scenario, pendingInputs(scenario).pendingFacts);
    const {
      openQuestions = [],
      notHandled = [],
      partsNotHandled = [],
    } = k1s.find((k1) => k1.entityId === entityId) ?? {};
    return { openQuestions, notHandled, partsNotHandled };
  } catch (error) {
    console.error("K-1 questions failed", error);
    return {
      openQuestions: [],
      notHandled: [],
      partsNotHandled: [],
      questionsUnread:
        "Recorded. The open questions could not be read: call get-case-state for them.",
    };
  }
}

/* The output fields both K-1 tools add. */
export const k1ProgressFields = {
  openQuestions: openQuestionsField,
  notHandled: notHandledField,
  partsNotHandled: partsNotHandledField,
  questionsUnread: z
    .string()
    .optional()
    .describe("Set when the K-1 is recorded but its open questions could not be read"),
};
