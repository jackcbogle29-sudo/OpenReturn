/*
 * The basis of an interest sold this year, next to the K-1's own worksheet: one
 * right amount for each way of selling, the owner's share of the partnership's
 * debts in it or not. A limited partner, single, Florida, wages of 400,000;
 * made-up entities. Every amount was worked by hand before the engine ran.
 */

import { describe, expect, it } from "vitest";
import {
  K1_INTEREST_ACCOUNT,
  makeForm8949BoxDecisionKey,
  makeTradeFactKey,
  type K1Box,
  type K1HoldingFactValue,
  type PartnershipK1FactValue,
} from "../../../../src/facts/index.js";
import { saleBasisDifference } from "../../../../src/federal/passThrough/saleBasis.js";
import { pendingInputs } from "../../../../src/index.js";
import { k1OpenQuestions } from "../../../../src/k1Questions/index.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { cadsuaneScenario as base } from "../../../scenarios/synthetic/cadsuane/index.js";
import { evaluateK1s, limitedPartner, LP_HOLDING_KEY, row } from "./k1Return.js";

const harness = scenarioHarness(base);
const DECISIONS = [
  ...harness.decisionsWith("decisions.scope.has_reportable_sales", true),
  harness.decision(makeForm8949BoxDecisionKey("interest"), "partII.boxF"),
];

/* What the owner told of a sale with no Form 1099-B, and a broker's sale. */
const OWN_SALE = K1_INTEREST_ACCOUNT;
const BROKER = "harbor-brokerage";

interface Sale {
  account: string;
  /* The price and the basis as recorded. */
  price: number;
  basis: number;
}

function sell(
  { account, price, basis }: Sale,
  boxes: K1Box[],
  holding: K1HoldingFactValue,
  k1: Partial<PartnershipK1FactValue>,
) {
  const key = makeTradeFactKey(account, "interest");
  const facts = [
    ...limitedPartner(
      boxes,
      {
        disposedOfEntirely: true,
        gainOnDisposition: price - basis,
        dispositionSaleKeys: [key],
        carriedLosses: {},
        capitalContributions: 0,
        paidOverTime: false,
        ...holding,
      },
      { finalK1: true, ...k1 },
    ),
    row("investment_income", key, {
      tradeId: "interest",
      description: "Interest in the business",
      dateAcquired: "05/01/2018",
      dateSold: "11/14/2025",
      proceeds: price,
      costBasis: basis,
      noShareCount: true,
    }),
  ];
  const run = evaluateK1s(facts, DECISIONS);
  const [entity] = run.result.filingInfo.passThroughEntities ?? [];
  const [asked] = k1OpenQuestions({
    ...run.result,
    pendingFacts: pendingInputs(run.result).pendingFacts,
  });
  return {
    agi: run.value("form-1040", "line.11a"),
    waits: run.pending.pendingFacts.includes(LP_HOLDING_KEY),
    worksheet: saleBasisDifference(entity)?.basis,
    question: asked?.questions.map(({ question }) => question).join(" "),
    gap: run.gapOf("schedule-e", "1.line.41_total_income_or_loss"),
  };
}

const nonrecourse = (start: number, end: number): Partial<PartnershipK1FactValue> => ({
  liabilitiesAtStart: { nonrecourse: start },
  liabilitiesAtEnd: { nonrecourse: end },
});

describe("the partner's share of the debts in the basis of the sale", () => {
  /*
   * Basis of 50,000 on January 1 with 8,000 of debts in it, box 1 -2,000: 48,000 at
   * the sale, 40,000 without the debts. Sold for 45,000 in money, so a gain of 5,000
   * either way: 400,000 - 2,000 + 5,000. Item K1 "should show the share that existed
   * immediately before the total disposition", and many a K-1 prints the 0 after it.
   */
  const LOSS = [{ box: "1", amount: -2000 }];
  const partner = (sale: Sale, end: number, answers: K1HoldingFactValue = {}) =>
    sell(sale, LOSS, answers, nonrecourse(8000, end));

  it.each([0, 8000])("counts them when the owner's price does (item K1 ends at %i)", (end) => {
    expect(partner({ account: OWN_SALE, price: 53000, basis: 48000 }, end).agi).toBe(403000);
    const short = partner({ account: OWN_SALE, price: 53000, basis: 40000 }, end);
    expect(short.waits).toBe(true);
    expect(short.agi).toBeUndefined();
    expect(short.worksheet).toBe(48000);
    expect(short.question).toMatch(/have that share in it\?.*must have them too: \$48,000/);
  });

  /*
   * 45,000 less 40,000, the debts in neither: the right gain. The question about the
   * basis alone would have made it 45,000 less 48,000, 8,000 of the gain gone.
   */
  it("asks if the owner's price has them, and takes a sale that leaves them out of both", () => {
    const cash = { account: OWN_SALE, price: 45000, basis: 40000 };
    const asked = partner(cash, 0);
    expect(asked.waits).toBe(true);
    expect(asked.question).toMatch(/a price of \$45,000 .* leaves out your \$8,000 share/);
    expect(asked.question).toMatch(/Does the \$45,000 have that share in it\?/);
    expect(asked.question).not.toMatch(/Which one is right/);
    expect(partner(cash, 0, { priceLeavesOutDebts: true }).agi).toBe(403000);
    // The price has them after all, so the basis is short.
    const inPrice = partner({ ...cash, price: 53000 }, 0, { priceLeavesOutDebts: false });
    expect(inPrice.agi).toBeUndefined();
    expect(inPrice.question).toMatch(/gives \$48,000\. .*\$8,000 share .* Which one is right/);
    // Another basis is asked about as before, and next to a price without debts it is 40,000.
    const cost = partner({ ...cash, basis: 70000 }, 0);
    expect(cost.question).toMatch(/gives \$48,000\. .*Which one is right/);
    expect(partner({ ...cash, basis: 70000 }, 0, { priceLeavesOutDebts: true }).worksheet).toBe(
      40000,
    );
  });

  it.each([0, 8000])("leaves them out of a broker's sale (item K1 ends at %i)", (end) => {
    expect(partner({ account: BROKER, price: 45000, basis: 40000 }, end).agi).toBe(403000);
    // The debts in the basis and not in the price would hide 8,000 of the gain.
    const high = partner({ account: BROKER, price: 45000, basis: 48000 }, end);
    expect(high.waits).toBe(true);
    expect(high.worksheet).toBe(40000);
    expect(high.question).toMatch(/Does the \$50,000 .* right basis for the sale is \$40,000/);
    // The broker's own basis, what the interest cost.
    const cost = partner({ account: BROKER, price: 45000, basis: 70000 }, end);
    expect(cost.question).toMatch(/gives \$40,000\. .*without your \$8,000 share/);
  });

  it("uses the owner's price when an amended K-1 changes the basis of a private sale", () => {
    const amended = sell(
      { account: OWN_SALE, price: 45000, basis: 40000 },
      [{ box: "1", amount: -3000 }],
      { priceLeavesOutDebts: true },
      nonrecourse(8000, 0),
    );
    expect(amended.waits).toBe(true);
    expect(amended.question).toContain("because your price leaves it out");
    expect(amended.question).not.toContain("broker's price");
  });

  it("counts debts that fell before the sale as a distribution", () => {
    // 50,000 - 5,000 - 2,000 = 43,000 with the 3,000 that were left.
    expect(partner({ account: OWN_SALE, price: 48000, basis: 43000 }, 3000).agi).toBe(403000);
    expect(partner({ account: BROKER, price: 45000, basis: 40000 }, 3000).agi).toBe(403000);
  });

  it("takes an interest whose debts are more than its basis", () => {
    // 6,000 with 9,000 of debts in it, less 1,500: 4,500 of basis, 43,000 with the debts in the price.
    const more = [{ box: "1", amount: -1500 }];
    const start = { partnershipBasisAtStart: 6000 };
    const own = { account: OWN_SALE, price: 43000, basis: 4500 };
    // 400,000 - 1,500 + 38,500.
    expect(sell(own, more, start, nonrecourse(9000, 0)).agi).toBe(437000);
    // A broker's price leaves the debts out, and a basis of -4,500 has no place on Form 8949.
    const broker = { account: BROKER, price: 34000, basis: 0 };
    const stopped = sell(broker, more, start, nonrecourse(9000, 9000));
    expect(stopped.agi).toBeUndefined();
    expect(stopped.gap).toMatch(/below zero/);
  });
});

describe("a basis on January 1 that leaves the debts out", () => {
  /*
   * A sales schedule: 6,000 on January 1, 1,500 of loss, 2,000 of distributions, 2,500
   * at the sale. 9,000 of debts on January 1, so the basis of that day was 15,000.
   */
  const boxes = [
    { box: "1", amount: -1500 },
    { box: "19", code: "A", amount: 2000 },
  ];
  const units = (partnershipBasisAtStart: number) =>
    sell(
      { account: BROKER, price: 34000, basis: 2500 },
      boxes,
      { partnershipBasisAtStart },
      { ...nonrecourse(9000, 0), publiclyTraded: true },
    );

  it("is asked about, with the amount that it should be", () => {
    const run = units(6000);
    expect(run.waits).toBe(true);
    expect(run.gap).toBeUndefined();
    expect(run.question).toMatch(/\$9,000.*\$15,000/);
    // 400,000 - 1,500 + 31,500.
    expect(units(15000).agi).toBe(430000);
  });

  it("is told apart when the basis is asked for", () => {
    const facts = limitedPartner(
      boxes,
      { partnershipBasisAtStart: undefined },
      nonrecourse(9000, 9000),
    );
    const run = evaluateK1s(facts);
    const [{ questions }] = k1OpenQuestions({
      ...run.result,
      pendingFacts: run.pending.pendingFacts,
    });
    const start = questions.find(({ fields }) => fields.includes("partnershipBasisAtStart"));
    expect(start?.question).toMatch(/\$9,000 on January 1.*add the \$9,000/);
  });
});
