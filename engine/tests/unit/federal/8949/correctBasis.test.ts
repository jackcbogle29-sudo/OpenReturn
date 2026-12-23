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
  });
});

function boxed(opts: {
  trade?: Partial<TradeFactValue>;
  box?: Form8949Box;
  correct?: number;
  otherShares?: boolean;
}) {
  const stated = [
    { key: correctBasisKeyOf(KEY), value: opts.correct },
    { key: OTHER_SHARES, value: opts.otherShares },
  ].filter(({ value }) => value !== undefined);
  const result = partitionTrades(
    [
      { key: KEY, category: "investment_income", value: { ...sale, ...opts.trade } },
      ...stated.map((fact) => ({ ...fact, category: "capital_gains" })),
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

  it("no other shares: the loss stands; other shares: the row is a gap", () => {
    const none = boxed({ correct: 1100, otherShares: false });
    expect(none.asked).toEqual([]);
    expect(none.row.adjustment).toEqual({ code: "B", amount: -200 });
    const some = boxed({ correct: 1100, otherShares: true });
    expect(some.asked).toEqual([]);
    expect(some.row.adjustment?.amountGap).toContain("within 30 days");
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

  it("does not ask a sale that nobody corrected", () => {
    expect(boxed({ trade: { costBasis: 1050 } }).asked).toEqual([]);
  });
});
