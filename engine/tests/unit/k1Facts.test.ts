import { describe, expect, it } from "vitest";
import {
  isK1FactKey,
  isK1HoldingFactKey,
  k1EntityIdOf,
  k1FormOfKey,
  makeK1HoldingFactKey,
  makePartnershipK1FactKey,
  makeSCorporationK1FactKey,
  makeTrustK1FactKey,
  readK1Facts,
  readK1HoldingFacts,
} from "../../src/facts/index.js";
import {
  passThroughEntitiesOnReturn,
  passThroughIncomeUpperBound,
  passThroughLossFloor,
} from "../../src/federal/passThrough/items.js";

const sCorpKey = makeSCorporationK1FactKey("harbor");
const k1 = {
  form: "1120-S",
  entityName: "Harbor Tile, Inc.",
  entityEin: "00-0000001",
  boxes: [{ box: "1", amount: 15000 }],
};

describe("K-1 fact keys", () => {
  it("names the form in the key and shares the id with the holding", () => {
    expect(sCorpKey).toBe("k1.s_corporation.harbor");
    expect(makePartnershipK1FactKey("oak")).toBe("k1.partnership.oak");
    expect(makeTrustK1FactKey("ash")).toBe("k1.trust.ash");
    expect(k1FormOfKey(sCorpKey)).toBe("1120-S");
    expect(k1FormOfKey("k1.trust.ash")).toBe("1041");
    expect(k1EntityIdOf(sCorpKey)).toBe("harbor");
    expect(makeK1HoldingFactKey("harbor")).toBe("k1.holding.harbor");
  });

  it("does not read a holding key or a nested key as a K-1", () => {
    expect(isK1FactKey("k1.holding.harbor")).toBe(false);
    expect(isK1FactKey("k1.s_corporation.harbor.extra")).toBe(false);
    expect(isK1FactKey("k1.s_corporation.")).toBe(false);
    expect(isK1HoldingFactKey("k1.holding.harbor")).toBe(true);
    expect(isK1HoldingFactKey("k1.holding.")).toBe(false);
  });
});

describe("reading K-1 and holding facts", () => {
  it("lists a K-1 whose form does not match its key, or whose box has no number, as malformed", () => {
    const { k1s, malformedKeys } = readK1Facts([
      { key: sCorpKey, category: "k1", value: k1 },
      { key: "k1.partnership.oak", category: "k1", value: { ...k1, form: "1120-S" } },
      {
        key: "k1.trust.ash",
        category: "k1",
        value: { ...k1, form: "1041", boxes: [{ box: "1", amount: "ten" }] },
      },
    ]);
    expect(k1s.map((row) => row.key)).toEqual([sCorpKey]);
    expect(malformedKeys).toEqual(["k1.partnership.oak", "k1.trust.ash"]);
  });

  /* The one K-1 of a list, read back, or the word malformed. */
  const readBack = (value: object, key = "k1.partnership.oak") => {
    const { k1s, malformedKeys } = readK1Facts([{ key, category: "k1", value }]);
    return malformedKeys.length > 0 ? "malformed" : k1s[0].value;
  };
  const fund = { ...k1, form: "1065" };

  it("reads a box with one entry for each line of its statement, and refuses an unknown kind", () => {
    const boxes = [
      { box: "11", code: "ZZ", amount: 900, kind: "trading", description: "Section 988 gain" },
      { box: "11", code: "ZZ", amount: -300, kind: "short_term_gain" },
      { box: "10", amount: 4000, kind: "rental_real_estate" },
      { box: "20", code: "ZZ" },
    ];
    expect(readBack({ ...fund, boxes })).toEqual({ ...fund, boxes });
    expect(readBack({ ...fund, boxes: [{ box: "11", code: "ZZ", kind: "royalty" }] })).toBe(
      "malformed",
    );
    expect(readBack({ ...fund, boxes: [{ box: "11", description: 5 }] })).toBe("malformed");
    // One item for each entry, with what its statement line says.
    const facts = [{ key: "k1.partnership.oak", category: "k1", value: { ...fund, boxes } }];
    const [entity] = passThroughEntitiesOnReturn(facts, true).entities;
    expect(
      entity.items.map(({ amount, kind, description }) => [amount, kind, description]),
    ).toEqual([
      [900, "trading", "Section 988 gain"],
      [-300, "short_term_gain", undefined],
      [4000, "rental_real_estate", undefined],
      [undefined, undefined, undefined],
    ]);
  });

  it("reads the other trades of a section 199A statement, and refuses one that is not a statement", () => {
    const value = {
      ...fund,
      section199A: { businessName: "Trade A", qualifiedBusinessIncome: 100000, w2Wages: 10000 },
      moreSection199A: [
        { businessName: "Trade B", qualifiedBusinessIncome: -5000, w2Wages: 90000 },
      ],
    };
    expect(readBack(value)).toEqual(value);
    expect(readBack({ ...value, moreSection199A: [{ w2Wages: -1 }] })).toBe("malformed");
    expect(readBack({ ...value, moreSection199A: [undefined] })).toBe("malformed");
    expect(readBack({ ...value, moreSection199A: { w2Wages: 1 } })).toBe("malformed");
  });

  it("reads Schedule K-3 by country, and refuses one read only in part", () => {
    const scheduleK3 = {
      foreignIncome: [
        { country: "Japan", ordinaryDividends: 2000, qualifiedDividends: 5000, foreignTax: 700 },
        { country: "Ireland", interest: 1000 },
      ],
      relatedDeductions: 120,
      interestExpense: 300,
      totalGrossIncome: 9000,
      otherParts: false,
    };
    expect(readBack({ ...fund, scheduleK3 })).toEqual({ ...fund, scheduleK3 });
    expect(readBack({ ...k1, scheduleK3 }, sCorpKey)).toEqual({ ...k1, scheduleK3 });
    const nothing = { foreignIncome: [], otherParts: false };
    expect(readBack({ ...fund, scheduleK3: nothing })).toEqual({ ...fund, scheduleK3: nothing });
    for (const partial of [
      {},
      { foreignIncome: [] },
      { otherParts: false },
      { foreignIncome: [{ interest: 1000 }], otherParts: false },
      { foreignIncome: [{ country: "Japan", foreignTax: -700 }], otherParts: false },
      { ...nothing, interestExpense: "300" },
      { ...nothing, totalGrossIncome: -1 },
    ]) {
      expect(readBack({ ...fund, scheduleK3: partial })).toBe("malformed");
    }
  });

  it("reads the sale and the California amounts of a holding, and refuses a wrong type", () => {
    const value = {
      gainOnDisposition: -4000,
      dispositionSaleKeys: ["account.private.trades.oak-interest"],
      californiaInterestAdjustment: -400,
      californiaTaxExemptInterestAdjustment: 1200,
      californiaDividendAdjustment: 0,
    };
    const read = (holding: object) =>
      readK1HoldingFacts([{ key: "k1.holding.oak", category: "k1", value: holding }]);
    expect(read(value).holdings.get("k1.holding.oak")).toEqual(value);
    for (const wrong of [
      { dispositionSaleKeys: [""] },
      { dispositionSaleKeys: "account.private.trades.oak-interest" },
      { californiaInterestAdjustment: "-400" },
      { californiaTaxExemptInterestAdjustment: -1200 },
      { californiaDividendAdjustment: true },
    ]) {
      expect(read(wrong).malformedKeys).toEqual(["k1.holding.oak"]);
    }
  });

  it("reads a carried passive loss by activity, and counts it once in the loss floor", () => {
    const holding = (passiveByItem: object) => ({
      key: "k1.holding.oak",
      category: "k1",
      value: { carriedLosses: { passive: 900, passiveByItem } },
    });
    const split = holding({ ordinaryBusinessLoss: 200, netRentalRealEstateLoss: 700 });
    expect(readK1HoldingFacts([split]).malformedKeys).toEqual([]);
    expect(passThroughLossFloor([split])).toBe(-900);
    expect(readK1HoldingFacts([holding({ otherLoss: 900 })]).malformedKeys).toEqual([
      "k1.holding.oak",
    ]);
  });

  it("lists a holding with a negative basis as malformed", () => {
    const { holdings, malformedKeys } = readK1HoldingFacts([
      { key: "k1.holding.harbor", category: "k1", value: { materiallyParticipated: true } },
      { key: "k1.holding.oak", category: "k1", value: { stockBasisAtStart: -5 } },
    ]);
    expect([...holdings.keys()]).toEqual(["k1.holding.harbor"]);
    expect(malformedKeys).toEqual(["k1.holding.oak"]);
  });

  it("reads carried basis losses by item, and lists an unknown item as malformed", () => {
    const { holdings, malformedKeys } = readK1HoldingFacts([
      {
        key: "k1.holding.harbor",
        category: "k1",
        value: {
          carriedLosses: { basis: { ordinaryBusinessLoss: 900, cashCharitableContributions: 40 } },
        },
      },
      { key: "k1.holding.oak", category: "k1", value: { carriedLosses: { basis: { rent: 300 } } } },
      { key: "k1.holding.elm", category: "k1", value: { carriedLosses: { basis: 300 } } },
    ]);
    expect([...holdings.keys()]).toEqual(["k1.holding.harbor"]);
    expect(malformedKeys).toEqual(["k1.holding.oak", "k1.holding.elm"]);
  });

  it("lists a holding whose carried losses name a limit that is not one of the three as malformed", () => {
    const { holdings, malformedKeys } = readK1HoldingFacts([
      {
        key: "k1.holding.harbor",
        category: "k1",
        value: { carriedLosses: { atRisk: { ordinaryBusinessLoss: 300 } } },
      },
      { key: "k1.holding.oak", category: "k1", value: { carriedLosses: { capital: 300 } } },
    ]);
    expect([...holdings.keys()]).toEqual(["k1.holding.harbor"]);
    expect(malformedKeys).toEqual(["k1.holding.oak"]);
  });

  it("lists a holding whose carried at-risk loss is one amount, not by item, as malformed", () => {
    const { malformedKeys } = readK1HoldingFacts([
      { key: "k1.holding.elm", category: "k1", value: { carriedLosses: { atRisk: 300 } } },
    ]);
    expect(malformedKeys).toEqual(["k1.holding.elm"]);
  });
});

describe("K-1s on the return", () => {
  const facts = [
    { key: sCorpKey, category: "k1", value: k1 },
    { key: "k1.holding.harbor", category: "k1", value: { owner: "spouse" } },
    {
      key: "k1.partnership.oak",
      category: "k1",
      value: { ...k1, form: "1065", boxes: [{ box: "1", amount: -2000 }] },
    },
  ];

  it("keeps a spouse's K-1 on a joint return and waits on a missing holding", () => {
    const { entities, spouseKeys, missingHoldingKeys } = passThroughEntitiesOnReturn(facts, true);
    expect(entities.map((entity) => entity.key)).toEqual([sCorpKey, "k1.partnership.oak"]);
    expect(spouseKeys).toEqual([]);
    expect(missingHoldingKeys).toEqual(["k1.holding.oak"]);
  });

  it("leaves a spouse's K-1 off a separate return and lists its key", () => {
    const { entities, spouseKeys } = passThroughEntitiesOnReturn(facts, false);
    expect(entities.map((entity) => entity.key)).toEqual(["k1.partnership.oak"]);
    expect(spouseKeys).toEqual([sCorpKey]);
  });

  it("bounds what the K-1s add to AGI from above and below", () => {
    expect(passThroughIncomeUpperBound(facts)).toBe(15000);
    expect(passThroughLossFloor(facts)).toBe(-2000);
  });

  it("counts guaranteed payments printed only as the box 4c total in the upper bound", () => {
    const partnership = (boxes: Array<{ box: string; amount: number }>) => [
      { key: "k1.partnership.oak", category: "k1", value: { ...k1, form: "1065", boxes } },
    ];
    expect(passThroughIncomeUpperBound(partnership([{ box: "4c", amount: 40000 }]))).toBe(40000);
    expect(
      passThroughIncomeUpperBound(
        partnership([
          { box: "4a", amount: 30000 },
          { box: "4b", amount: 10000 },
          { box: "4c", amount: 40000 },
        ]),
      ),
    ).toBe(40000);
  });

  it("asks for a trust K-1's holding only on a return that is not joint", () => {
    const trust = [{ key: "k1.trust.ash", category: "k1", value: { ...k1, form: "1041" } }];
    expect(passThroughEntitiesOnReturn(trust, true).missingHoldingKeys).toEqual([]);
    expect(passThroughEntitiesOnReturn(trust, false).missingHoldingKeys).toEqual([
      "k1.holding.ash",
    ]);
  });
});
