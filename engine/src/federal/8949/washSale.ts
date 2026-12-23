/*
 * The wash sale of a loss that only the correct basis shows: the broker never
 * tested it, so the taxpayer says how many other shares of the stock they got
 * within 30 days (facts/kinds/trade.ts).
 */

import { printedShareCount, type Form8949Box, type TradeFactValue } from "../../facts/index.js";
import { roundDollars, sum } from "../../money.js";
import { daysBetween } from "../8824/lines.js";
import { isDigitalAssetBox } from "./boxes.js";
import { columnH } from "./lines.js";
import { saleDates } from "./term.js";

/*
 * Whether the correct basis turns the sale into a loss that the broker's own
 * figures did not show: "you can't deduct a loss from a wash sale even if it
 * isn't reported on Form 1099-B" (irs-1040sd-inst-2025::sec::wash-sales::b02). A
 * digital asset is not stock or a security unless it is a token of one (::b01).
 *
 * DECISION (2026-12-23, by the author, 8949-4): the engine asks about other
 * shares for such a loss, and for no other sale. The instructions leave every
 * wash sale the broker does not report to the taxpayer; here the engine's own
 * correction makes the loss.
 */
export function isUntestedLoss(
  printed: TradeFactValue,
  corrected: TradeFactValue,
  box: Form8949Box,
): boolean {
  const { proceeds, costBasis, adjustmentAmount = 0 } = corrected;
  const brokerSawLoss =
    printed.costBasis !== undefined &&
    roundDollars(printed.costBasis) > roundDollars(printed.proceeds);
  const printedGain = columnH(
    roundDollars(proceeds),
    roundDollars(costBasis ?? 0),
    roundDollars(adjustmentAmount),
  );
  return !isDigitalAssetBox(box) && printedGain < 0 && !brokerSawLoss;
}

/* "Within a period beginning 30 days before the date of such sale ... and ending 30 days after" (usc-26-2025::sec::s1091::a). */
const WASH_SALE_DAYS = 30;

export const isWithin30Days = (left: string, right: string): boolean =>
  Math.abs(daysBetween(left, right)) <= WASH_SALE_DAYS;

const PARTIAL_GAP =
  "With its correct basis this sale is a loss, and other shares of the same stock were acquired within 30 days before or after it. The engine figures that wash sale only when the other shares replace every share of the stock sold around that time and no share acquired in those days was sold this year.";

const isSameStock = (left: TradeFactValue, right: TradeFactValue): boolean =>
  (["cusip", "symbol", "description"] as const).some(
    (name) => left[name] !== undefined && left[name] === right[name],
  );

/* Counts can have three decimals. */
const SHARE_TOLERANCE = 0.001;

/*
 * Whether the other shares replace every share of this sale, so that none of its
 * loss counts. Two things take that away. The same shares cannot answer for two
 * losses ("shall be disregarded in determining the deductibility of any other
 * loss", cfr-26-2025::sec::s1.1091-1::e), so they must cover each sale of the
 * stock whose 30 days can hold them too. And when some of them were sold this
 * year, their own basis goes up by the loss (usc-26-2025::sec::s1091::d), which
 * no fact shows. Another part of the same lot, sold the same day, is neither
 * (Rev. Rul. 56-602: QUESTIONS.md, item 14).
 */
function replacesAll(
  sale: TradeFactValue,
  otherShares: number,
  otherSales: readonly TradeFactValue[],
): boolean {
  const { acquired, sold } = saleDates(sale.dateAcquired, sale.dateSold);
  if (sold === undefined) return false;
  const others = otherSales
    .filter((other) => isSameStock(other, sale))
    .map((other) => ({ trade: other, ...saleDates(other.dateAcquired, other.dateSold) }));
  const soldThisYear = others.some((other) => {
    if (other.acquired === acquired && other.sold === sold) return false;
    if (other.acquired !== undefined) return isWithin30Days(other.acquired, sold);
    /* An unknown date acquired can be in those days unless the shares were sold before them. */
    return other.sold === undefined || daysBetween(sold, other.sold) >= -WASH_SALE_DAYS;
  });
  const counts = others
    .filter(
      (other) =>
        other.sold === undefined || Math.abs(daysBetween(other.sold, sold)) <= 2 * WASH_SALE_DAYS,
    )
    .concat({ trade: sale, acquired, sold })
    .map(({ trade }) => trade.quantity ?? printedShareCount(trade.description));
  const known = counts.every((count) => count !== undefined);
  return known && !soldThisYear && otherShares + SHARE_TOLERANCE >= sum(...counts);
}

/*
 * The sale with its wash sale loss: "Enter "W" in column (f). Enter as a positive
 * number in column (g) the amount of the loss not allowed"
 * (irs-1040sd-inst-2025::sec::wash-sales::b02), net with the other codes' amounts
 * (irs-8949-inst-2025::sec::part-ii::b29). With as many other shares as were
 * sold the whole loss is not allowed (cfr-26-2025::sec::s1.1091-1::d), so column
 * (g) is what makes column (h) 0.
 */
export function withWashSale(
  sale: TradeFactValue,
  otherShares: number,
  otherSales: readonly TradeFactValue[],
): TradeFactValue {
  if (otherShares === 0) return sale;
  if (!replacesAll(sale, otherShares, otherSales)) return { ...sale, adjustmentGap: PARTIAL_GAP };
  return {
    ...sale,
    adjustmentCode: `${sale.adjustmentCode ?? ""}W`,
    adjustmentAmount: sum(sale.costBasis, -sale.proceeds),
  };
}
