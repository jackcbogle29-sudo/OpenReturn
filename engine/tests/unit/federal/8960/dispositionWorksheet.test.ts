/*
 * Form 8960 lines 5a to 5d, the Net Gains and Losses Worksheet, for an owner who
 * worked in the business
 * (irs-8960-inst-2025::sec::line-5b-net-gain-or-loss-from-disposition-of::b05 to ::b10):
 * line 5a has only the $3,000 of a net capital loss that is allowed, so line 2(i) takes
 * back the part of an excluded loss that is carried to 2026. Single, Florida, wages of
 * 400,000; every row was worked by hand on the worksheet before the engine ran.
 */

import { describe, expect, it } from "vitest";
import {
  CAPITAL_LOSS_CARRYOVER_KEYS,
  NET_INVESTMENT_INCOME_KEYS as KEYS,
  makeForm8949BoxDecisionKey,
  makeTradeFactKey,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { cadsuaneScenario as base } from "../../../scenarios/synthetic/cadsuane/index.js";
import { evaluateK1s, limitedPartner, row, shareholder } from "../passThrough/k1Return.js";

const harness = scenarioHarness(base);
const DECISIONS = [
  ...harness.decisionsWith("decisions.scope.has_reportable_sales", true),
  ...["interest", "stock"].map((id) =>
    harness.decision(makeForm8949BoxDecisionKey(id), "partII.boxF"),
  ),
];
const evaluate = (...facts: TaxFactRow[][]) => evaluateK1s(facts.flat(), DECISIONS);
const lineOf = (run: ReturnType<typeof evaluate>, line: string) =>
  run.value("form-8960", `0.line.${line}`);

const sale = (tradeId: string, gain: number) => [
  row("investment_income", makeTradeFactKey("private", tradeId), {
    tradeId,
    description: tradeId,
    dateAcquired: "05/01/2018",
    dateSold: "11/14/2025",
    proceeds: 700000 + gain,
    costBasis: 700000,
    noShareCount: true,
  }),
];
/* Her own stock, held as an investment. */
const stock = (gain: number) => (gain === 0 ? [] : sale("stock", gain));

/* All of her interest in a business she worked in: basis 650,000 + 50,000 of box 1. */
const interest = (gain: number) => [
  ...limitedPartner(
    [{ box: "1", amount: 50000 }],
    {
      materiallyParticipated: true,
      partnershipBasisAtStart: 650000,
      disposedOfEntirely: true,
      gainOnDisposition: gain,
      dispositionSaleKeys: [makeTradeFactKey("private", "interest")],
    },
    { finalK1: true, partnerType: "general" },
  ),
  ...sale("interest", gain),
];
const stated = (key: string, amount: number) => row("investment_income", key, amount);
const carriedIn = (amount: number) =>
  row("capital_gains", CAPITAL_LOSS_CARRYOVER_KEYS.longTerm, amount);

describe("Form 8960 lines 5a to 5d after the sale of a business the owner worked in", () => {
  it.each<[string, sold: number, stock: number, l5c: number, l5b: number | undefined, l5d: number]>(
    [
      // Schedule D line 16 -80,000, 77,000 to 2026: -3,000 - 77,000 + 80,000.
      ["a loss, most of it carried to 2026", -80000, 0, 80000, -77000, 0],
      // Line 16 -50,000, 47,000 to 2026: -3,000 - 47,000 + 80,000.
      ["a loss above her own gain", -80000, 30000, 80000, -47000, 30000],
      // Line 16 20,000, nothing to 2026.
      ["a loss below her own gain", -80000, 100000, 80000, undefined, 100000],
      // Line 16 -90,000, 87,000 to 2026, 80,000 of it the business's: her own loss gives the 3,000.
      ["a loss next to her own loss", -80000, -10000, 80000, -80000, -3000],
      // 20,000 of the loss is from the entity's investments.
      ["a loss, a part of it an investment's", -80000, 0, 60000, -60000, -3000],
      ["a gain", 500000, 0, -500000, undefined, 0],
      // Line 16 -100,000. The excluded gain is no loss, so 2(i) is 0; 503,000 of her own loss is allowed.
      ["a gain below her own loss", 500000, -600000, -500000, undefined, -503000],
    ],
  )("%s", (_name, sold, own, line5c, line5b, line5d) => {
    const answer = [stated(KEYS.partnershipDispositionAdjustment, line5c)];
    const run = evaluate(interest(sold), stock(own), answer);
    expect(lineOf(run, "5c")).toBe(line5c);
    expect(lineOf(run, "5b")).toBe(line5b);
    expect(lineOf(run, "5d")).toBe(line5d);
  });

  /* Worksheet line 2(h): what last year's line 2(i) took back, of the loss that is now carried in. */
  it.each<[string, sold: number, prior: number, l5b: number | undefined, l5d: number]>([
    // Line 5a 480,000: her own 20,000 of loss is left.
    ["a gain, none of the carryover excluded", 500000, 0, undefined, -20000],
    ["a gain, 15,000 of the carryover excluded", 500000, 15000, 15000, -5000],
    // Line 16 -100,000, 97,000 to 2026: 2(i) is 15,000 + 80,000, so 15,000 - 95,000.
    ["a loss, 15,000 of the carryover excluded", -80000, 15000, -80000, -3000],
  ])("with 20,000 of loss carried in: %s", (_name, sold, prior, line5b, line5d) => {
    const answer = [stated(KEYS.partnershipDispositionAdjustment, -sold), carriedIn(20000)];
    const waiting = evaluate(interest(sold), answer);
    expect(waiting.pending.pendingFacts).toContain(KEYS.excludedLossCarriedIn);
    for (const line of ["5b", "5d", "8"]) expect(lineOf(waiting, line)).toBeUndefined();
    const run = evaluate(interest(sold), answer, [stated(KEYS.excludedLossCarriedIn, prior)]);
    expect(run.pending.pendingFacts).not.toContain(KEYS.excludedLossCarriedIn);
    expect(lineOf(run, "5b")).toBe(line5b);
    expect(lineOf(run, "5d")).toBe(line5d);
  });

  /* Stock gain 100,000 less 20,000 carried in: only 5,000 of that loss was an investment's. */
  it("takes a stated line 2(h) with nothing sold from a business this year", () => {
    const facts = [stated(KEYS.excludedLossCarriedIn, 15000), carriedIn(20000)];
    const run = evaluate(stock(100000), facts);
    expect(lineOf(run, "5a")).toBe(80000);
    expect(lineOf(run, "5b")).toBe(15000);
    expect(lineOf(run, "5d")).toBe(95000);
  });

  /*
   * A section 1231 loss of 50,000 in a business she works in and a gain of 80,000 in one
   * she does not: 30,000 on Schedule D line 11, and with 100,000 of her own loss line 16 is
   * -70,000. Line 2(b) 50,000, line 2(i) -50,000: her own 20,000 of loss gives the 3,000.
   */
  it("a section 1231 loss that Schedule D nets with a capital loss", () => {
    const run = evaluate(
      limitedPartner([{ box: "10", amount: 80000 }]),
      shareholder([
        { box: "1", amount: 60000 },
        { box: "9", amount: -50000 },
      ]),
      stock(-100000),
      [row("other", "business_property_sale.nonrecaptured_section_1231_losses", 0)],
    );
    expect(lineOf(run, "5a")).toBe(-3000);
    expect(lineOf(run, "5b")).toBe(0);
    expect(lineOf(run, "5d")).toBe(-3000);
  });
});
