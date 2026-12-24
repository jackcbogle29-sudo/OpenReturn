/*
 * "None" to every question that every return gets (tools/core/everyReturnQuestions.ts),
 * as Cade records it: a fact of 0 or false for each. The desktop's sample return has them too.
 */

import {
  BLINDNESS_KEYS,
  CA_PAYMENT_KEYS,
  CAPITAL_LOSS_CARRYOVER_KEYS,
  ESTIMATED_TAX_KEYS,
  makeEstimatedTaxPaymentFactKey,
} from "@openreturn/engine/facts";
import type { loadScenario } from "@openreturn/engine/scenarios";

const none = (category: string, value: 0 | false, ...keys: string[]) =>
  keys.map((key) => ({ category, key, value, sourceNote: "The taxpayer said none" }));

export const NO_PERSONAL = [
  ...none("capital_gains", 0, ...Object.values(CAPITAL_LOSS_CARRYOVER_KEYS)),
  ...none("identity", false, BLINDNESS_KEYS.taxpayer),
  ...none("dependents", false, "dependents.claimed"),
];
export const NO_SPOUSE_BLIND = none("identity", false, BLINDNESS_KEYS.spouse);
export const NO_FEDERAL_PAYMENTS = none(
  "estimated_payments",
  0,
  makeEstimatedTaxPaymentFactKey("total"),
  ESTIMATED_TAX_KEYS.priorYearOverpaymentApplied,
  ESTIMATED_TAX_KEYS.extensionPayment,
);
export const NO_CALIFORNIA_PAYMENTS = none(
  "estimated_payments",
  0,
  CA_PAYMENT_KEYS.estimatedTax,
  CA_PAYMENT_KEYS.priorYearOverpaymentApplied,
  CA_PAYMENT_KEYS.extensionPayment,
);

export const EVERY_NONE = [
  ...NO_PERSONAL,
  ...NO_SPOUSE_BLIND,
  ...NO_FEDERAL_PAYMENTS,
  ...NO_CALIFORNIA_PAYMENTS,
];

export const keysOf = (facts: ReadonlyArray<{ key: string }>) =>
  facts.map((fact) => fact.key).sort();

type Scenario = Awaited<ReturnType<typeof loadScenario>>;

/* The scenario of a taxpayer who answered none to each. */
export function withEveryAnswer({ facts, ...scenario }: Scenario): Scenario {
  const stated = new Set(facts.map((fact) => fact.key));
  const none = EVERY_NONE.filter((fact) => !stated.has(fact.key));
  return {
    ...scenario,
    facts: [...facts, ...none.map((fact) => ({ ...facts[0]!, ...fact, id: `none-${fact.key}` }))],
  };
}
