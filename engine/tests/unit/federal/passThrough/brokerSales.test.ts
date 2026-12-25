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
  printedSaleDetails,
  type K1HoldingFactValue,
  type PartnershipK1FactValue,
  type TradeFactValue,
} from "../../../../src/facts/index.js";
import {
  hasNameOf,
  interestSalesOf,
  possibleSalesOf,
} from "../../../../src/federal/passThrough/brokerSales.js";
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

const tradeAt = ({ account: _account, ...trade }: Sale, index: number) => ({
  tradeId: `sale-${index}`,
  description: "HARBOR RYLTY FD L P UNITS",
  dateAcquired: "05/01/18",
  dateSold: "11/14/25",
  noShareCount: true,
  ...trade,
});

function dismissed(sales: Sale[], index: number) {
  const key = keyOf(sales, index);
  return {
    unrelatedSaleKeys: [key],
    unrelatedSaleDetails: { [key]: printedSaleDetails(tradeAt(sales[index], index)) },
  };
}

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
    ...sales.map((sale, index) =>
      row("investment_income", keyOf(sales, index), tradeAt(sale, index)),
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
    sale: asked.find(({ fields }) => fields.includes("gainOnDisposition")),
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
  it("accounts for every unplaced broker row once, whatever the name, price, day or order of arrival", () => {
    const k1: PartnershipK1FactValue = {
      form: "1065",
      entityName: LP_NAME,
      entityEin: "00-0008201",
      boxes: [],
      publiclyTraded: true,
    };
    const trades = [OWN];
    for (const description of ["HARBOR RYLTY FD", "HFR", "FUND CLASS Z"]) {
      for (const dateSold of ["11/14/25", "11/13/25", "VARIOUS"]) {
        for (const proceeds of [62000, 61987.42, 17000]) {
          trades.push({ account: BROKER, description, dateSold, proceeds, costBasis: 19000 });
        }
      }
    }
    const rows = trades.map((trade, index) =>
      row("investment_income", keyOf(trades, index), trade),
    );
    const owner = rows[0].key;
    const claimed = rows[1].key;
    for (const order of [rows, [...rows].reverse()]) {
      const answered: string[] = [];
      const details: Record<string, string> = {};
      const holding = {
        dispositionSaleKeys: [owner],
        unrelatedSaleKeys: answered,
        unrelatedSaleDetails: details,
      };
      const sales = interestSalesOf(order, [holding, { dispositionSaleKeys: [claimed] }]);
      for (let step = 0; step < rows.length; step += 1) {
        const open = possibleSalesOf(sales, k1, holding);
        if (open.length === 0) break;
        for (const sale of open) {
          answered.push(sale.key);
          details[sale.key] = printedSaleDetails(sale);
        }
      }
      expect(answered.sort()).toEqual(
        rows
          .slice(2)
          .map(({ key }) => key)
          .sort(),
      );
      expect(possibleSalesOf(sales, k1, holding)).toEqual([]);
    }
  });

  it("identifies a later lot of a linked broker sale even under a different description", () => {
    const part = {
      account: BROKER,
      description: "MARKET NAME",
      symbol: "HFR",
      costBasis: 24000,
      proceeds: 31000,
    };
    const lots = [part, { ...part, dateSold: "3/3/25", description: "SECOND PRINTING" }];
    expect(returnWith(lots, [0]).question?.saleKeys).toEqual([keyOf(lots, 1)]);
  });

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

  it("checks a legacy dismissal with no record of which 1099-B figures the owner saw", () => {
    const sales = [OWN, { account: BROKER, proceeds: 62000, costBasis: 70000 }];
    const key = keyOf(sales, 1);
    const result = returnWith(sales, [0], { unrelatedSaleKeys: [key] });
    expect(result.question?.saleKeys).toEqual([key]);
    expect(result.agi).toBeUndefined();
  });

  it("asks again when just one printed detail of a dismissed sale changes", () => {
    const k1: PartnershipK1FactValue = {
      form: "1065",
      entityName: LP_NAME,
      entityEin: "00-0008201",
      boxes: [],
    };
    const sales = [{ account: BROKER, proceeds: 62000, costBasis: 70000 }];
    const key = keyOf(sales, 0);
    const holding = dismissed(sales, 0);
    const open = (changes: Partial<TradeFactValue>) => {
      const trade = { ...tradeAt(sales[0], 0), ...changes };
      const read = interestSalesOf([row("investment_income", key, trade)], [holding]);
      return possibleSalesOf(read, k1, holding);
    };
    expect(open({})).toEqual([]);
    for (const change of [
      { description: "500 sh. HARBOR ROYALTY FUND LP" },
      { dateSold: "11/13/25" },
      { dateAcquired: "05/01/19" },
      { proceeds: 62000.01 },
      { costBasis: 70000.01 },
      { quantity: 500 },
      { symbol: "HFR" },
      { cusip: "000000AA0" },
    ]) {
      expect(open(change).map((sale) => sale.key)).toEqual([key]);
    }
  });

  it("counts both when the broker sold something else, and asks about the next one", () => {
    const other = { account: BROKER, description: "ACME INC", proceeds: 3000, costBasis: 2000 };
    const sales = [OWN, other];
    const unrelated = dismissed(sales, 1);
    expect(returnWith(sales, [0]).waits).toBe(true);
    expect(returnWith(sales, [0], unrelated).agi).toBe(413000);
    expect(returnWith([...sales, other], [0], unrelated).question?.saleKeys).toHaveLength(1);
  });

  it("asks nothing about a sale of another day and name", () => {
    const other = { account: BROKER, description: "HARBOR FREIGHT INC", dateSold: "11/17/25" };
    expect(returnWith([OWN, { ...other, proceeds: 3000, costBasis: 2000 }], [0]).agi).toBe(413000);
  });

  it.each([
    ["ProShares Trust II", "PROSHARES ULTRA SILVER", "11/15/25"],
    ["United States Oil Fund LP", "USO - US OIL FD LP", "VARIOUS"],
    ["Harbor Fund LP", "HFR", "07/07/25"],
  ])(
    "does not count a second sale under a broker's name for %s",
    (entityName, description, dateSold) => {
      const sale = { account: BROKER, description, dateSold, proceeds: 61987.42, costBasis: 70000 };
      const sales = [OWN, sale];
      const result = returnWith(sales, [0], {}, { entityName, publiclyTraded: true });
      expect(result.agi).toBeUndefined();
      expect(result.question?.saleKeys).toEqual([keyOf(sales, 1)]);
      expect(result.question?.question).toContain(description);
      const unrelated = dismissed(sales, 1);
      const settled = returnWith(sales, [0], unrelated, { entityName, publiclyTraded: true });
      expect(settled.question).toBeUndefined();
      expect(settled.waits).toBe(false);
    },
  );

  it("checks for an alias on a broker statement even when no date or amount agrees with the PTP sale", () => {
    const other = {
      account: BROKER,
      description: "XYZ",
      dateSold: "07/07/25",
      proceeds: 50000,
      costBasis: 70000,
    };
    const sales = [OWN, other];
    const k1 = { publiclyTraded: true };
    expect(returnWith(sales, [0], {}, k1).question?.saleKeys).toEqual([keyOf(sales, 1)]);
    expect(returnWith(sales, [0], dismissed(sales, 1), k1).waits).toBe(false);
  });

  it("asks about every lot of the same security, even those sold on another day", () => {
    const security = { account: BROKER, description: "OTHER NAME", costBasis: 30000 };
    const lots = [
      { ...security, dateSold: "09/01/25", proceeds: 40000 },
      { ...security, dateSold: "11/14/25", proceeds: 22000 },
    ];
    const sales = [OWN, ...lots];
    const result = returnWith(sales, [0]);
    expect(result.question?.saleKeys?.sort()).toEqual([keyOf(sales, 1), keyOf(sales, 2)]);
    expect(result.question?.question).toContain("09/01/25");
    expect(result.question?.question).toContain("11/14/25");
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

  it("reopens a break-even sale if the named row is corrected or removed", () => {
    const sales = [{ account: BROKER, proceeds: 48000, costBasis: 48000 }];
    const held = {
      disposedOfEntirely: true,
      gainOnDisposition: 0,
      dispositionSaleKeys: [keyOf(sales, 0)],
    };
    expect(returnWith(sales, [0], held).agi).toBe(398000);
    for (const rows of [[], [{ ...sales[0], proceeds: 51000 }]]) {
      const run = returnWith(rows, [], held);
      expect(run.agi).toBeUndefined();
      expect(run.sale?.question).toContain("About the sale");
    }
  });
});

describe("a Form 1099-B with the entity's name that nobody told of", () => {
  const HALF = [{ account: BROKER, proceeds: 17000, costBasis: 22500 }];

  it("asks about a partial sale when item J was missed and box 1a starts with a quantity", () => {
    const sales = [{ ...HALF[0], description: "500 sh. SALTGRASS PIPELINES LP" }];
    const result = returnWith(
      sales,
      [],
      { carriedLosses: { passive: 6000 } },
      { entityName: "Saltgrass Pipelines LP", publiclyTraded: true },
    );
    expect(result.agi).toBeUndefined();
    expect(result.question?.saleKeys).toEqual([keyOf(sales, 0)]);
  });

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
    ["500 sh. SALTGRASS PIPELINES LP", "Saltgrass Pipelines LP"],
    ["1,500.5 shares of SALTGRASS PIPELINES LP", "Saltgrass Pipelines LP"],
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
