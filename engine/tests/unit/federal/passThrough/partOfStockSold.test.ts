/*
 * A part of the stock of an S corporation that the owner does not work in, sold: the gain
 * or loss is "part of the net income or net loss from the activity for the current year"
 * (irs-8582-inst-2025::sec::disposition-of-less-than-an-entire-interest::b01). Single,
 * Florida, wages of 400,000; made-up entities. 40 of 100 shares on June 30, their basis
 * 8,000 on January 1 and a part of box 1. Worked by hand before the engine ran.
 */

import { describe, expect, it } from "vitest";
import {
  makeForm8949BoxDecisionKey,
  makeLikeKindExchangeFactKey,
  makeTradeFactKey,
  type K1Box,
  type K1HoldingFactValue,
  type LikeKindExchangeFactValue,
} from "../../../../src/facts/index.js";
import type { TaxFactRow } from "../../../../src/facts/rows.js";
import { k1OpenQuestions } from "../../../../src/k1Questions/index.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { cadsuaneScenario as base } from "../../../scenarios/synthetic/cadsuane/index.js";
import {
  evaluateK1s,
  limitedPartner,
  ownRental,
  row,
  S_HOLDING_KEY,
  shareholder,
} from "./k1Return.js";

const harness = scenarioHarness(base);
const SALE_KEY = makeTradeFactKey("private", "shares");
const DECISIONS = [
  ...harness.decisionsWith("decisions.scope.has_reportable_sales", true),
  harness.decision(makeForm8949BoxDecisionKey("shares"), "partII.boxF"),
];

/* 1,000 in box 1: 40 of the 100 shares for 181 days are 24.8% of the year's share-days, so 248 of it. */
const BUSINESS: K1Box[] = [{ box: "1", amount: 1000 }];
const BASIS = 8248;

const partSold = (
  gain: number,
  answers: Partial<K1HoldingFactValue> = {},
  boxes = BUSINESS,
  basis = BASIS,
): TaxFactRow[] => [
  ...shareholder(
    boxes,
    {
      materiallyParticipated: false,
      netIncomeSource: "none",
      capitalContributions: 0,
      paidOverTime: false,
      partialDisposal: { date: "2025-06-30", basisAtStart: 8000, distributions: 0 },
      gainOnDisposition: gain,
      dispositionSaleKeys: [SALE_KEY],
      ...answers,
    },
    { sharesAtEnd: 60 },
  ),
  row("investment_income", SALE_KEY, {
    tradeId: "shares",
    description: "Dockside Press shares",
    dateAcquired: "05/01/2018",
    dateSold: "06/30/2025",
    proceeds: basis + gain,
    costBasis: basis,
    quantity: 40,
  }),
];

function evaluate(...facts: TaxFactRow[][]) {
  const run = evaluateK1s(facts.flat(), DECISIONS);
  const open = k1OpenQuestions({ ...run.result, pendingFacts: run.pending.pendingFacts });
  return {
    ...run,
    agi: run.value("form-1040", "line.11a"),
    line3: run.value("form-8582", "0.line.3_combined"),
    asked: open.flatMap(({ questions }) => questions.flatMap(({ fields }) => fields)),
    notHandled: open.flatMap(({ notHandled }) => notHandled).join(" "),
  };
}

describe("a gain on a part of the stock", () => {
  it("frees another activity's loss", () => {
    // 1,000 + 30,000 - 20,000.
    const run = evaluate(partSold(30000), limitedPartner([{ box: "1", amount: -20000 }]));
    expect(run.line3).toBe(11000);
    expect(run.agi).toBe(411000);
  });

  it("frees the corporation's own loss from 2024, and releases nothing more", () => {
    // 1,000 + 30,000 - 15,000.
    expect(evaluate(partSold(30000, { carriedLosses: { passive: 15000 } })).agi).toBe(416000);
    // 31,000 of the 50,000: the other 19,000 waits for the rest of the stock.
    const more = evaluate(partSold(30000, { carriedLosses: { passive: 50000 } }));
    expect(more.line3).toBe(-19000);
    expect(more.agi).toBe(400000);
  });

  it("frees nothing in a business that the owner works in", () => {
    const works = partSold(30000, { materiallyParticipated: true });
    const run = evaluate(works, limitedPartner([{ box: "1", amount: -20000 }]));
    expect(run.line3).toBe(-20000);
    expect(run.agi).toBe(431000);
  });
});

describe("a loss on a part of the stock", () => {
  it("counts in full next to passive income that covers it", () => {
    // 10,248 of the loss, 3,000 of it this year (Form 1040 line 7a): 1,000 + 20,000 - 3,000.
    const run = evaluate(partSold(-5000), limitedPartner([{ box: "1", amount: 20000 }]));
    expect(run.line3).toBe(16000);
    expect(run.agi).toBe(418000);
  });

  it("is a gap while Form 8582 holds back a part of it", () => {
    const run = evaluate(partSold(-5000));
    expect(run.line3).toBe(-4000);
    expect(run.agi).toBeUndefined();
    expect(run.notHandled).toMatch(/part of the stock was sold at a loss/);
    // Not the owner's business: a capital loss like any other.
    expect(evaluate(partSold(-5000, { materiallyParticipated: true })).agi).toBe(398000);
  });

  it("asks what the corporation did when the K-1 does not say", () => {
    const interest: K1Box[] = [{ box: "4", amount: 1000 }];
    const run = evaluate(partSold(-5000, {}, interest));
    expect(run.pending.pendingFacts).toContain(S_HOLDING_KEY);
    expect(run.asked).toContain("soldActivity");
    expect(run.agi).toBeUndefined();
    const investments = evaluate(partSold(-5000, { soldActivity: "investments" }, interest));
    expect(investments.agi).toBe(398000);
    const business = evaluate(partSold(-5000, { soldActivity: "business" }, interest));
    expect(business.notHandled).toMatch(/part of the stock was sold at a loss/);
  });
});

/* The gain on a rental given up in a like-kind exchange is not known from a sale fact (8582/rentalRows.ts). */
describe("a K-1's passive loss beside a rental that was exchanged", () => {
  const exchange: LikeKindExchangeFactValue = {
    givenUp: {
      description: "Rental house, 9 Elm Street, Tampa, FL",
      dateAcquired: "2012-06-18",
      dateTransferred: "2025-12-11",
      use: "business_or_rental",
      adjustedBasis: 140000,
      rentalId: "elm-street",
    },
    received: {
      description: "Rental house, 12 Oak Street, Tampa, FL",
      dateReceived: "2025-12-11",
      fairMarketValue: 260000,
    },
    cashReceived: 15000,
  };
  const loss = limitedPartner([{ box: "1", amount: -20000 }]);

  it("is a gap, and is held back with no exchange", () => {
    expect(evaluate(loss, ownRental(0)).agi).toBe(400000);
    const run = evaluate(loss, ownRental(0), [
      row("other", makeLikeKindExchangeFactKey("elm"), exchange),
    ]);
    expect(run.notHandled).toMatch(/other passive activities are not known/);
    expect(run.agi).toBeUndefined();
  });
});
