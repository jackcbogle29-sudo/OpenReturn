/*
 * The wash sale of a loss that only the correct basis shows: the broker never
 * tested it, so the taxpayer says how many other shares of the stock they got
 * within 30 days (facts/kinds/trade.ts).
 */

import { namesCompany } from "../../espp/salesOnFile.js";
import { printedShareCount, type Form8949Box, type TradeFactValue } from "../../facts/index.js";
import { roundDollars, roundToPlaces, sum } from "../../money.js";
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

const NOT_FIGURED_GAP =
  "With its correct basis this sale is a loss, and other shares of the same stock were acquired within 30 days before or after it. The engine does not figure that wash sale when some of the shares acquired in those days were sold this year, or when they replace only a part of several sales within 60 days, or of one sale of shares bought on several dates.";

/* Two brokers can print one company in two ways, and leave the CUSIP or the symbol out. */
const isSameStock = (left: TradeFactValue, right: TradeFactValue): boolean =>
  (["cusip", "symbol"] as const).some(
    (name) => left[name] !== undefined && left[name] === right[name],
  ) ||
  namesCompany(left.description, right.description) ||
  namesCompany(right.description, left.description);

/* Counts can have three decimals. */
const SHARE_TOLERANCE = 0.001;

/*
 * The part of this sale's loss that is not allowed, 1 for all of it, or undefined
 * when the engine cannot figure it. The other shares are matched "with an equal
 * number of the shares of stock or securities sold"
 * (cfr-26-2025::sec::s1.1091-1::c): with 75 bought and 100 sold, "you cannot
 * deduct the loss ($750) on 75 shares" of a $1,000 loss
 * (irs-pub-550-2025::sec::wash-sales::b06). Shares bought on several dates can
 * lose different amounts, so a part needs one date acquired.
 *
 * Two things take the answer away. The same shares cannot answer for two losses
 * ("shall be disregarded in determining the deductibility of any other loss",
 * s1.1091-1::e), so they must cover each sale of the stock whose 30 days can hold
 * them too. And when some of them were sold this year, their own basis goes up
 * by the loss (usc-26-2025::sec::s1091::d), which no fact shows. Another part of
 * the same lot, sold the same day, is neither (Rev. Rul. 56-602: QUESTIONS.md,
 * item 14).
 */
function partNotAllowed(
  sale: TradeFactValue,
  otherShares: number,
  otherSales: readonly TradeFactValue[],
): number | undefined {
  const { acquired, sold } = saleDates(sale.dateAcquired, sale.dateSold);
  if (sold === undefined) return undefined;
  const others = otherSales
    .filter((other) => isSameStock(other, sale))
    .map((other) => ({ trade: other, ...saleDates(other.dateAcquired, other.dateSold) }));
  const soldThisYear = others.some((other) => {
    if (other.acquired === acquired && other.sold === sold) return false;
    if (other.acquired !== undefined) return isWithin30Days(other.acquired, sold);
    /* An unknown date acquired can be in those days unless the shares were sold before them. */
    return other.sold === undefined || daysBetween(sold, other.sold) >= -WASH_SALE_DAYS;
  });
  const near = others.filter(
    (other) =>
      other.sold === undefined || Math.abs(daysBetween(other.sold, sold)) <= 2 * WASH_SALE_DAYS,
  );
  const counts = [sale, ...near.map(({ trade }) => trade)].map(
    (trade) => trade.quantity ?? printedShareCount(trade.description),
  );
  if (soldThisYear || !counts.every((count) => count !== undefined)) return undefined;
  if (otherShares + SHARE_TOLERANCE >= sum(...counts)) return 1;
  return near.length === 0 && acquired !== undefined ? otherShares / counts[0]! : undefined;
}

const CENT_PLACES = 2;

/*
 * The sale with its wash sale loss: "Enter "W" in column (f). Enter as a positive
 * number in column (g) the amount of the loss not allowed"
 * (irs-1040sd-inst-2025::sec::wash-sales::b02), net with the other codes' amounts
 * (irs-8949-inst-2025::sec::part-ii::b29). When no part of the loss is allowed,
 * column (h) is 0.
 */
export function withWashSale(
  sale: TradeFactValue,
  otherShares: number,
  otherSales: readonly TradeFactValue[],
): TradeFactValue {
  if (otherShares === 0) return sale;
  const part = partNotAllowed(sale, otherShares, otherSales);
  if (part === undefined) return { ...sale, adjustmentGap: NOT_FIGURED_GAP };
  const { adjustmentCode = "", adjustmentAmount = 0, costBasis, proceeds } = sale;
  const loss = sum(costBasis, -proceeds, -adjustmentAmount);
  const washSaleLoss = roundToPlaces(loss * part, CENT_PLACES);
  return {
    ...sale,
    adjustmentCode: `${adjustmentCode}W`,
    adjustmentAmount: sum(adjustmentAmount, washSaleLoss),
    washSaleLoss,
  };
}
