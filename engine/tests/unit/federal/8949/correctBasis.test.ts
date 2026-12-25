/*
 * A sale with a stated correct basis (code B): the Worksheet for Basis
 * Adjustments in Column (g) (irs-8949-inst-2025::sec::part-ii::b31, b41, b42),
 * and the wash sale question of a loss the broker never tested.
 */

import { describe, expect, it } from "vitest";
import {
  correctBasisKeyOf,
  makeForm8949BoxDecisionKey,
  makeOtherSharesFactKey,
  makeTradeFactKey,
  type Form8949Box,
  type TradeFactValue,
} from "../../../../src/facts/index.js";
import { withCorrectBasis } from "../../../../src/federal/8949/correctBasis.js";
import { partitionTrades } from "../../../../src/federal/8949/partitionTrades.js";

const KEY = makeTradeFactKey("harborline", "s-1");
const OTHER_SHARES = makeOtherSharesFactKey(KEY);

const sale: TradeFactValue = {
  tradeId: "s-1",
  description: "EXAMPLE INC",
  quantity: 10,
  dateAcquired: "05/01/25",
  dateSold: "08/01/25",
  proceeds: 1000,
  costBasis: 900,
};

const columns = (trade: TradeFactValue) => [
  trade.costBasis,
  trade.adjustmentCode,
  trade.adjustmentAmount,
];

describe("withCorrectBasis", () => {
  it("Example 4, box A: the shown $900 stays in (e), code B, $900 − $100 = $800 in (g)", () => {
    for (const box of ["partI.boxA", "partI.boxG", "partII.boxD", "partII.boxJ"] as const) {
      expect(columns(withCorrectBasis(sale, box, 100))).toEqual([900, "B", 800]);
    }
  });

  it("a basis that is too low gives a negative adjustment", () => {
    expect(columns(withCorrectBasis(sale, "partI.boxA", 950.25))).toEqual([900, "B", -50.25]);
  });

  it("basis not reported to the IRS: the correct basis in (e), code B and -0-", () => {
    for (const box of ["partI.boxB", "partI.boxH", "partII.boxE", "partII.boxK"] as const) {
      expect(columns(withCorrectBasis(sale, box, 100))).toEqual([100, "B", 0]);
    }
  });

  it("no basis shown, or no statement: the correct basis in (e) and no code", () => {
    const blank = { ...sale, costBasis: undefined };
    expect(columns(withCorrectBasis(blank, "partI.boxB", 100))).toEqual([
      100,
      undefined,
      undefined,
    ]);
    for (const box of ["partI.boxC", "partII.boxF"] as const) {
      expect(columns(withCorrectBasis(sale, box, 100))).toEqual([100, undefined, undefined]);
    }
  });

  it("a basis that is right already changes nothing, and a stated code B gives way", () => {
    expect(withCorrectBasis(sale, "partI.boxA", 900)).toBe(sale);
    const stated = { ...sale, adjustmentCode: "B", adjustmentAmount: -20 };
    expect(columns(withCorrectBasis(stated, "partI.boxA", 900))).toEqual([
      900,
      undefined,
      undefined,
    ]);
    expect(columns(withCorrectBasis(stated, "partI.boxA", 950))).toEqual([900, "B", -50]);
  });

  it("keeps a code that has no amount, and names the gap of one that has", () => {
    const wrongTerm = { ...sale, adjustmentCode: "T", adjustmentAmount: 0 };
    expect(columns(withCorrectBasis(wrongTerm, "partI.boxA", 950))).toEqual([900, "TB", -50]);
    const washSale = { ...sale, proceeds: 800, adjustmentCode: "W", adjustmentAmount: 100 };
    expect(withCorrectBasis(washSale, "partI.boxA", 950).adjustmentGap).toContain("code B");
    const expenseWithNoAmount = { ...sale, adjustmentCode: "E" };
    expect(withCorrectBasis(expenseWithNoAmount, "partI.boxA", 950).adjustmentGap).toBeDefined();
    /* The $57 is code B's $50 and code E's $7 already; code H's gain changes with the basis. */
    for (const [adjustmentCode, adjustmentAmount] of [
      ["BE", -57],
      ["H", -100],
      ["EW", 93],
    ] as const) {
      const other = { ...sale, adjustmentCode, adjustmentAmount };
      expect(withCorrectBasis(other, "partI.boxA", 950).adjustmentGap).toBeDefined();
    }
  });

  it("adds a selling expense the form leaves out (code E)", () => {
    const expense = { ...sale, adjustmentCode: "E", adjustmentAmount: -7 };
    expect(columns(withCorrectBasis(expense, "partI.boxA", 950))).toEqual([900, "EB", -57]);
    expect(columns(withCorrectBasis(expense, "partI.boxB", 950))).toEqual([950, "EB", -7]);
    const blank = { ...expense, costBasis: undefined };
    expect(columns(withCorrectBasis(blank, "partI.boxB", 950))).toEqual([950, "E", -7]);
  });
});

function boxed(opts: {
  trade?: Partial<TradeFactValue>;
  box?: Form8949Box;
  correct?: number;
  otherShares?: number | boolean;
  /* Other sales on file. */
  more?: Partial<TradeFactValue>[];
}) {
  const stated = [
    { key: correctBasisKeyOf(KEY), value: opts.correct },
    { key: OTHER_SHARES, value: opts.otherShares },
  ].filter(({ value }) => value !== undefined);
  const result = partitionTrades(
    [
      { key: KEY, category: "investment_income", value: { ...sale, ...opts.trade } },
      ...stated.map((fact) => ({ ...fact, category: "capital_gains" })),
      ...(opts.more ?? []).map((other, index) => ({
        key: makeTradeFactKey("harborline", `other-${index}`),
        category: "investment_income",
        value: { ...sale, tradeId: `other-${index}`, ...other },
      })),
    ],
    new Map([[makeForm8949BoxDecisionKey("s-1"), opts.box ?? "partI.boxA"]]),
  );
  return { row: result.boxed[0]!, asked: result.missingCorrectionKeys, result };
}

describe("partitionTrades with a stated correct basis", () => {
  it("vested stock with box 1e of $0: code B and the whole basis in (g)", () => {
    const { row, asked, result } = boxed({ trade: { costBasis: 0 }, correct: 980 });
    expect(row.basis).toBe(0);
    expect(row.adjustment).toEqual({ code: "B", amount: -980 });
    expect(asked).toEqual([]);
    expect(result.short[0]).toBe(row.trade);
  });

  it("a blank box 1e takes the correct basis and asks for no other", () => {
    const { row, result } = boxed({
      trade: { costBasis: undefined },
      box: "partI.boxB",
      correct: 980,
    });
    expect(row.basis).toBe(980);
    expect(row.adjustment).toBeUndefined();
    expect(result.missingBasisKeys).toEqual([]);
  });

  it("asks about other shares when the correction makes the loss, and the sale waits", () => {
    const { row, asked } = boxed({ correct: 1100 });
    expect(asked).toEqual([OTHER_SHARES]);
    expect(row.waitsForAnswer).toBe(true);
  });

  it("no other shares: the loss stands", () => {
    const none = boxed({ correct: 1100, otherShares: 0 });
    expect(none.asked).toEqual([]);
    expect(none.row.adjustment).toEqual({ code: "B", amount: -200 });
  });

  it("a selling expense can make the loss, and a wash sale leaves out all of it", () => {
    const trade = { adjustmentCode: "E", adjustmentAmount: -7 };
    expect(boxed({ trade, correct: 990 }).asked).toEqual([]);
    expect(boxed({ trade, correct: 995 }).asked).toEqual([OTHER_SHARES]);
    /* $1,000 − $900 − $95 of basis − $7 + $2 of loss = 0. */
    expect(boxed({ trade, correct: 995, otherShares: 10 }).row.adjustment).toEqual({
      code: "BEW",
      amount: -100,
    });
  });

  it("asks how many: a yes, a no and a negative number are no answer", () => {
    for (const otherShares of [true, false, -10]) {
      expect(boxed({ correct: 1100, otherShares }).asked).toEqual([OTHER_SHARES]);
    }
  });

  it("as many other shares as were sold: codes B and W, and no part of the loss counts", () => {
    /* $1,000 − $900 + g = 0: g is −$200 of basis and $100 of loss. */
    for (const otherShares of [10, 25]) {
      const { row, asked } = boxed({ correct: 1100, otherShares });
      expect(asked).toEqual([]);
      expect(row.adjustment).toEqual({ code: "BW", amount: -100 });
      expect([row.trade.proceeds, row.basis]).toEqual([1000, 900]);
    }
    /* Box B: the correct basis in (e), so (g) is the loss alone. A blank box 1e has no code B. */
    const noncovered = boxed({ correct: 1100, otherShares: 10, box: "partI.boxB" }).row;
    expect([noncovered.basis, noncovered.adjustment]).toEqual([1100, { code: "BW", amount: 100 }]);
    const blank = { trade: { costBasis: undefined }, box: "partI.boxB" } as const;
    expect(boxed({ ...blank, correct: 1100, otherShares: 10 }).row.adjustment).toEqual({
      code: "W",
      amount: 100,
    });
  });

  it("fewer other shares than were sold: the loss of as many shares is left out", () => {
    /* Pub. 550 Example 1: 100 shares, a $1,000 loss, 75 bought within 30 days: $750 out, $250 left. */
    const trade = {
      quantity: 100,
      dateAcquired: "09/20/24",
      dateSold: "01/03/25",
      proceeds: 4000,
      costBasis: 4000,
    };
    const example = { trade, correct: 5000, otherShares: 75 };
    const { row, asked } = boxed(example);
    expect(asked).toEqual([]);
    expect(row.adjustment).toEqual({ code: "BW", amount: -1000 + 750 });
    expect(row.trade.washSaleLoss).toBe(750);
    const boxB = boxed({ ...example, box: "partI.boxB" }).row;
    expect([boxB.basis, boxB.adjustment]).toEqual([5000, { code: "BW", amount: 750 }]);
    /* A $7 selling expense makes the loss $1,007: 75% is $755.25. */
    const expense = { ...trade, adjustmentCode: "E", adjustmentAmount: -7 };
    expect(boxed({ ...example, trade: expense }).row.adjustment).toEqual({
      code: "BEW",
      amount: -1007 + 755.25,
    });
    /* One share of a reinvested dividend against 200 shares and a $10 loss: 5 cents. */
    const reinvested = { ...trade, quantity: 200, proceeds: 15990, costBasis: 10200 };
    expect(
      boxed({ trade: reinvested, correct: 16000, otherShares: 1 }).row.trade.washSaleLoss,
    ).toBe(0.05);
    expect(boxed({ correct: 1100, otherShares: 25 }).row.trade.washSaleLoss).toBe(100);
    expect(boxed({ correct: 1100, otherShares: 0 }).row.trade.washSaleLoss).toBeUndefined();
  });

  it("some shares replaced in one of several sales or purchases: a gap", () => {
    const gap = (opts: Parameters<typeof boxed>[0]) =>
      boxed({ correct: 1100, ...opts }).row.adjustment?.amountGap;
    /* Lots bought on several days can lose different amounts a share. */
    for (const dateAcquired of ["VARIOUS", undefined]) {
      expect(gap({ otherShares: 9, trade: { dateAcquired } })).toContain("within 30 days");
      expect(gap({ otherShares: 10, trade: { dateAcquired } })).toBeUndefined();
    }
    const other = { dateAcquired: "02/03/25", costBasis: 500 };
    expect(gap({ otherShares: 9, more: [{ ...other, dateSold: "09/30/25" }] })).toBeDefined();
    expect(gap({ otherShares: 9, more: [{ ...other, dateSold: "10/01/25" }] })).toBeUndefined();
    expect(gap({ otherShares: 9, more: [{}] })).toBeDefined();
    /* The count can be asked. Only the wash calculation waits on it. */
    const pending = boxed({ correct: 1100, otherShares: 10, trade: { quantity: undefined } });
    expect(pending.row.waitsForAnswer).toBe(true);
    expect(pending.row.adjustment?.amountGap).toBeUndefined();
    expect(pending.result.missingQuantityKeys).toEqual([`${KEY}.quantity`]);
    expect(pending.asked).toEqual([]);
    const printed = { quantity: undefined, description: "10 sh EXAMPLE INC" };
    expect(gap({ otherShares: 10, trade: printed })).toBeUndefined();
  });

  it("the same other shares must cover every sale of the stock within 60 days", () => {
    const amount = (otherShares: number, other: Partial<TradeFactValue>) =>
      boxed({ correct: 1100, otherShares, more: [other] }).row.adjustment?.amount;
    const sameDay = { quantity: 6 };
    expect(amount(15, sameDay)).toBeUndefined();
    expect(amount(16, sameDay)).toBe(-100);
    /* The rest of one lot bought within the 30 days, sold the same day, is no other share. */
    const inTheDays = { dateAcquired: "07/15/25" };
    const parts = { correct: 1100, trade: inTheDays, more: [{ ...sameDay, ...inTheDays }] };
    expect(boxed({ ...parts, otherShares: 16 }).row.adjustment?.amount).toBe(-100);
    const later = { quantity: 6, dateAcquired: "02/03/25", dateSold: "09/30/25" };
    expect(amount(10, later)).toBeUndefined();
    expect(amount(10, { ...later, dateSold: "10/01/25" })).toBe(-100);
    expect(amount(10, { ...later, description: "OTHER INC" })).toBe(-100);
    /* Another broker's way to print the company, with no symbol or CUSIP to compare. */
    for (const description of ["Example, Inc. COM", "6 sh EXAMPLE INCORPORATED", "EXAMPLE"]) {
      expect(amount(10, { ...later, description }), description).toBeUndefined();
    }
  });

  it("other shares sold in the year: a gap, since the loss goes on their basis", () => {
    const amount = (other: Partial<TradeFactValue>) =>
      boxed({ correct: 1100, otherShares: 50, more: [{ dateSold: "12/01/25", ...other }] }).row
        .adjustment?.amount;
    expect(amount({ dateAcquired: "08/31/25" })).toBeUndefined();
    expect(amount({ dateAcquired: "09/01/25" })).toBe(-100);
    expect(amount({ dateAcquired: "07/02/25" })).toBeUndefined();
    expect(amount({ dateAcquired: "07/01/25" })).toBe(-100);
    expect(amount({ dateAcquired: "VARIOUS" })).toBeUndefined();
    expect(amount({ dateAcquired: "VARIOUS", dateSold: "07/01/25" })).toBe(-100);
  });

  it("does not ask when the broker saw a loss, when the loss is under 50 cents, or of a digital asset", () => {
    expect(boxed({ trade: { costBasis: 1050 }, correct: 1100 }).asked).toEqual([]);
    expect(boxed({ correct: 1000.4 }).asked).toEqual([]);
    expect(boxed({ correct: 1100, box: "partI.boxG" }).asked).toEqual([]);
  });

  it("asks again for a correct basis it cannot read, and the sale waits; a null takes it back", () => {
    const row = { key: KEY, category: "investment_income", value: sale };
    const basis = (value: unknown, category = "capital_gains", key = KEY) => {
      const fact = { key: correctBasisKeyOf(key), category, value };
      const { boxed, unreadCorrectBasisKeys } = partitionTrades([row, fact], new Map());
      return { asked: unreadCorrectBasisKeys, waits: boxed[0]!.waitsForAnswer === true };
    };
    const askedAgain = { asked: [correctBasisKeyOf(KEY)], waits: true };
    for (const value of ["14,000", "980", true, -980]) expect(basis(value)).toEqual(askedAgain);
    expect(basis(980, "investment_income")).toEqual(askedAgain);
    expect(basis(980)).toEqual({ asked: [], waits: false });
    expect(basis(0)).toEqual({ asked: [], waits: false });
    expect(basis(null)).toEqual({ asked: [], waits: false });
    const mistyped = makeTradeFactKey("harborline", "s-2");
    expect(basis(980, "capital_gains", mistyped).asked).toEqual([correctBasisKeyOf(mistyped)]);
    expect(basis(null, "capital_gains", mistyped).asked).toEqual([]);
  });

  it("asks for the correct basis when one is stated in the place of a blank box 1e, and box 1e is shown", () => {
    const row = { key: KEY, category: "investment_income", value: { ...sale, costBasis: 0 } };
    const asked = (
      reported: unknown,
      more: { value: unknown }[] = [],
      category = "capital_gains",
    ) => {
      const facts = [
        row,
        { key: `${KEY}.reported_basis`, category, value: reported },
        ...more.map((fact) => ({
          key: correctBasisKeyOf(KEY),
          category: "capital_gains",
          ...fact,
        })),
      ];
      const { boxed, missingCorrectionKeys } = partitionTrades(facts, new Map());
      expect(boxed[0]!.waitsForAnswer === true).toBe(missingCorrectionKeys.length > 0);
      return missingCorrectionKeys;
    };
    for (const reported of [980, "980", -980]) {
      expect(asked(reported)).toEqual([correctBasisKeyOf(KEY)]);
    }
    expect(asked(980, [], "investment_income")).toEqual([correctBasisKeyOf(KEY)]);
    /* The same dollars as box 1e, one taken back, and the answer in its place: a new basis, or box 1e. */
    expect(asked(0.4)).toEqual([]);
    expect(asked(null)).toEqual([]);
    expect(asked(980, [{ value: 980 }])).toEqual([]);
    expect(asked(980, [{ value: 0 }])).toEqual([]);
    /* What the forms say of plan shares wins over any stated basis. */
    const plan = { correctBases: new Map([[KEY, 980]]), sharesBoughtNear: new Map() };
    const wrong = { key: `${KEY}.reported_basis`, category: "capital_gains", value: 500 };
    expect(partitionTrades([row, wrong], new Map(), plan).missingCorrectionKeys).toEqual([]);
  });

  it("does not ask a sale that nobody corrected", () => {
    expect(boxed({ trade: { costBasis: 1050 } }).asked).toEqual([]);
  });
});
