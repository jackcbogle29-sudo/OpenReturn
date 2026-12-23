/*
 * An interest in a partnership or an S corporation sold this year: the sale is a
 * Form 8949 row of its own, and the K-1's holding names it. Single, Florida,
 * wages of 400,000; made-up entities. Every amount was worked by hand before the
 * engine ran, in the comment next to it.
 */

import { describe, expect, it } from "vitest";
import {
  makeForm8949BoxDecisionKey,
  makeTradeFactKey,
  NET_INVESTMENT_INCOME_KEYS,
  type K1HoldingFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { cadsuaneScenario as base } from "../../../scenarios/synthetic/cadsuane/index.js";
import { evaluateK1s, limitedPartner, row, shareholder } from "./k1Return.js";

const harness = scenarioHarness(base);
const SALE_KEY = makeTradeFactKey("private", "interest");
const SALE_DECISIONS = [
  ...harness.decisionsWith("decisions.scope.has_reportable_sales", true),
  harness.decision(makeForm8949BoxDecisionKey("interest"), "partII.boxF"),
];

/* The sale of an interest held more than a year. */
const sale = (proceeds: number, costBasis: number): TaxFactRow =>
  row("investment_income", SALE_KEY, {
    tradeId: "interest",
    description: "Interest in the business",
    dateAcquired: "05/01/2018",
    dateSold: "11/14/2025",
    proceeds,
    costBasis,
    noShareCount: true,
  });
const sold = (gain: number): K1HoldingFactValue => ({
  disposedOfEntirely: true,
  gainOnDisposition: gain,
  dispositionSaleKeys: [SALE_KEY],
});

type Run = ReturnType<typeof evaluateK1s>;
const evaluate = (...facts: TaxFactRow[][]) => evaluateK1s(facts.flat(), SALE_DECISIONS);
const agi = (run: Run) => run.value("form-1040", "line.11a");
const form8960 = (run: Run, line: string) => run.value("form-8960", `0.line.${line}`);

describe("Form 8960 line 5c, the sale of a business the owner worked in", () => {
  const ADJUSTMENT = NET_INVESTMENT_INCOME_KEYS.partnershipDispositionAdjustment;

  /* Box 1 50,000, basis 50,000 + 50,000 = 100,000, sold for 600,000: a gain of 500,000. */
  const corporation = (holding: K1HoldingFactValue = {}) => [
    ...shareholder(
      [{ box: "1", amount: 50000 }],
      { ...sold(500000), disposedToSpouse: false, stockBasisAtStart: 50000, ...holding },
      { finalK1: true, sharesAtEnd: 0 },
    ),
    sale(600000, 100000),
  ];
  const stated = (amount: number) => [row("investment_income", ADJUSTMENT, amount)];

  it("waits for the adjustment, and the rest of the return does not", () => {
    const run = evaluate(corporation());
    // 400,000 + 50,000 + 500,000.
    expect(agi(run)).toBe(950000);
    expect(run.pending.pendingFacts).toContain(ADJUSTMENT);
    expect(form8960(run, "5a")).toBe(500000);
    for (const line of ["5c", "5d", "8", "12", "17"]) expect(form8960(run, line)).toBeUndefined();
  });

  it("takes the stated part of the gain out of net investment income", () => {
    // Nothing but business property: the whole gain comes out.
    const business = evaluate(corporation(), stated(-500000));
    expect(form8960(business, "5d")).toBe(0);
    expect(form8960(business, "17")).toBe(0);
    // 60,000 of the gain is for the corporation's investments: 3.8% of it.
    const mixed = evaluate(corporation(), stated(-440000));
    expect(form8960(mixed, "8")).toBe(60000);
    expect(form8960(mixed, "17")).toBe(2280);
    expect(mixed.pending.pendingFacts).not.toContain(ADJUSTMENT);
  });

  it("is asked of a partner who worked in the business, and of nobody whose gain counts in full", () => {
    // Basis 50,000 + 50,000, sold for 600,000.
    const partner = (holding: K1HoldingFactValue) =>
      evaluate(
        limitedPartner(
          [{ box: "1", amount: 50000 }],
          { ...sold(500000), ...holding },
          {
            finalK1: true,
            partnerType: "general",
          },
        ),
        [sale(600000, 100000)],
      );
    expect(partner({ materiallyParticipated: true }).pending.pendingFacts).toContain(ADJUSTMENT);
    // Sold by an investor, 50,000 + 500,000; by a trader, whose business income counts too.
    const investor = partner({ materiallyParticipated: false });
    expect(investor.pending.pendingFacts).not.toContain(ADJUSTMENT);
    expect(form8960(investor, "8")).toBe(550000);
    const trader = partner({ materiallyParticipated: true, tradesFinancialInstruments: true });
    expect(trader.pending.pendingFacts).not.toContain(ADJUSTMENT);
    expect(form8960(trader, "8")).toBe(550000);
  });
});
