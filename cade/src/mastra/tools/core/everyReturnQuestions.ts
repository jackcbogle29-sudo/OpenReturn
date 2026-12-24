/*
 * The questions every return gets that no document and no form brings up: tax
 * already paid, a loss carried over, a dependent. The engine reads no answer as
 * none, so a question that was skipped looks like one answered no, and the
 * payment or credit drops off a return that reads as finished. Here each one is
 * a pending input until its key holds an answer. None is an answer: a fact of 0
 * or false, which every form reads as it reads no fact. The words of the
 * questions are in the every-return skill.
 */

import {
  pendingInputs,
  priorYearWorkpaper,
  type EvaluatedScenario,
  type PendingInputs,
} from "@openreturn/engine";
import {
  BLINDNESS_KEYS,
  CA_PAYMENT_KEYS,
  CAPITAL_LOSS_CARRYOVER_KEYS,
  ESTIMATED_TAX_KEYS,
  isDependentFactKey,
  isEstimatedTaxPaymentFactKey,
  makeEstimatedTaxPaymentFactKey,
  PRIOR_YEAR_RETURN_KEYS,
  STATE_INCOME_TAX_KEYS,
  type PriorYearForm1040FactValue,
  type PriorYearForm540FactValue,
  type PriorYearScheduleDFactValue,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { choiceStands, ITEMIZE_KEY } from "../../deductions/closing";

/* False: no one is claimed. Cade's own fact, as deductions.life.<id> is: a person claimed has a dependent.<id>. */
export const DEPENDENTS_CLAIMED_KEY = "dependents.claimed";

interface Return {
  scenario: EvaluatedScenario;
  facts: ReadonlyMap<string, TaxFactRow>;
  /** The return on file for the year before this one: an older one says nothing about what was carried here. */
  lastYear: {
    facts: ReadonlyMap<string, TaxFactRow>;
    /** The keys it shows an amount for, whatever is stated. */
    carriedOver: ReadonlySet<string>;
  };
}

interface Question {
  key: string;
  /** The returns it is asked on. */
  asked: (on: Return) => boolean;
  answered: (on: Return) => boolean;
}

const files = ({ scenario }: Return, ...formIds: string[]): boolean =>
  formIds.some((formId) => {
    const mustFile = scenario.forms.get(formId)?.mustFile;
    return mustFile?.ok === true && mustFile.value;
  });
const federal = (on: Return) => files(on, "form-1040");
const california = (on: Return) => files(on, "form-540", "form-540nr", "form-540-2ez");
const every = (on: Return) => federal(on) || california(on);
const JOINT = "married_filing_jointly";
/* California joins registered domestic partners who file separate federal returns. */
const joint = (on: Return) => {
  const { filingStatus, californiaFilingStatus } = on.scenario.filingInfo;
  return every(on) && [filingStatus, californiaFilingStatus].includes(JOINT);
};

/* A value of another shape ("5,000", -5000, "yes") reads as none on the forms, so it is no answer. */
const isAmount = (value: unknown): value is number => typeof value === "number" && value >= 0;

const amount = (key: string, asked: Question["asked"]): Question => ({
  key,
  asked,
  answered: ({ facts }) => isAmount(facts.get(key)?.value),
});
const yesOrNo = (key: string, asked: Question["asked"]): Question => ({
  key,
  asked,
  answered: ({ facts }) => typeof facts.get(key)?.value === "boolean",
});
const someKey = ({ facts }: Return, matches: (key: string) => boolean) =>
  [...facts.keys()].some(matches);

/*
 * Last year's return speaks for the filers of this one when both are joint or
 * neither is. A joint return needs both spouses' amounts, and a joint amount is
 * divided between separate returns: the loss goes to the spouse who had it
 * (irs-pub-544-2025::sec::treatment-of-capital-losses::b04).
 */
type LastYearReturn = PriorYearForm1040FactValue | PriorYearForm540FactValue;
function sameFilers({ scenario, lastYear }: Return, form: string): boolean {
  const filed = lastYear.facts.get(form)?.value as LastYearReturn | undefined;
  const form1040 = lastYear.facts.get(PRIOR_YEAR_RETURN_KEYS.form1040)?.value as
    PriorYearForm1040FactValue | undefined;
  const before = filed?.filingStatus ?? form1040?.filingStatus;
  const { filingStatus, californiaFilingStatus } = scenario.filingInfo;
  const now = form === PRIOR_YEAR_RETURN_KEYS.form540 ? californiaFilingStatus : filingStatus;
  return filed !== undefined && before !== undefined && (before === JOINT) === (now === JOINT);
}

/*
 * An amount that last year's return carries into this one. With the return on
 * file the engine derives it, or there is none, so nothing is asked. A stated
 * amount replaces the derived one, so a 0 stated before any page of the return
 * came in is asked again when the return shows an amount.
 */
const carried = (
  key: string,
  asked: Question["asked"],
  form: string,
  settles: (on: Return) => boolean = () => true,
): Question => ({
  key,
  asked,
  answered: (on) => {
    const stated = on.facts.get(key);
    if (!stated || !isAmount(stated.value)) return sameFilers(on, form) && settles(on);
    const pages = [...on.lastYear.facts.values()];
    const newest = pages.every(({ createdAt }) => stated.createdAt >= createdAt);
    return stated.value > 0 || newest || !on.lastYear.carriedOver.has(key);
  },
});

/* A 2024 loss needs what its carryover is figured from: Schedule D with Form 1040 line 15, or the printed worksheet. */
function lossCarryoverKnown({ lastYear: { facts } }: Return): boolean {
  const form1040 = facts.get(PRIOR_YEAR_RETURN_KEYS.form1040)!.value as PriorYearForm1040FactValue;
  const scheduleD = facts.get(PRIOR_YEAR_RETURN_KEYS.scheduleD)?.value as
    PriorYearScheduleDFactValue | undefined;
  const { line7 = 0, line15 } = form1040.lines;
  if (line7 >= 0 && (scheduleD?.line21 ?? 0) >= 0) return true;
  return scheduleD !== undefined && (line15 ?? scheduleD.printedCarryover) !== undefined;
}

const LOSS_KEYS = Object.values(CAPITAL_LOSS_CARRYOVER_KEYS);
const PAYMENT_TOTALS: string[] = [
  ESTIMATED_TAX_KEYS.priorYearOverpaymentApplied,
  ESTIMATED_TAX_KEYS.extensionPayment,
  CA_PAYMENT_KEYS.estimatedTax,
  CA_PAYMENT_KEYS.priorYearOverpaymentApplied,
  CA_PAYMENT_KEYS.extensionPayment,
];

const QUESTIONS: readonly Question[] = [
  ...LOSS_KEYS.map((key) =>
    carried(key, every, PRIOR_YEAR_RETURN_KEYS.form1040, lossCarryoverKnown),
  ),
  yesOrNo(BLINDNESS_KEYS.taxpayer, every),
  yesOrNo(BLINDNESS_KEYS.spouse, joint),
  {
    key: DEPENDENTS_CLAIMED_KEY,
    asked: every,
    answered: (on) =>
      on.facts.get(DEPENDENTS_CLAIMED_KEY)?.value === false || someKey(on, isDependentFactKey),
  },
  {
    /* Any payment answers it; one no form can read is pending under its own key. */
    key: makeEstimatedTaxPaymentFactKey("total"),
    asked: federal,
    answered: (on) => someKey(on, isEstimatedTaxPaymentFactKey),
  },
  carried(ESTIMATED_TAX_KEYS.priorYearOverpaymentApplied, federal, PRIOR_YEAR_RETURN_KEYS.form1040),
  amount(ESTIMATED_TAX_KEYS.extensionPayment, federal),
  amount(CA_PAYMENT_KEYS.estimatedTax, california),
  carried(CA_PAYMENT_KEYS.priorYearOverpaymentApplied, california, PRIOR_YEAR_RETURN_KEYS.form540),
  amount(CA_PAYMENT_KEYS.extensionPayment, california),
  {
    /*
     * Schedule A takes the state estimated tax by the day it was paid, not by its
     * year (line 5a), so what Form 540 counts does not answer for it.
     */
    ...amount(STATE_INCOME_TAX_KEYS.estimatedPayments, federal),
    asked: (on) => federal(on) && Number(on.facts.get(CA_PAYMENT_KEYS.estimatedTax)?.value) > 0,
  },
  { key: ITEMIZE_KEY, asked: federal, answered: ({ scenario }) => choiceStands(scenario) },
];

export const EVERY_RETURN_KEYS = QUESTIONS.map(({ key }) => key);

/* Why record-tax-facts does not take a value that is no answer. The payments have theirs in estimatedTaxFacts.ts. */
export function answerRefusal({ key, value }: { key: string; value?: unknown }) {
  const refuse = (holds: string) => `"${key}" holds ${holds}. Got ${JSON.stringify(value)}.`;
  if (LOSS_KEYS.some((loss) => loss === key) && !isAmount(value)) {
    return refuse("the loss carried over as a positive number in dollars, 0 for none");
  }
  if (PAYMENT_TOTALS.includes(key) && !isAmount(value)) {
    return refuse("one total, a number in dollars, 0 for none");
  }
  if (Object.values<string>(BLINDNESS_KEYS).includes(key) && typeof value !== "boolean") {
    return refuse("true or false");
  }
  if (key === DEPENDENTS_CLAIMED_KEY && value !== false) {
    return refuse("only false, for no one. Record each person they claim with record-dependent");
  }
  return undefined;
}

/* What the return waits for: the engine's pending inputs, and each of these questions still open. */
export function returnPendingInputs(scenario: EvaluatedScenario): PendingInputs {
  const pending = pendingInputs(scenario);
  const lastYear = scenario.facts.filter(
    ({ key, value }) =>
      key.startsWith("prior_year_return.") &&
      (value as LastYearReturn | null)?.returnYear === scenario.filing.taxYear - 1,
  );
  const { derivedFacts } = priorYearWorkpaper({ ...scenario, facts: lastYear });
  const byKey = (facts: TaxFactRow[]) => new Map(facts.map((fact) => [fact.key, fact]));
  const on: Return = {
    scenario,
    facts: byKey(scenario.facts),
    lastYear: {
      facts: byKey(lastYear),
      carriedOver: new Set(derivedFacts.map(({ key }) => key)),
    },
  };
  const questions = QUESTIONS.filter((each) => each.asked(on) && !each.answered(on));
  /* A deduction with one amount stated and another missing (a Form 1098 without its loan balance) could be the larger one. */
  const deductions = scenario.deductions.items.filter(
    ({ status }) => federal(on) && status === "open",
  );
  const open = [
    ...questions.map(({ key }) => key),
    ...deductions.flatMap(({ missing }) => missing),
  ];
  const withOpen = (keys: string[], decisions: boolean) => {
    const added = open.filter((key) => key.startsWith("decisions.") === decisions);
    return [...new Set([...keys, ...added])].sort();
  };
  return {
    ...pending,
    pendingDecisions: withOpen(pending.pendingDecisions, true),
    pendingFacts: withOpen(pending.pendingFacts, false),
    /* As for the engine's own inputs: an answer can still settle a gap. */
    notHandled: open.length > 0 ? [] : pending.notHandled,
  };
}
