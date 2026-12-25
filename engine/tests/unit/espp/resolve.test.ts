/*
 * The year's sales of plan shares (espp/resolve.ts): the correct basis of each
 * sale, the income no W-2 holds, and every answer the engine asks for again.
 */

import { describe, expect, it } from "vitest";
import { resolveEspp } from "../../../src/espp/resolve.js";
import { bindEsppIncome } from "../../../src/espp/w2Answer.js";
import {
  isEsppIncomeInW2Key,
  makeEsppIncomeInW2FactKey,
  makeEsppPurchaseFactKey,
  makeEsppSalesFactKey,
  makeTradeFactKey,
  type EsppPurchaseFactValue,
  type EsppSalesFactValue,
  type TradeFactValue,
} from "../../../src/facts/index.js";

type Fact = { key: string; category: string; value: unknown };

/* Bought June 30, 2023, held long enough: 300 shares sold for $21,300 make $2,250. */
const JUNE: EsppPurchaseFactValue = {
  employerName: "Brightwater Instruments Inc.",
  box1: "01/03/2023",
  box2: "06/30/2023",
  box3: 50,
  box4: 44,
  box5: 37.4,
  box6: 400,
  box8: 42.5,
};
/* Bought December 31, 2024, sold too early: 200 shares make $5,800. */
const DECEMBER: EsppPurchaseFactValue = {
  employerName: "Brightwater Instruments Inc.",
  box1: "07/01/2024",
  box2: "12/31/2024",
  box3: 60,
  box4: 80,
  box5: 51,
  box6: 200,
  box8: 51,
};

const JUNE_KEY = makeEsppPurchaseFactKey("brightwater", "2023-06-30", "2023-01-03");
const DECEMBER_KEY = makeEsppPurchaseFactKey("brightwater", "2024-12-31", "2024-07-01");
const IN_W2 = makeEsppIncomeInW2FactKey("brightwater");

const septemberSale: TradeFactValue = {
  tradeId: "september",
  description: "BRIGHTWATER INSTRUMENTS INC",
  quantity: 300,
  dateAcquired: "06/30/23",
  dateSold: "09/15/25",
  proceeds: 21300,
  costBasis: 11220,
};
const marchSale: TradeFactValue = {
  tradeId: "march",
  description: "BRIGHTWATER INSTRUMENTS INC",
  quantity: 200,
  dateAcquired: "12/31/24",
  dateSold: "03/14/25",
  proceeds: 14800,
  costBasis: 10200,
};

const tradeKey = (id: string) => makeTradeFactKey("harborline", id);
const trade = (value: TradeFactValue): Fact => ({
  key: tradeKey(value.tradeId),
  category: "investment_income",
  value,
});
const purchase = (key: string, value: EsppPurchaseFactValue): Fact => ({
  key,
  category: "other",
  value,
});
const answer = (purchaseKey: string, value: Partial<EsppSalesFactValue>): Fact => ({
  key: makeEsppSalesFactKey(purchaseKey),
  category: "capital_gains",
  value: { sales: [], otherDisposition: false, ...value },
});
const inW2 = (value: number, key = IN_W2): Fact => ({ key, category: "other", value });

const sold = (id: string, shares: number, splitRatio?: number) => ({
  sales: [{ tradeKey: tradeKey(id), shares, ...(splitRatio !== undefined && { splitRatio }) }],
});

/* These cases give their W-2 answer after the purchases and sales are on file. */
function withAnswersOnFile(facts: Fact[]) {
  return resolveEspp(
    facts.map((fact) =>
      isEsppIncomeInW2Key(fact.key) && typeof fact.value === "number"
        ? { ...fact, value: bindEsppIncome(facts, fact.key, fact.value) }
        : fact,
    ),
  );
}

/* The June purchase and its sale, with one thing changed. */
function june(
  changes: {
    form?: Partial<EsppPurchaseFactValue>;
    sale?: Partial<TradeFactValue>;
    answer?: Partial<EsppSalesFactValue>;
    more?: Fact[];
  } = {},
) {
  return withAnswersOnFile([
    purchase(JUNE_KEY, { ...JUNE, ...changes.form }),
    trade({ ...septemberSale, ...changes.sale }),
    answer(JUNE_KEY, changes.answer ?? sold("september", 300)),
    ...(changes.more ?? [inW2(0)]),
  ]);
}

const SALES_ASKED = { missing: [makeEsppSalesFactKey(JUNE_KEY)], incomeWaits: true };

describe("the correct basis (espp-4)", () => {
  const basisOf = (result: ReturnType<typeof resolveEspp>, id = "september") =>
    result.correctBases.get(tradeKey(id));

  it("box 1e is the price paid: the income goes on top", () => {
    expect(basisOf(june())).toBe(13470);
    /* Box 1e to the cent, from a price with more decimals than box 5. */
    expect(basisOf(june({ sale: { costBasis: 11220.93 } }))).toBeCloseTo(13470.93, 10);
  });

  it("a blank box 1e takes the price paid and the income, and so does a stated basis", () => {
    expect(basisOf(june({ sale: { costBasis: undefined } }))).toBe(13470);
    const stated = {
      key: `${tradeKey("september")}.reported_basis`,
      category: "capital_gains",
      value: 11220,
    };
    const result = june({ sale: { costBasis: undefined }, more: [inW2(0), stated] });
    expect(basisOf(result)).toBe(13470);
  });

  it("a box 1e that has the income already stands", () => {
    expect(basisOf(june({ sale: { costBasis: 13470 } }))).toBe(13470);
  });

  it("does not add a small discount again when the corrected basis is within rounding tolerance", () => {
    /* $25 of income on 3,000 shares is smaller than $1 plus a cent a share. */
    for (const costBasis of [112200, 112225]) {
      const result = june({
        form: { box6: 3000 },
        sale: { quantity: 3000, costBasis, proceeds: 112225 },
        answer: sold("september", 3000),
      });
      expect(result.unreportedIncome).toBe(25);
      expect(basisOf(result)).toBe(112225);
    }
  });

  it("any other box 1e needs a stated basis; the income is known", () => {
    const result = june({ sale: { costBasis: 9000 } });
    expect(result.correctBases.has(tradeKey("september"))).toBe(true);
    expect(basisOf(result)).toBeUndefined();
    expect(result.unreportedIncome).toBe(2250);
  });

  it("a 10-for-1 split between the purchase and the sale", () => {
    const split = june({
      sale: { quantity: 3000 },
      answer: sold("september", 3000, 10),
    });
    expect(split.missing).toEqual([]);
    expect(basisOf(split)).toBe(13470);
  });

  it("a purchase split across two sales counts only the shares sold, once each", () => {
    const other = { ...marchSale, tradeId: "april", dateSold: "04/18/25" };
    const result = withAnswersOnFile([
      purchase(DECEMBER_KEY, { ...DECEMBER, box6: 220 }),
      trade({ ...marchSale, quantity: 50, proceeds: 3700, costBasis: 2550 }),
      trade({ ...other, quantity: 150, proceeds: 11100, costBasis: 7650 }),
      answer(DECEMBER_KEY, {
        sales: [
          { tradeKey: tradeKey("march"), shares: 50 },
          { tradeKey: tradeKey("april"), shares: 150 },
        ],
      }),
      inW2(0),
    ]);
    expect(result.unreportedIncome).toBe(5800);
    expect([basisOf(result, "march"), basisOf(result, "april")]).toEqual([4000, 12000]);
  });

  it("two purchases in one VARIOUS row: each lot by its own form, the proceeds by shares", () => {
    const row: TradeFactValue = {
      ...septemberSale,
      quantity: 500,
      dateAcquired: "VARIOUS",
      proceeds: 35500,
      costBasis: 21420,
    };
    const result = withAnswersOnFile([
      purchase(JUNE_KEY, JUNE),
      purchase(DECEMBER_KEY, DECEMBER),
      trade(row),
      answer(JUNE_KEY, sold("september", 300)),
      answer(DECEMBER_KEY, sold("september", 200)),
      inW2(5800),
    ]);
    /* 2,250 (the June lot's $21,300 part leaves the grant discount smaller) + 200 × (80 − 51). */
    expect(basisOf(result)).toBe(21420 + 2250 + 5800);
    expect(result.unreportedIncome).toBe(2250);
  });
});

it("asks again for an old number that says nothing about which sales its W-2 covered", () => {
  const result = resolveEspp([
    purchase(JUNE_KEY, JUNE),
    trade(septemberSale),
    answer(JUNE_KEY, sold("september", 300)),
    inW2(0),
  ]);
  expect(result.missing).toEqual([IN_W2]);
  expect(result.incomeWaits).toBe(true);
});

describe("income in no W-2 (espp-2, espp-5)", () => {
  const both = (...more: Fact[]) =>
    withAnswersOnFile([
      purchase(JUNE_KEY, JUNE),
      purchase(DECEMBER_KEY, DECEMBER),
      trade(septemberSale),
      trade(marchSale),
      answer(JUNE_KEY, sold("september", 300)),
      answer(DECEMBER_KEY, sold("march", 200)),
      ...more,
    ]);

  it("asks once for each employer, and the income waits", () => {
    expect(both()).toMatchObject({ missing: [IN_W2], incomeWaits: true, unreportedIncome: 0 });
  });

  it("the W-2 holds all of it, none of it, or one sale's part", () => {
    expect(both(inW2(8050)).unreportedIncome).toBe(0);
    expect(both(inW2(0)).unreportedIncome).toBe(8050);
    expect(both(inW2(5800)).unreportedIncome).toBe(2250);
    expect(both(inW2(5800))).toMatchObject({ missing: [], incomeWaits: false });
  });

  it("a difference that rounded prices explain is none", () => {
    expect(both(inW2(8046.5)).unreportedIncome).toBe(0);
  });

  it("more in the W-2 than the sales make is asked again, and the gap names both amounts", () => {
    const more = both(inW2(9000));
    expect(more).toMatchObject({ missing: [IN_W2], incomeWaits: false, unreportedIncome: 0 });
    expect(more.incomeGap).toContain("$9,000 of income");
    expect(more.incomeGap).toContain("the recorded sales make $8,050");
    /* The basis does not wait for the W-2. */
    expect(more.correctBases.get(tradeKey("september"))).toBe(13470);

    const unsold = withAnswersOnFile([purchase(JUNE_KEY, JUNE), answer(JUNE_KEY, {}), inW2(500)]);
    expect(unsold.missing).toEqual([IN_W2]);
    expect(unsold.incomeGap).toContain("the recorded sales make $0");
  });

  it("takes a W-2 amount up to 1% over the forms as the same income", () => {
    /* 1% of $8,050 is $80.50. */
    expect(both(inW2(8130))).toMatchObject({ missing: [], unreportedIncome: 0 });
    expect(both(inW2(8131)).missing).toEqual([IN_W2]);
    /* Under the forms, only rounded prices are the same: the rest is income. */
    expect(both(inW2(8000)).unreportedIncome).toBe(50);
  });

  it("an answer of 0 leaves the whole income, however small", () => {
    const smallGain = june({
      form: { box6: 3000 },
      sale: { quantity: 3000, costBasis: 112200, proceeds: 112225 },
      answer: sold("september", 3000),
    });
    expect(smallGain).toMatchObject({ missing: [], unreportedIncome: 25 });
    expect(smallGain.correctBases.get(tradeKey("september"))).toBe(112225);
  });

  it("two employers, each with its own W-2", () => {
    const other = makeEsppPurchaseFactKey("tidewater", "2024-12-31", "2024-07-01");
    const facts = [
      purchase(JUNE_KEY, JUNE),
      purchase(other, DECEMBER),
      trade(septemberSale),
      trade(marchSale),
      answer(JUNE_KEY, sold("september", 300)),
      answer(other, sold("march", 200)),
      inW2(0),
    ];
    const otherW2 = makeEsppIncomeInW2FactKey("tidewater");
    expect(withAnswersOnFile(facts).missing).toEqual([otherW2]);
    expect(withAnswersOnFile([...facts, inW2(5800, otherW2)]).unreportedIncome).toBe(2250);
  });

  it("no income (a sale below cost): the W-2 is not asked", () => {
    const loss = june({ sale: { proceeds: 10500 }, more: [] });
    expect(loss).toMatchObject({ missing: [], incomeWaits: false, unreportedIncome: 0 });
    expect(loss.correctBases.get(tradeKey("september"))).toBe(11220);
  });
});

describe("an answer that does not fit the documents is asked again", () => {
  it("no answer, or one not in the shape", () => {
    const form = purchase(JUNE_KEY, JUNE);
    expect(resolveEspp([form])).toMatchObject(SALES_ASKED);
    expect(resolveEspp([form, { ...answer(JUNE_KEY, {}), value: "none" }])).toMatchObject(
      SALES_ASKED,
    );
  });

  it("a form taken back (null) asks nothing, and its answers count for nothing", () => {
    const none = { key: JUNE_KEY, category: "other", value: null };
    const changesNothing = { missing: [], incomeWaits: false, unreportedIncome: 0 };
    expect(resolveEspp([none])).toMatchObject(changesNothing);
    const answers = [answer(JUNE_KEY, sold("september", 300)), inW2(500)];
    const withAnswers = resolveEspp([none, trade(septemberSale), ...answers]);
    expect(withAnswers).toMatchObject(changesNothing);
    expect(withAnswers.correctBases.size).toBe(0);
  });

  it("a sale that is not on file, and more shares than box 6", () => {
    expect(june({ answer: sold("missing", 300) })).toMatchObject(SALES_ASKED);
    expect(june({ form: { box6: 299 } })).toMatchObject(SALES_ASKED);
  });

  it("shares that do not add up to the broker's row", () => {
    expect(june({ answer: sold("september", 250) })).toMatchObject(SALES_ASKED);
    /* Box 1a can print the count. */
    const printed = { quantity: undefined, description: "1,300 sh BRIGHTWATER" };
    expect(june({ sale: printed })).toMatchObject(SALES_ASKED);
  });

  it("a sale of another purchase: the broker's date acquired is not the box 2 date", () => {
    expect(june({ sale: { dateAcquired: "12/29/23" } })).toMatchObject(SALES_ASKED);
    expect(june({ sale: { dateAcquired: "01/03/23" } })).toMatchObject(SALES_ASKED);
    expect(june({ sale: { dateAcquired: "VARIOUS", dateSold: "06/29/23" } })).toMatchObject(
      SALES_ASKED,
    );
    /* The day the shares reached the account, or the trade date before the weekend. */
    for (const dateAcquired of ["07/05/23", "07/28/23", "06/29/23", "06/25/23"]) {
      expect(june({ sale: { dateAcquired } }).missing).toEqual([]);
    }
    expect(june({ sale: { dateAcquired: "06/24/23" } })).toMatchObject(SALES_ASKED);
    expect(june({ sale: { dateAcquired: "07/31/23" } })).toMatchObject(SALES_ASKED);
  });

  it("'none were sold' with a sale of the company's stock at that price a few days later", () => {
    const none = (sale: Partial<TradeFactValue>) => june({ answer: { sales: [] }, sale, more: [] });
    expect(none({ dateAcquired: "07/05/23" })).toMatchObject(SALES_ASKED);
    const named = { dateAcquired: "07/05/23", description: "BRIGHTWATER INSTRUMENTS, INC. COM" };
    expect(none(named)).toMatchObject(SALES_ASKED);
    expect(none({ ...named, description: "LOWBRIGHTWATER INSTRUMENTS INC" }).missing).toEqual([]);
    expect(none({ dateAcquired: "08/05/23" }).missing).toEqual([]);
  });

  it("'none were sold' with a sale of the company's stock at that price and no date acquired", () => {
    const none = (sale: Partial<TradeFactValue>) => june({ answer: { sales: [] }, sale, more: [] });
    for (const dateAcquired of ["VARIOUS", undefined]) {
      expect(none({ dateAcquired })).toMatchObject(SALES_ASKED);
      expect(none({ dateAcquired, description: "TIDEWATER INC" }).missing).toEqual([]);
      expect(none({ dateAcquired, costBasis: 12000 }).missing).toEqual([]);
      expect(none({ dateAcquired, dateSold: "06/29/23" }).missing).toEqual([]);
    }
  });

  it("'none were sold' with a sale bought that day at that price", () => {
    expect(june({ answer: { sales: [] } })).toMatchObject(SALES_ASKED);
    const otherStock = june({ answer: { sales: [] }, sale: { costBasis: 12000 }, more: [] });
    expect(otherStock).toMatchObject({ missing: [], incomeWaits: false });
    expect(otherStock.correctBases.size).toBe(0);
  });

  it("but not for a sale saved in two spellings of its account: it is one sale", () => {
    const keys = ["harbor.line", "harbor-line"].map((slug) => makeTradeFactKey(slug, "september"));
    const { missing } = withAnswersOnFile([
      purchase(JUNE_KEY, JUNE),
      ...keys.map((key) => ({ ...trade(septemberSale), key })),
      answer(JUNE_KEY, { sales: [{ tradeKey: keys[1]!, shares: 300 }] }),
      inW2(0),
    ]);
    expect(missing).toEqual([]);
  });
});

describe("shares of other forms bought within 30 days of a sale", () => {
  it("leaves out the ones sold before it", () => {
    /* 200 shares bought December 31; 150 are sold January 6. Vested stock is sold around that day. */
    const early = { ...marchSale, quantity: 150, dateSold: "01/06/25", costBasis: 7650 };
    const vested = (id: string, dateSold: string): TradeFactValue => ({
      ...marchSale,
      tradeId: id,
      dateAcquired: "06/15/23",
      dateSold,
      costBasis: 0,
    });
    const { sharesBoughtNear, missing } = withAnswersOnFile([
      purchase(DECEMBER_KEY, DECEMBER),
      trade(early),
      trade(vested("before", "01/03/25")),
      trade(vested("after", "01/10/25")),
      trade(vested("later", "01/31/25")),
      answer(DECEMBER_KEY, sold("march", 150)),
      inW2(4350),
    ]);
    expect(missing).toEqual([]);
    const near = ["before", "after", "later"].map((id) => sharesBoughtNear.get(tradeKey(id)));
    expect(near).toEqual([200, 50, 0]);
  });
});

describe("cases the engine does not figure", () => {
  it("shares given away: the income is a gap, and the sale's basis is known", () => {
    const result = june({ answer: { ...sold("september", 300), otherDisposition: true } });
    expect(result.incomeGap).toContain("given away");
    expect(result.correctBases.get(tradeKey("september"))).toBe(13470);
    expect(result.missing).toEqual([]);
  });

  it("a form with no sale and no answer missing changes nothing", () => {
    const result = resolveEspp([purchase(JUNE_KEY, JUNE), answer(JUNE_KEY, {})]);
    expect(result).toMatchObject({ missing: [], incomeWaits: false, unreportedIncome: 0 });
  });

  it("no Form 3922: nothing", () => {
    expect(resolveEspp([trade(septemberSale)])).toMatchObject({ missing: [], incomeWaits: false });
  });
});
