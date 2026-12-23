/*
 * The estimated tax facts on a whole return: a payment counts with or without
 * its day, and a value that no form can read is asked again, never counted as
 * nothing. Wren's return has none of these facts.
 */

import { describe, expect, it } from "vitest";
import {
  CA_ESTIMATED_TAX_PENALTY_KEYS,
  CA_FARMER_ESTIMATED_TAX_KEYS,
  CA_PAYMENT_KEYS,
  ESTIMATED_TAX_KEYS,
  estimatedTaxFactShape,
  FARMER_ESTIMATED_TAX_KEYS,
  makeAnnualizedPeriodFactKey,
  makeDatedWithholdingFactKey,
  makeEstimatedTaxPaymentFactKey,
} from "../../src/facts/index.js";
import type { TaxFactRow } from "../../src/facts/rows.js";
import { readyToFile } from "../../src/index.js";
import { scenarioHarness } from "../helpers/scenarioHarness.js";
import { loadScenario, scenarioNames } from "../scenarios/index.js";
import { wrenScenario as wren } from "../scenarios/synthetic/wren/index.js";

const { evaluate } = scenarioHarness(wren, { formId: "form-1040" });

const Q1 = makeEstimatedTaxPaymentFactKey("q1");
const Q2 = makeEstimatedTaxPaymentFactKey("q2");

const row = (key: string, value: unknown, category = "estimated_payments"): TaxFactRow => ({
  ...wren.facts[0]!,
  id: `f-${key}`,
  category,
  key,
  value,
});

const withFacts = (...facts: TaxFactRow[]) => evaluate([...wren.facts, ...facts]);
const refund = (run: ReturnType<typeof evaluate>) => run.line("line.34") as number;

describe("a 2025 estimated tax payment", () => {
  it("counts on line 26 as an amount alone, with no day", () => {
    const run = withFacts(row(Q1, 1000), row(Q2, { date: "2025-06-16", amount: 1000 }));
    expect(run.line("line.26")).toBe(2000);
    expect(refund(run)).toBe(refund(evaluate()) + 2000);
    expect(run.pending.pendingFacts).toEqual([]);
  });

  it("counts under its key, whatever category it was recorded in", () => {
    const run = withFacts(row(Q1, { date: "2025-04-15", amount: 1000 }, "other"));
    expect(run.line("line.26")).toBe(1000);
  });

  it("is taken back by a 0 under its key", () => {
    const run = withFacts(row(Q1, 0), row(Q2, { date: "2025-06-16", amount: 0 }));
    expect(run.line("line.26")).toBeUndefined();
    expect(run.pending.pendingFacts).toEqual([]);
  });
});

describe("a saved value that no form can read", () => {
  it.each<[string, unknown]>([
    [Q1, null],
    [Q1, "1,000"],
    [Q1, -1000],
    [Q1, [1000]],
    [Q1, { date: "2025-04-15" }],
    [Q1, { date: "2025-04-15", amount: "1000" }],
    [Q1, { date: 20250415, amount: 1000 }],
    [ESTIMATED_TAX_KEYS.priorYearOverpaymentApplied, "2,000"],
    [ESTIMATED_TAX_KEYS.extensionPayment, "2000"],
    [ESTIMATED_TAX_KEYS.waiverRequest, "yes"],
    [makeDatedWithholdingFactKey("2025-12"), 500],
    [makeAnnualizedPeriodFactKey("a"), 40000],
    [FARMER_ESTIMATED_TAX_KEYS.underpaymentDueToDisaster, "yes"],
    [CA_PAYMENT_KEYS.estimatedTax, "3,000"],
  ])("%s = %j is a pending fact", (key, value) => {
    const run = withFacts(row(key, value));
    expect(run.pending.pendingFacts).toContain(key);
    expect(readyToFile(run.pending)).toBe(false);
  });
});

describe("the shape of each estimated tax fact", () => {
  it("is stated for every key a form reads", () => {
    const keys = [
      ESTIMATED_TAX_KEYS,
      FARMER_ESTIMATED_TAX_KEYS,
      CA_PAYMENT_KEYS,
      CA_FARMER_ESTIMATED_TAX_KEYS,
      CA_ESTIMATED_TAX_PENALTY_KEYS,
    ].flatMap((group) => Object.values<string>(group));
    /* paymentOn is the stem of one key for each payment, not a key. */
    const shapeless = keys.filter((key) => estimatedTaxFactShape(key) === undefined);
    expect(shapeless).toEqual([CA_ESTIMATED_TAX_PENALTY_KEYS.paymentOn]);
  });

  it("fits every such fact of every scenario", async () => {
    const misfits: string[] = [];
    for (const name of scenarioNames()) {
      const { facts } = await loadScenario(name);
      for (const { key, value } of facts) {
        if (estimatedTaxFactShape(key)?.fits(value) === false) misfits.push(`${name}: ${key}`);
      }
    }
    expect(misfits).toEqual([]);
  }, 120_000);
});
