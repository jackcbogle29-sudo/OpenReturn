/*
 * What a fund that trades for its owners' account made or lost in its trade, for
 * Form 4952 lines 4d and 5 (FTB 3526 lines 4b and 5) of an owner who does no work
 * in it. Property held for investment takes in "any interest held by a taxpayer in
 * an activity involving the conduct of a trade or business" that is not passive
 * and "with respect to which the taxpayer does not materially participate"
 * (usc-26-2025::sec::s163::d-5, (A)(ii)). That is why the fund's interest is on
 * line 1 (4952/k1Items.ts), and it makes the rest of the trade investment income
 * and investment expenses too. The K-1 does not add them up: code B of box 20 holds
 * "only investment income and expenses included on lines 5, 6, 7, 11, and 13e", and
 * the owner adjusts it for "any other lines"
 * (ca-565-sched-k1-inst-2025::sec::line-20a-and-line-20b-investment-income-and-investment-expenses::b01).
 *
 * DECISION (2026-12-23, by the author, 4952-1): an amount above 0 is a gain on line
 * 4d, one below 0 an expense on line 5.
 * - Text A: line 4a is "gross income from property held for investment", and "Don't
 *   include on line 4a any net gain from the disposition of property held for
 *   investment. Instead, enter it on line 4d"
 *   (irs-4952-form-2025::sec::part-ii-net-investment-income::b01, ::b02). Line 4d is
 *   "the excess, if any, of your total gains over your total losses" (::line-4d::b01),
 *   so a trading loss there would take nothing off interest and dividends.
 * - Text B: line 5 is "your allowed deductions, other than interest expense, directly
 *   connected with the production of investment income" (::line-5::b01;
 *   usc-26-2025::sec::s163::d-4-C).
 * The K-1 gives the trade's losses and its expenses in one amount, so the engine
 * follows text B below 0: line 8 can then be too low this year, and the rest
 * carries to next year (line 7), but never too high.
 */

import type { ResolverInputs } from "../../resolverInputs.js";
import type { PassThroughEntity, PassThroughItem } from "./items.js";
import type { ItemType } from "./itemTypes.js";
import { entitiesOnReturn, receivedAt, routedOnReturn, type Receipt } from "./receipts.js";

const OF_THE_TRADE: ReadonlyArray<ItemType> = ["ordinary_business_income", "trading_income"];

/* The fund trades for its owners' account, and this owner does not, or may not, work in it. */
const isHeldForInvestment = ({ holding }: PassThroughEntity) =>
  holding?.tradesFinancialInstruments === true && holding.materiallyParticipated !== true;

/* The K-1's own amounts of such a trade, before the loss limits; none for another entity. */
export const tradingItemsOf = (entity: PassThroughEntity): PassThroughItem[] =>
  isHeldForInvestment(entity)
    ? entity.items.filter(({ type, amount }) => OF_THE_TRADE.includes(type) && amount !== 0)
    : [];

/* A fund's trade lost money: an investment expense that Form 4952 takes off. */
export const hasTradingLoss = (inputs: ResolverInputs): boolean =>
  entitiesOnReturn(inputs)
    .flatMap(tradingItemsOf)
    .some(({ amount }) => (amount ?? 0) < 0);

/* The amounts the loss limits allow, signed; waits for whether the owner works in the fund. */
export function tradingResults(inputs: ResolverInputs): Receipt {
  const funds = routedOnReturn(inputs).filter(({ entity }) => tradingItemsOf(entity).length > 0);
  const unanswered = funds.filter(
    ({ entity }) => entity.holding?.materiallyParticipated === undefined,
  );
  if (unanswered.length > 0) {
    return { kind: "waiting", factKeys: unanswered.map(({ entity }) => entity.holdingKey) };
  }
  const receipt = receivedAt(funds, "schedule_e_part_ii");
  if (receipt.kind !== "received") return receipt;
  return {
    kind: "received",
    items: receipt.items.filter(({ item }) => OF_THE_TRADE.includes(item.type)),
  };
}
