/*
 * One publicly traded partnership on two K-1s: units in two brokerage accounts, or
 * two spouses' on a joint return. "applied separately with respect to items
 * attributable to each publicly traded partnership"
 * (usc-26-2025::sec::s469::k-1), so the K-1s with one EIN are one pool. Single,
 * Florida, wages of 400,000; made-up entities. Every amount was worked by hand
 * before the engine ran, in the comment next to it.
 */

import { describe, expect, it } from "vitest";
import {
  makeForm8949BoxDecisionKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeTradeFactKey,
  type K1Box,
  type K1HoldingFactValue,
  type PartnershipK1FactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { cadsuaneScenario as base } from "../../../scenarios/synthetic/cadsuane/index.js";
import { evaluateK1s, row } from "./k1Return.js";

const harness = scenarioHarness(base);

/* The K-1 of one account; `sale` is the gain or loss on all of the account's units, whose basis was 30,000. */
function account(
  id: "first" | "second",
  boxes: K1Box[],
  { sale, ...answers }: K1HoldingFactValue & { sale?: number } = {},
  more: Partial<PartnershipK1FactValue> = {},
): TaxFactRow[] {
  const saleKey = makeTradeFactKey("private", id);
  const income = boxes.reduce((total, { amount }) => total + (amount ?? 0), 0);
  const sold: K1HoldingFactValue = {
    partnershipBasisAtStart: 30000 - income,
    disposedOfEntirely: true,
    gainOnDisposition: sale,
    dispositionSaleKeys: [saleKey],
  };
  return [
    row("k1", makePartnershipK1FactKey(id), {
      form: "1065",
      entityName: "Saltgrass Pipelines LP",
      entityEin: "00-0008301",
      partnerType: "limited",
      publiclyTraded: true,
      boxes,
      ...more,
    }),
    row("k1", makeK1HoldingFactKey(id), {
      owner: "taxpayer",
      materiallyParticipated: false,
      allInvestmentAtRisk: true,
      partnershipBasisAtStart: 30000,
      ...(sale === undefined ? {} : sold),
      ...answers,
    }),
    ...(sale === undefined
      ? []
      : [
          row("investment_income", saleKey, {
            tradeId: id,
            description: "Units, Saltgrass Pipelines LP",
            dateAcquired: "05/01/2018",
            dateSold: "11/14/2025",
            proceeds: 30000 + sale,
            costBasis: 30000,
            noShareCount: true,
          }),
        ]),
  ];
}

const box1 = (amount: number): K1Box[] => [{ box: "1", amount }];

function evaluate(...facts: TaxFactRow[][]) {
  const rows = facts.flat();
  const sales = rows.flatMap(({ value }) => {
    const { tradeId } = value as { tradeId?: string };
    return tradeId === undefined ? [] : [tradeId];
  });
  const decisions = [
    ...harness.decisionsWith("decisions.scope.has_reportable_sales", sales.length > 0),
    ...sales.map((id) => harness.decision(makeForm8949BoxDecisionKey(id), "partII.boxF")),
  ];
  const run = evaluateK1s(rows, sales.length > 0 ? decisions : undefined);
  return {
    ...run,
    agi: run.value("form-1040", "line.11a"),
    /* Schedule E line 29: columns (g), (h) and (k). */
    line29: [
      run.value("schedule-e", "1.line.29b_totals_col_g"),
      run.value("schedule-e", "1.line.29a_totals_col_h"),
      run.value("schedule-e", "1.line.29a_totals_col_k"),
    ],
  };
}

describe("one publicly traded partnership on two K-1s", () => {
  it("nets the two: a net gain of 600", () => {
    const run = evaluate(account("first", box1(1000)), account("second", box1(-400)));
    expect(run.line29).toEqual([400, 400, 600]);
    expect(run.agi).toBe(400600);
  });

  it("shares the income of one with the loss of the other", () => {
    // 1,000 - 3,000: 1,000 of the loss is allowed.
    const run = evaluate(account("first", box1(1000)), account("second", box1(-3000)));
    expect(run.line29).toEqual([1000, 1000, undefined]);
    expect(run.agi).toBe(400000);
  });

  it("releases the losses only when the units in both accounts are sold", () => {
    // One account sold at a gain of 200: -1,000 + 200 - 500, so 200 of the losses is allowed.
    const first = account("first", box1(-1000), { sale: 200 });
    const half = evaluate(first, account("second", box1(-500)));
    expect(half.agi).toBe(400000);
    // Both sold, the second for its basis: every loss. 400,000 + 200 - 1,000 - 500.
    const both = evaluate(first, account("second", box1(-500), { sale: 0 }));
    expect(both.agi).toBe(398700);
  });

  /*
   * Item D says what the partnership is, so one K-1 of it that shows the mark is
   * enough: 1,000 + 5,000 is all net gain; -400 + 1,000 has 600 of it.
   */
  it("is publicly traded on both K-1s when item D was read on one", () => {
    const unmarked = { publiclyTraded: undefined };
    const income = evaluate(
      account("first", box1(1000)),
      account("second", box1(5000), {}, unmarked),
    );
    expect(income.line29).toEqual([undefined, undefined, 6000]);
    expect(income.agi).toBe(406000);
    const loss = evaluate(
      account("first", box1(1000), {}, unmarked),
      account("second", box1(-400)),
    );
    expect(loss.line29).toEqual([400, 400, 600]);
    expect(loss.agi).toBe(400600);
    expect(loss.pending.pendingFacts).toEqual([]);
  });
});

/*
 * The units of one account sold at a loss while the other keeps its units. The
 * loss is a deduction from the partnership's activities
 * (cfr-26-2025::sec::s1.469-2t::d-5-i, ::e-3-ii-A), so it is in the pool.
 */
describe("the units of one account sold at a loss", () => {
  it("is allowed in full while the partnership has an overall gain", () => {
    // 6,000 - 5,000 - 200 = 800 of net gain; Schedule D takes 3,000 of the 5,000.
    const run = evaluate(
      account("first", box1(6000), { sale: -5000 }),
      account("second", box1(-200)),
    );
    expect(run.line29).toEqual([200, 5200, 800]);
    expect(run.agi).toBe(402800);
  });

  it("is a gap when the pool has an overall loss: part of it is held back", () => {
    // 100 - 5,000 - 200: losses of 5,200 are allowed up to 100, whichever form they are on.
    const run = evaluate(
      account("first", box1(100), { sale: -5000 }),
      account("second", box1(-200)),
    );
    expect(run.agi).toBeUndefined();
    expect(run.gapOf("schedule-e", "1.line.29a_totals_col_h")).toMatch(
      /Saltgrass Pipelines LP.*another account.*Form 8949/,
    );
    // The same with nothing in the sold account's boxes 1 to 3.
    const interest = [{ box: "5", amount: 40 }];
    const noItems = evaluate(
      account("first", interest, { sale: -5000 }),
      account("second", box1(-200)),
    );
    expect(noItems.agi).toBeUndefined();
    expect(noItems.gapOf("schedule-e", "1.line.29a_totals_col_h")).toMatch(/Form 8949/);
    expect(noItems.value("form-1040", "line.2b")).toBe(40);
  });

  it("releases every loss when the other account is sold too", () => {
    // 400,000 + 100 - 200 - 3,000 of the net capital loss of 4,900.
    const run = evaluate(
      account("first", box1(100), { sale: -5000 }),
      account("second", box1(-200), { sale: 100 }),
    );
    expect(run.agi).toBe(396900);
  });

  it("is no passive loss when the partnership has no passive activity", () => {
    // A fund of interest and gains only: 400,000 + 100 + 50 - 3,000.
    const run = evaluate(
      account("first", [{ box: "5", amount: 100 }], { sale: -5000 }),
      account("second", [{ box: "5", amount: 50 }]),
    );
    expect(run.agi).toBe(397150);
  });
});

/* Its losses are on no row of Form 8582, so nobody can say which row a held-back one was on. */
describe("a loss of earlier years told as one number, with nothing in boxes 1 to 3", () => {
  const interest = [{ box: "5", amount: 20 }];
  const carriedLosses = { passive: 6000 };

  it("is released by the sale, and held back without one", () => {
    // 20 + 9,000 - 6,000.
    const sold = evaluate(account("first", interest, { sale: 9000, carriedLosses }));
    expect(sold.pending.pendingFacts).toEqual([]);
    expect(sold.agi).toBe(403020);
    const held = evaluate(account("first", interest, { carriedLosses, capitalContributions: 0 }));
    expect(held.pending.pendingFacts).toEqual([]);
    expect(held.agi).toBe(400020);
  });
});
