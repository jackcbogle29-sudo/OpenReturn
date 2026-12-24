/*
 * Cade asks every filer about these payments, losses and conditions, and
 * records none as 0 or false (cade tools/core/everyReturnQuestions.ts). Every
 * form reads that as it reads no fact: no line changes, not even from blank to 0.
 */

import { describe, expect, it } from "vitest";
import {
  BLINDNESS_KEYS,
  CA_PAYMENT_KEYS,
  CAPITAL_LOSS_CARRYOVER_KEYS,
  ESTIMATED_TAX_KEYS,
  makeEstimatedTaxPaymentFactKey,
} from "../../src/facts/index.js";
import { evaluateScenario, pendingInputs } from "../../src/index.js";
import { loadScenario } from "../scenarios/index.js";

const NONE: Array<[key: string, value: 0 | false]> = [
  ...Object.values(CAPITAL_LOSS_CARRYOVER_KEYS).map((key): [string, 0] => [key, 0]),
  [BLINDNESS_KEYS.taxpayer, false],
  [BLINDNESS_KEYS.spouse, false],
  [makeEstimatedTaxPaymentFactKey("total"), 0],
  [ESTIMATED_TAX_KEYS.priorYearOverpaymentApplied, 0],
  [ESTIMATED_TAX_KEYS.extensionPayment, 0],
  ...Object.values(CA_PAYMENT_KEYS).map((key): [string, 0] => [key, 0]),
];

describe("a stated none", () => {
  it.each([
    ["alex", "Form 540"],
    ["wren", "a joint federal return"],
    ["jordan", "FTB 5805"],
    ["malind", "Form 540NR"],
  ])("changes no form of %s (%s)", async (name) => {
    const { taxYear, facts, decisions } = await loadScenario(name);
    const stated = new Set(facts.map((fact) => fact.key));
    const none = NONE.filter(([key]) => !stated.has(key)).map(([key, value]) => ({
      ...facts[0]!,
      id: `none-${key}`,
      category: "other",
      key,
      value,
    }));
    const run = (rows: typeof facts) => {
      const result = evaluateScenario({ filing: { id: name, taxYear }, facts: rows, decisions });
      return { forms: [...result.forms.values()], pending: pendingInputs(result) };
    };
    expect(run([...facts, ...none])).toEqual(run(facts));
  });
});
