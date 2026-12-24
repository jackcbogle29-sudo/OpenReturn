/*
 * An owner who answers the open questions of a K-1 (src/k1Questions/): each
 * question's fact with the answer in it. A test asks and answers until nothing
 * waits, so a wait with no question, or a question whose answer ends no wait,
 * stops it.
 */

import {
  BUSINESS_INTEREST_LIMIT_KEY,
  k1EntityIdOf,
  makeAtRiskFactKey,
  makeForm8949BoxDecisionKey,
  makeStockBasisFactKey,
  makeTradeFactKey,
  type K1Box,
  type K1HoldingFactValue,
} from "../../src/facts";
import type { K1AnswerField, K1Question } from "../../src/k1Questions";

export type FactRow = { key: string; value: unknown; category: string };

type Fields = Record<string, unknown>;

/* One owner: what they answer. A field left out has the answer of `QUIET`. */
export type Owner = Partial<K1HoldingFactValue>;

/* Nothing special: an investor who lost nothing earlier, sold nothing and works elsewhere. */
export const QUIET: Owner = {
  owner: "taxpayer",
  tradesFinancialInstruments: false,
  receivedForServices: false,
  businessCapitalGain: 0,
  materiallyParticipated: false,
  realEstateProfessional: false,
  activelyParticipated: false,
  activelyParticipatedWhenLossArose: false,
  netIncomeSource: "none",
  interestAcquiredBefore1990: false,
  disposedOfEntirely: false,
  disposedToSpouse: false,
  soldActivity: "business",
  paidOverTime: false,
  allInvestmentAtRisk: true,
  partnershipBasisAtStart: 60000,
  stockBasisAtStart: 60000,
  capitalContributions: 0,
  stockAcquiredAs: "purchased",
  loanBalanceAtStart: 0,
  newLoans: 0,
  debtBasisAtStart: 4000,
  foreignLiabilitiesAtStart: {},
  foreignLiabilitiesAtEnd: {},
  carriedLosses: {},
  carriedQualifiedBusinessLoss: 100,
  carriedLossYears: [{ year: 2024, loss: 300, qualified: 100 }],
  carriedPassiveQualifiedBusinessLoss: 0,
  partialDisposal: { date: "2025-06-30", basisAtStart: 1000, distributions: 0 },
  gainOnDisposition: 0,
  californiaCapitalGain: 1000,
  californiaSection1231Gain: 1000,
  californiaCapitalLossCarryover: 1000,
  californiaScheduleEAdjustment: 0,
  californiaInterestAdjustment: 0,
  californiaTaxExemptInterestAdjustment: 0,
  californiaDividendAdjustment: 0,
  otherStateTaxes: [],
};

/* What the paper says, and the answers that are facts of their own. */
const PAPER: Partial<Record<K1AnswerField, unknown>> = {
  section199A: {
    qualifiedBusinessIncome: 900,
    section1231Income: 0,
    w2Wages: 0,
    qualifiedPropertyUbia: 0,
    specifiedService: false,
  },
  scheduleK3: {
    foreignIncome: [{ country: "France", ordinaryDividends: 9000, foreignTax: 900 }],
    totalGrossIncome: 9000,
    otherParts: false,
    comparedWithK1: true,
  },
  foreignIncome: { grossIncome: 9000, country: "France", incomeKind: "dividends" },
};

/* A health plan names the K-1 it is under: the key goes in when the question is answered. */
const HEALTH_PLAN = "se_health_plan.";

const WHOLE_FACTS: ReadonlyArray<[prefix: string, category: string, value: unknown]> = [
  [
    "general_business_credit.k1_research.",
    "other",
    { eligibleSmallBusiness: false, attributableTaxableIncome: 5000 },
  ],
  ["k1_biodiesel_credit.", "k1", { safCredit: 0 }],
  [
    "low_income_housing_recapture.",
    "rental",
    {
      kind: "flow_through",
      building: {
        address: "2 Elm St",
        buildingIdentificationNumber: "TX-15-00001",
        placedInServiceDate: "2015-01-01",
      },
      priorYears: [{ taxYear: 2024, credit: 500 }],
      unusedCredits: 0,
      unusedCreditsFromAdditions: 0,
    },
  ],
  [HEALTH_PLAN, "health_coverage", { description: "The partnership's plan", healthPremiums: 700 }],
  ["pass_through.", "k1", false],
  ["investment_income.", "investment_income", 0],
  ["business_property_sale.", "other", 0],
  ["ca_payments.", "estimated_payments", 0],
  // The California basis of a sale: the federal 10,000.
  ["account.", "capital_gains", 10000],
  ["capital_gains.form_6781_loss_carryback", "capital_gains", { elects: false }],
  ["foreign_tax_credit.some_tax_not_creditable", "foreign", false],
  ["foreign_tax_credit.tax_not_creditable.", "foreign", 100],
  ["ca_pte_elective_credit.", "state_local_tax", { entityName: "Acme", entityId: "1", credit: 90 }],
  ["prior_year.ca_pte_elective_credit_carryover_through_smllc", "state_local_tax", false],
  ["prior_year.ca_pte_elective_credit_carryover", "state_local_tax", 40],
  ["ca_withholding.", "estimated_payments", 0],
  ["ca_amt.adjustment.", "other", 0],
  ["ca_passive.prior_year_unallowed_loss.", "rental", 0],
  ["business_loss_limit.k1_rental_trade_or_business.", "other", false],
  ["business_loss_limit.business_capital_gain", "other", 0],
  ["ca_business_loss_limit.", "other", 0],
  ["rental.payments_require_1099", "rental", false],
  ["ca_540nr.california_amount.", "state_local_tax", 0],
  [
    BUSINESS_INTEREST_LIMIT_KEY,
    "other",
    { averageAnnualGrossReceipts: 1000, taxShelter: false, passThroughsSubjectToLimit: true },
  ],
];

const isRecord = (value: unknown): value is Fields => typeof value === "object" && value !== null;

/* What the statement calls a line: a trust's tax, the business that sold the property, or nothing new. */
const kindOf = (form: unknown, { box }: K1Box): K1Box["kind"] =>
  form === "1041" ? "real_estate_tax" : box === "9" || box === "10" ? "business" : "information";

/* Every box printed STMT gets an amount, and every box a kind that has none. */
const readBoxes = (form: unknown, boxes: K1Box[], fields: K1AnswerField[]): K1Box[] =>
  boxes.map((box) => ({
    ...box,
    amount: box.amount ?? 700,
    ...(fields.includes("boxes.kind") ? { kind: box.kind ?? kindOf(form, box) } : {}),
  }));

/* The recorded value with the question's answers in it. */
function answered(question: K1Question, value: Fields, owner: Owner): Fields {
  const out: Fields = structuredClone(value);
  for (const field of question.fields) {
    if (field === "boxes.amount" || field === "boxes.kind") {
      out.boxes = readBoxes(out.form, out.boxes as K1Box[], question.fields);
    } else if (field === "liabilities") {
      out.liabilitiesAtStart ??= { recourse: 100 };
      out.liabilitiesAtEnd ??= { recourse: 100 };
    } else if (field === "section199A" && isRecord(out.section199A)) {
      out.section199A = { ...(PAPER.section199A as Fields), ...out.section199A };
    } else if (field in PAPER) {
      out[field] = PAPER[field];
    } else if (field === "carriedLosses.passiveByItem") {
      const passive = owner.carriedLosses?.passive ?? 0;
      out.carriedLosses = {
        ...(out.carriedLosses as Fields),
        passiveByItem: { ordinaryBusinessLoss: passive },
      };
    } else if (field.startsWith("section163j.")) {
      out.section163j = { ...(out.section163j as Fields), [field.split(".")[1]]: 0 };
    } else if (field === "gainOnDisposition" || field === "dispositionSaleKeys") {
      // The sale's facts are added by saleOf.
    } else {
      out[field] = { ...QUIET, ...owner }[field as keyof Owner];
    }
  }
  return out;
}

/* The Form 7203 answers and the amounts at risk: a fact of the K-1's own. */
function ownFact(question: K1Question, value: Fields): Fields {
  const out: Fields = structuredClone(value);
  for (const field of question.fields) {
    const [, name, part] = field.split(".");
    if (field === "atRisk.simplified") {
      out.simplified = { adjustedBasisAtStart: 60000, increases: 0, decreases: 0 };
    } else if (name === "adjustments") {
      out.adjustments = { ...(out.adjustments as Fields), [part]: 0 };
    } else if (name === "loans") {
      out.loans = [{ kind: "formal_note", balanceAtStart: 5000, debtBasisAtStart: 5000 }];
    } else {
      out[name] = "Bought from a cousin";
    }
  }
  return out;
}

export const SALE_GAIN = 2500;

/* The sale of one interest, for its basis of 10,000 at that day (the K-1's worksheet): the Form 8949 row, its box, and the holding's gain and key. */
function saleOf(entityId: string, costBasis: number) {
  const tradeId = `${entityId}-interest`;
  const key = makeTradeFactKey("k1-interests", tradeId);
  return {
    holding: { gainOnDisposition: SALE_GAIN, dispositionSaleKeys: [key] },
    fact: {
      key,
      category: "investment_income",
      value: {
        tradeId,
        description: `Interest in ${entityId}`,
        dateAcquired: "05/01/2018",
        dateSold: "11/14/2025",
        proceeds: costBasis + SALE_GAIN,
        costBasis,
        noShareCount: true,
      },
    },
    decision: { decisionKey: makeForm8949BoxDecisionKey(tradeId), decision: "partII.boxF" },
  };
}

/* The basis of the sale: 10,000, and the K-1's own once the question says that the two differ. */
function saleBasisIn({ question }: K1Question): number {
  const [, worksheet] = /gives \$([\d,]+)\./.exec(question) ?? [];
  return worksheet === undefined ? 10000 : Number(worksheet.replaceAll(",", ""));
}

/* A fact of the return with the answers given before, and a partnership that is free of the interest limit. */
function withEarlier(value: Fields, before: Fields): Fields {
  const carried = before.partnershipCarryforwards as Fields[] | undefined;
  return {
    ...value,
    ...before,
    ...(carried && {
      partnershipCarryforwards: carried.map((each) => ({ ...each, partnershipExempt: true })),
    }),
  };
}

export interface Answers {
  facts: FactRow[];
  decisions: Array<{ decisionKey: string; decision: unknown }>;
}

/* The facts with one question answered. */
export function answer(answers: Answers, entityId: string, question: K1Question, owner: Owner) {
  const { factKey, fields } = question;
  const before = answers.facts.find((fact) => fact.key === factKey);
  const value = isRecord(before?.value) ? before.value : {};
  const put = (fact: FactRow) => {
    answers.facts = [...answers.facts.filter(({ key }) => key !== fact.key), fact];
  };
  if (fields[0] === "whole_fact") {
    const whole = WHOLE_FACTS.find(([prefix]) => factKey.startsWith(prefix));
    if (whole === undefined) throw new Error(`no test answer for ${factKey}`);
    const k1Key = answers.facts.find(({ key }) => k1EntityIdOf(key) === entityId)?.key;
    const under =
      whole[0] === HEALTH_PLAN
        ? { establishedUnder: { kind: "partnership", factKey: k1Key } }
        : undefined;
    put({
      key: factKey,
      category: whole[1],
      value: isRecord(whole[2]) ? withEarlier({ ...whole[2], ...under }, value) : whole[2],
    });
  } else if (
    factKey.startsWith(makeStockBasisFactKey("")) ||
    factKey.startsWith(makeAtRiskFactKey(""))
  ) {
    const category = factKey.startsWith(makeAtRiskFactKey("")) ? "other" : "k1";
    put({ key: factKey, category, value: ownFact(question, value) });
  } else {
    const sale = fields.includes("dispositionSaleKeys")
      ? saleOf(entityId, saleBasisIn(question))
      : undefined;
    put({
      key: factKey,
      category: "k1",
      value: { ...answered(question, value, owner), ...sale?.holding },
    });
    if (sale) {
      put(sale.fact);
      answers.decisions.push(sale.decision);
    }
  }
}
