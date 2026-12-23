/*
 * A sale whose basis on Form 1099-B is not the correct one: code B and the
 * Worksheet for Basis Adjustments in Column (g). The correct basis is the
 * taxpayer's (facts/kinds/trade.ts) or what Forms 3922 figure (engine/src/espp/).
 * The block ids are of irs-8949-inst-2025 unless named.
 */

import type { Form8949Box, TradeFactValue } from "../../facts/index.js";
import { sum } from "../../money.js";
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
