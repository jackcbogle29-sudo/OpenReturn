/*
 * A sale whose basis on Form 1099-B is not the correct one: code B and the
 * Worksheet for Basis Adjustments in Column (g). The correct basis is the
 * taxpayer's (facts/kinds/trade.ts) or what Forms 3922 figure (engine/src/espp/).
 * The block ids are of irs-8949-inst-2025 unless named.
 */

import type { Form8949Box, TradeFactValue } from "../../facts/index.js";
import { roundDollars, sum } from "../../money.js";
import { isDigitalAssetBox } from "./boxes.js";
import { BASIS_NOT_REPORTED_BOXES } from "./lines.js";

/* Sales with no Form 1099-B or 1099-DA: no statement shows a basis to correct. */
const NO_STATEMENT_BOXES: ReadonlySet<Form8949Box> = new Set<Form8949Box>([
  "partI.boxC",
  "partI.boxI",
  "partII.boxF",
  "partII.boxL",
]);

/* Codes C, M and T take -0- in column (g) (sec::part-ii::b31, b35, b37), so code B's amount is the net. */
const CODES_WITH_NO_AMOUNT = new Set(["C", "M", "T"]);

const NET_OF_CODES_GAP =
  "The basis of this sale needs a correction (code B), and the sale has another column (f) code with an amount of its own. A wash sale loss changes with the basis, and the engine does not figure the net of the two.";

const WASH_SALE_GAP =
  "With its correct basis this sale is a loss, and other shares of the same stock were acquired within 30 days before or after it. The engine does not figure how much of a wash sale loss is not allowed.";

/*
 * With the basis reported to the IRS (box A, D, G or J): "enter the basis shown
 * ... in column (e), even though that basis is incorrect. Correct the error by
 * entering an adjustment in column (g)" (sec::part-ii::b31), the shown basis less
 * the correct one (the worksheet, b42; Example 4, b41). Not reported (box B, E, H
 * or K): "enter the correct basis in column (e), and enter -0- in column (g)"
 * (b31). With no basis shown, the correct basis goes in column (e) and no code
 * applies (b27, b40). A stated code B gives way to the figured one.
 */
export function withCorrectBasis(
  trade: TradeFactValue,
  box: Form8949Box,
  correct: number,
): TradeFactValue {
  const stated = [...(trade.adjustmentCode ?? "").toUpperCase()].filter((letter) =>
    /[A-Z]/.test(letter),
  );
  const others = stated.filter((letter) => letter !== "B");
  const shown = trade.costBasis;
  if (shown === correct && others.length === stated.length) return trade;
  if (!others.every((letter) => CODES_WITH_NO_AMOUNT.has(letter))) {
    return { ...trade, adjustmentGap: NET_OF_CODES_GAP };
  }
  const withoutB: TradeFactValue = {
    ...trade,
    adjustmentCode: others.length === 0 ? undefined : others.join(""),
    adjustmentAmount: undefined,
  };
  if (shown === undefined || shown === correct || NO_STATEMENT_BOXES.has(box)) {
    return { ...withoutB, costBasis: correct };
  }
  const code = { adjustmentCode: [...others, "B"].join("") };
  return BASIS_NOT_REPORTED_BOXES.has(box)
    ? { ...withoutB, ...code, costBasis: correct, adjustmentAmount: 0 }
    : { ...withoutB, ...code, adjustmentAmount: sum(shown, -correct) };
}

/*
 * Whether the correct basis turns the sale into a loss that the broker's own
 * figures did not show, so the broker never tested it for a wash sale: "you can't
 * deduct a loss from a wash sale even if it isn't reported on Form 1099-B"
 * (irs-1040sd-inst-2025::sec::wash-sales::b02). A digital asset is not stock or a
 * security unless it is a token of one (::b01).
 *
 * DECISION (2026-12-23, by the author, 8949-4): the engine asks about other
 * shares for such a loss, and for no other sale. The instructions leave every
 * wash sale the broker does not report to the taxpayer; here the engine's own
 * correction makes the loss.
 */
export function isUntestedLoss(trade: TradeFactValue, box: Form8949Box, correct: number): boolean {
  const loss = (basis: number) => roundDollars(basis) > roundDollars(trade.proceeds);
  const brokerSawLoss = trade.costBasis !== undefined && loss(trade.costBasis);
  return !isDigitalAssetBox(box) && loss(correct) && !brokerSawLoss;
}

/* A wash sale: "no deduction shall be allowed" (usc-26-2025::sec::s1091::a); the part not allowed is not figured. */
export const withWashSaleGap = (trade: TradeFactValue): TradeFactValue => ({
  ...trade,
  adjustmentGap: WASH_SALE_GAP,
});
