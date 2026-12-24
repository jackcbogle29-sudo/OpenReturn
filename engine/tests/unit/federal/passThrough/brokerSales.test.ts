/*
 * One sale of a K-1's interest, told by the owner and read from a Form 1099-B, counts
 * once, whatever the two say of it. A limited partner, single, Florida, wages of
 * 400,000, box 1 of -2,000 on a basis of 50,000: sold for 62,000 with a basis of
 * 48,000, so AGI is 400,000 - 2,000 + 14,000 = 412,000. Made-up entities.
 */

import { describe, expect, it } from "vitest";
import {
  K1_INTEREST_ACCOUNT,
  makeForm8949BoxDecisionKey,
  makeTradeFactKey,
  type K1HoldingFactValue,
  type PartnershipK1FactValue,
  type TradeFactValue,
} from "../../../../src/facts/index.js";
import { hasNameOf } from "../../../../src/federal/passThrough/brokerSales.js";
import { pendingInputs } from "../../../../src/index.js";
import { k1OpenQuestions } from "../../../../src/k1Questions/index.js";
import { scenarioHarness } from "../../../helpers/scenarioHarness.js";
import { cadsuaneScenario as base } from "../../../scenarios/synthetic/cadsuane/index.js";
import {
  evaluateK1s,
  limitedPartner,
  LP_HOLDING_KEY,
  LP_NAME,
  row,
  shareholder,
} from "./k1Return.js";

const harness = scenarioHarness(base);

interface Sale extends Partial<TradeFactValue> {
  account: string;
  proceeds: number;
  costBasis: number;
}

const keyOf = (sales: Sale[], index: number) =>
  makeTradeFactKey(sales[index].account, `sale-${index}`);

/* The return with these recorded sales; `named` are the ones the holding names. */
function returnWith(
  sales: Sale[],
  named: number[],
  holding: Partial<K1HoldingFactValue> = {},
  k1: Partial<PartnershipK1FactValue> = {},
) {
  const gain = named.reduce(
    (total, index) => total + sales[index].proceeds - sales[index].costBasis,
    0,
  );
  const sold = named.length > 0 && {
    disposedOfEntirely: true,
    gainOnDisposition: gain,
    dispositionSaleKeys: named.map((index) => keyOf(sales, index)),
  };
  const facts = [
    ...limitedPartner(
      [{ box: "1", amount: -2000 }],
      { ...sold, carriedLosses: {}, capitalContributions: 0, paidOverTime: false, ...holding },
      k1,
    ),
    ...sales.map(({ account: _account, ...trade }, index) =>
      row("investment_income", keyOf(sales, index), {
        tradeId: `sale-${index}`,
        description: "HARBOR RYLTY FD L P UNITS",
        dateAcquired: "05/01/18",
        dateSold: "11/14/25",
        noShareCount: true,
        ...trade,
      }),
    ),
  ];
  return outcomeOf(facts, sales.length);
}

function outcomeOf(facts: ReturnType<typeof row>[], sales: number) {
  const run = evaluateK1s(facts, [
    ...harness.decisionsWith("decisions.scope.has_reportable_sales", true),
    ...Array.from({ length: sales }, (_, index) =>
      harness.decision(makeForm8949BoxDecisionKey(`sale-${index}`), "partII.boxF"),
    ),
  ]);
  const { pendingFacts } = pendingInputs(run.result);
  const asked = k1OpenQuestions({ ...run.result, pendingFacts }).flatMap(
    ({ questions }) => questions,
  );
  return {
    agi: run.value("form-1040", "line.11a"),
    waits: pendingFacts.includes(LP_HOLDING_KEY),
    question: asked.find(({ fields }) => fields.includes("unrelatedSaleKeys")),
    gap: run.gapOf("schedule-e", "1.line.41_total_income_or_loss"),
  };
}

/* What the owner told of the sale, and a broker's row for it. */
const TOLD = { account: K1_INTEREST_ACCOUNT, dateSold: "11/14/2025" };
const OWN: Sale = {
  ...TOLD,
  description: `Interest in ${LP_NAME}`,
  proceeds: 62000,
  costBasis: 48000,
};
const BROKER = "harbor-brokerage";

describe("a sale the owner told of, and a Form 1099-B", () => {
  it.each<[string, Sale[]]>([
    ["the same price", [{ account: BROKER, proceeds: 62000, costBasis: 70000 }]],
    ["a price without the debts", [{ account: BROKER, proceeds: 53000, costBasis: 70000 }]],
    ["a price that the owner rounded", [{ account: BROKER, proceeds: 61987.42, costBasis: 7 }]],
    [
      "two lots",
      [
        { account: BROKER, proceeds: 30000, costBasis: 27000 },
        { account: BROKER, proceeds: 32000, costBasis: 18000 },
      ],
    ],
    [
      "a name that nobody knows it by",
      [{ account: BROKER, description: "CUSIP 000000AA0", proceeds: 62000, costBasis: 70000 }],
    ],
    ["another day", [{ account: BROKER, dateSold: "11/17/25", proceeds: 1, costBasis: 1 }]],
  ])("waits for the owner to say if they are one: %s", (_what, broker) => {
    const { agi, waits, question } = returnWith([OWN, ...broker], [0]);
    expect(agi).toBeUndefined();
    expect(waits).toBe(true);
    expect(question?.question).toMatch(/You also told me about a sale of it yourself/);
    expect(question?.saleKeys).toHaveLength(broker.length);
  });

  it("counts the one that takes the other's place, in one lot or two", () => {
    const lots = [
      { account: BROKER, proceeds: 30000, costBasis: 23000 },
      { account: BROKER, proceeds: 32000, costBasis: 25000 },
    ];
    expect(returnWith([OWN], [0]).agi).toBe(412000);
    expect(returnWith(lots, [0, 1]).agi).toBe(412000);
    // The holding names one of the two lots.
    expect(returnWith(lots, [0]).question?.saleKeys).toEqual([keyOf(lots, 1)]);
  });

  it("counts both when the broker sold something else, and asks about the next one", () => {
    const other = { account: BROKER, description: "ACME INC", proceeds: 3000, costBasis: 2000 };
    const sales = [OWN, other];
    const unrelated = { unrelatedSaleKeys: [keyOf(sales, 1)] };
    expect(returnWith(sales, [0]).waits).toBe(true);
    expect(returnWith(sales, [0], unrelated).agi).toBe(413000);
    expect(returnWith([...sales, other], [0], unrelated).question?.saleKeys).toHaveLength(1);
  });

  it("asks nothing about a sale of another day and name", () => {
    const other = { account: BROKER, description: "HARBOR FREIGHT INC", dateSold: "11/17/25" };
    expect(returnWith([OWN, { ...other, proceeds: 3000, costBasis: 2000 }], [0]).agi).toBe(413000);
  });

  it("counts both parts when a broker sold one and the owner the other", () => {
    const parts = [
      { ...OWN, proceeds: 30000, costBasis: 24000 },
      { account: BROKER, proceeds: 32000, costBasis: 24000 },
    ];
    expect(returnWith(parts, [0, 1]).agi).toBe(412000);
    // One price has the owner's share of the debts in it, the other not.
    const debts = { liabilitiesAtStart: { recourse: 8000 }, liabilitiesAtEnd: { recourse: 8000 } };
    const stopped = returnWith(parts, [0, 1], {}, { finalK1: true, ...debts });
    expect(stopped.agi).toBeUndefined();
    expect(stopped.gap).toMatch(/\$8000 in all \(item K1\)/);
  });
});

describe("a Form 1099-B with the entity's name that nobody told of", () => {
  const HALF = [{ account: BROKER, proceeds: 17000, costBasis: 22500 }];

  it("asks if it is this interest, and then for the part that was sold", () => {
    const { agi, question } = returnWith(HALF, []);
    expect(agi).toBeUndefined();
    expect(question?.question).toMatch(/Is this a sale of it\? .*all of the interest or a part/);
    const part = returnWith(HALF, [], { disposedOfEntirely: false }, { decreasedBySale: true });
    expect(part.question).toBeUndefined();
    expect(part.gap).toMatch(/partial sale/);
  });

  it("leaves the question to the K-1's own while that is open", () => {
    const { waits, question } = returnWith(HALF, [], {}, { finalK1: true });
    expect(waits).toBe(true);
    expect(question).toBeUndefined();
  });

  it("asks of S corporation stock too, on a K-1 with no amount", () => {
    const sale = {
      description: "DOCKSIDE PRESS INC",
      dateSold: "11/14/25",
      dateAcquired: "05/01/18",
    };
    const facts = [
      ...shareholder([]),
      row("investment_income", makeTradeFactKey(BROKER, "sale-0"), {
        tradeId: "sale-0",
        ...sale,
        quantity: 100,
        proceeds: 62000,
        costBasis: 70000,
      }),
    ];
    const { agi, question } = outcomeOf(facts, 1);
    expect(agi).toBeUndefined();
    expect(question?.saleKeys).toHaveLength(1);
  });
});

describe("hasNameOf", () => {
  it.each([
    ["SALTGRASS PIPELINES LP", "Saltgrass Pipelines LP"],
    ["SALTGRASS PIPELNS L P COM UNIT", "Saltgrass Pipelines, L.P."],
    ["THE ALDER PRODS PRTNRS LP", "Alder Products Partners L.P."],
    ["ALDER ENERGY HLDGS LLC UNITS", "Alder Energy Holdings LLC"],
    ["UNITED STATES COAL FD LP", "United States Coal Fund LP"],
  ])("reads %s as %s", (description, name) => {
    expect(hasNameOf(description, name)).toBe(true);
  });

  it.each([
    ["UNITED STATES TREASURY BILL", "United States Coal Fund LP"],
    ["ALDER INC", "Elm Street Partners LP"],
    ["ALDER ENERGY SELECT ETF", "Alder Products Partners L.P."],
    ["CUSIP 000000AA0", "Saltgrass Pipelines LP"],
    ["", "Saltgrass Pipelines LP"],
    ["COM UNITS LP", "Partners LP"],
  ])("does not read %s as %s", (description, name) => {
    expect(hasNameOf(description, name)).toBe(false);
  });
});
