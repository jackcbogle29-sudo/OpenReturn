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
  type JurisdictionComparison,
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
  type PriorYearForm1040FactValue,
  type PriorYearScheduleDFactValue,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { ITEMIZE_KEY } from "../../deductions/closing";

/* False: no one is claimed. Cade's own fact, as deductions.life.<id> is: a person claimed has a dependent.<id>. */
export const DEPENDENTS_CLAIMED_KEY = "dependents.claimed";

interface Return {
  scenario: EvaluatedScenario;
  facts: ReadonlyMap<string, TaxFactRow>;
  /** The keys that last year's return on file shows an amount for, whatever is stated. */
  carriedOver: ReadonlySet<string>;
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
/* California joins registered domestic partners who file separate federal returns. */
const joint = (on: Return) => {
  const { filingStatus, californiaFilingStatus } = on.scenario.filingInfo;
  return every(on) && [filingStatus, californiaFilingStatus].includes("married_filing_jointly");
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
 * An amount that last year's return carries into this one. With the return on
 * file the engine derives it, or there is none, so nothing is asked. A stated
 * amount replaces the derived one, so a 0 stated before the return came in is
 * asked again when the return shows an amount.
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
    const onFile = on.facts.get(form);
    if (!stated || !isAmount(stated.value)) return onFile !== undefined && settles(on);
    const newest = onFile === undefined || stated.createdAt >= onFile.createdAt;
    return stated.value > 0 || newest || !on.carriedOver.has(key);
  },
});

/* A 2024 loss needs what its carryover is figured from: Schedule D with Form 1040 line 15, or the printed worksheet. */
function lossCarryoverKnown({ facts }: Return): boolean {
  const form1040 = facts.get(PRIOR_YEAR_RETURN_KEYS.form1040)!.value as PriorYearForm1040FactValue;
  const scheduleD = facts.get(PRIOR_YEAR_RETURN_KEYS.scheduleD)?.value as
    PriorYearScheduleDFactValue | undefined;
  const { line7 = 0, line15 } = form1040.lines;
  if (line7 >= 0 && (scheduleD?.line21 ?? 0) >= 0) return true;
  return scheduleD !== undefined && (line15 ?? scheduleD.printedCarryover) !== undefined;
}

/*
 * The deductions a recorded choice gives up: the larger federal total when the
 * choice took the smaller, and California's itemized total when Schedule A,
 * which it starts from, does not file.
 */
function givenUp(on: Return, choice: "itemized" | "standard"): number[] {
  const { federal: us, ca } = on.scenario.deductions.comparison ?? {};
  const larger = (side: JurisdictionComparison) => Math.max(side.itemized, side.standard);
  return [
    ...(us && us[choice] < larger(us) ? [larger(us)] : []),
    ...(ca?.recommendation === "itemize" && !files(on, "schedule-a") ? [ca.itemized] : []),
  ];
}

/*
 * The choice must be the larger deduction on the amounts recorded so far, also
 * when a Form 1098 arrives after it. A taxpayer can still choose the smaller:
 * the decision's dissentingConsiderations then name what it gives up.
 */
function itemizeChoiceSettled(on: Return): boolean {
  const row = on.scenario.decisions.find(({ decisionKey }) => decisionKey === ITEMIZE_KEY);
  if (row?.decision !== "itemized" && row?.decision !== "standard") return false;
  const told = (row.dissentingConsiderations ?? "").replaceAll(",", "");
  return givenUp(on, row.decision).every((total) => told.includes(String(total)));
}

const LOSS_KEYS = Object.values(CAPITAL_LOSS_CARRYOVER_KEYS);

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
  { key: ITEMIZE_KEY, asked: federal, answered: itemizeChoiceSettled },
];

export const EVERY_RETURN_KEYS = QUESTIONS.map(({ key }) => key);

/* What the return waits for: the engine's pending inputs, and each of these questions still open. */
export function returnPendingInputs(scenario: EvaluatedScenario): PendingInputs {
  const pending = pendingInputs(scenario);
  const lastYear = scenario.facts.filter(({ key }) => key.startsWith("prior_year_return."));
  const on: Return = {
    scenario,
    facts: new Map(scenario.facts.map((fact) => [fact.key, fact])),
    carriedOver: new Set(
      priorYearWorkpaper({ ...scenario, facts: lastYear }).derivedFacts.map(({ key }) => key),
    ),
  };
  const open = QUESTIONS.filter((each) => each.asked(on) && !each.answered(on));
  const withOpen = (keys: string[], decisions: boolean) => {
    const added = open.filter(({ key }) => key.startsWith("decisions.") === decisions);
    return [...new Set([...keys, ...added.map(({ key }) => key)])].sort();
  };
  return {
    ...pending,
    pendingDecisions: withOpen(pending.pendingDecisions, true),
    pendingFacts: withOpen(pending.pendingFacts, false),
  };
}
