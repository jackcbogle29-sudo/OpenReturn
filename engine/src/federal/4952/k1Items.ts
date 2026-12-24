/*
 * What partnership and S corporation K-1s give Form 4952 lines 1 and 5. (Their
 * investment income on line 4a is passThrough/investmentIncome.ts.)
 *
 * Line 1: "Include investment interest expense reported to you on Schedule K-1
 * from a partnership or an S corporation"
 * (irs-4952-form-2025::sec::specific-instructions::b01).
 *
 * The interest of a fund that trades for its owners' account goes from line 8
 * to Schedule E (onScheduleE.ts): "if any part of the interest is attributable
 * to a trade or business that isn't a passive activity, enter that part on the
 * schedule where you report other expenses for that trade or business"
 * (::part-iii-investment-interest-expense::b01). It is investment interest only
 * of an owner who does not materially participate (usc-26-2025::sec::s163::d-5,
 * (A)(ii)), so the holding's answer decides, and with material participation
 * the K-1 is a gap: its text and the statute then differ on the limit.
 *
 * Line 5: code B less every deduction the K-1 says an individual cannot take:
 * "only if you are allowed a deduction on your return for the expense ...
 * Don't include any miscellaneous itemized deductions" (::line-5::b01). Code B
 * repeats the K-1's own portfolio deductions (QUESTIONS.md item 6). It is also
 * less the expenses of its royalties (code I), which line 5 has as far as the
 * limits allow them (passThrough/royalties.ts). A trading fund's own losses and
 * expenses are on line 5 too (passThrough/tradingResults.ts); a fund whose code B
 * may repeat them gives the larger of the two amounts (QUESTIONS.md item 7).
 */

import { INVESTMENT_INTEREST_KEYS } from "../../facts/index.js";
import { atLeast, roundDollars, sum } from "../../money.js";
import { num, type ResolverInputs } from "../../resolverInputs.js";
import { savingsBondExclusionScope } from "../8815/resolveInfo.js";
import { entityTitle, type PassThroughEntity } from "../passThrough/items.js";
import type { ItemType } from "../passThrough/itemTypes.js";
import {
  entitiesOnReturn,
  k1EntitiesWithRoute,
  k1ItemsWithRoute,
  receivedOnReturn,
  type Receipt,
  type ReceivedItem,
} from "../passThrough/receipts.js";
import { hasTradingLoss, tradingResults } from "../passThrough/tradingResults.js";
import type { Figured } from "./otherIncome.js";

/* A trading fund with a part of line 8, and its investment interest of this year in whole dollars. */
export interface TradingFund {
  entityKey: string;
  interest: number;
}

/* The K-1s' part of line 1, with the trading funds whose part of line 8 goes on Schedule E. */
export interface K1InvestmentInterest extends Figured {
  tradingFunds: TradingFund[];
}

/* A K-1 has investment interest, printed "STMT" too: Form 4952 files for it. */
export const hasK1InvestmentInterest = (inputs: ResolverInputs): boolean =>
  k1ItemsWithRoute(inputs, "form_4952_line_1").length > 0;

/* A K-1 has investment expenses: the exception to filing the form needs that there are none. */
export const hasK1InvestmentExpenses = (inputs: ResolverInputs): boolean =>
  k1ItemsWithRoute(inputs, "form_4952_line_5").length > 0 || hasTradingLoss(inputs);

const isTradingFund = (entity: PassThroughEntity) =>
  entity.holding?.tradesFinancialInstruments === true;

/* Each K-1's items added up, in K-1 order, whole dollars. */
function byEntity(items: ReadonlyArray<ReceivedItem>): Array<[PassThroughEntity, number]> {
  const entities = [...new Set(items.map(({ entity }) => entity))];
  return entities.map((entity) => {
    const own = items.filter((each) => each.entity === entity);
    return [entity, sum(roundDollars(sum(...own.map(({ item }) => item.amount))))];
  });
}

/* A receipt that is not an amount yet. */
function openReceipt(receipt: Exclude<Receipt, { kind: "received" }>): Figured {
  return receipt.kind === "waiting"
    ? { waitsOn: receipt.factKeys }
    : { waitsOn: [], gap: receipt.reason };
}

/* Form 8815 line 9 reads Schedule E, whose row reads line 8, and line 4a reads the interest after Form 8815. */
const FORM_8815_CIRCLE =
  "The investment interest of a fund that trades depends on the interest left after Form 8815's exclusion, and the exclusion depends on Schedule E, where that interest goes. The engine does not solve the two together.";

const worksInItReason = (entity: PassThroughEntity) =>
  `${entityTitle(entity)}: the investment interest of a fund that trades is not limited for an owner who works in it (26 U.S.C. 163(d)(5)(A)), though the K-1 sends it to Form 4952 line 1, so the engine does not place it.`;

/*
 * Why a trading fund's interest is not known, besides its K-1's own limits: the
 * owner works in the fund, or has not said, or Form 8815 files.
 */
function fundsOpen(inputs: ResolverInputs, funds: PassThroughEntity[]): Figured | undefined {
  if (funds.length === 0) return undefined;
  const working = funds.find((entity) => entity.holding?.materiallyParticipated === true);
  if (working) return { waitsOn: [], gap: worksInItReason(working) };
  if (savingsBondExclusionScope(inputs).resolution.value === true) {
    return { waitsOn: [], gap: FORM_8815_CIRCLE };
  }
  const unanswered = funds.filter((entity) => entity.holding?.materiallyParticipated === undefined);
  return unanswered.length === 0
    ? undefined
    : { waitsOn: unanswered.map((entity) => entity.holdingKey) };
}

/*
 * With no fund interest this year, last year's disallowed interest (line 2) may
 * still be a trading fund's: the first fund on the return takes it.
 */
function fundOfCarryover(inputs: ResolverInputs): PassThroughEntity[] {
  const carryover = num(inputs, INVESTMENT_INTEREST_KEYS.disallowedCarryover) ?? 0;
  const ofFunds = num(inputs, INVESTMENT_INTEREST_KEYS.tradingFundDisallowedCarryover);
  if (carryover <= 0 || ofFunds === 0) return [];
  return entitiesOnReturn(inputs)
    .filter((entity) => isTradingFund(entity) && entity.holding?.materiallyParticipated !== true)
    .slice(0, 1);
}

export function k1InvestmentInterest(inputs: ResolverInputs): K1InvestmentInterest {
  const onK1s = byEntity(k1EntitiesWithRoute(inputs, "form_4952_line_1"));
  const withInterest = onK1s.map(([entity]) => entity).filter(isTradingFund);
  const funds = withInterest.length > 0 ? withInterest : fundOfCarryover(inputs);
  const receipt = receivedOnReturn(inputs, "form_4952_line_1");
  const amounts = receipt.kind === "received" ? byEntity(receipt.items) : [];
  const allowed = new Map(amounts.map(([entity, amount]) => [entity.key, amount]));
  const tradingFunds = funds.map(({ key }) => ({
    entityKey: key,
    interest: allowed.get(key) ?? 0,
  }));
  if (receipt.kind !== "received") return { tradingFunds, ...openReceipt(receipt) };
  const open = fundsOpen(inputs, funds);
  if (open) return { tradingFunds, ...open };
  return { tradingFunds, waitsOn: [], amount: sum(...amounts.map(([, amount]) => amount)) };
}

/*
 * The most of last year's disallowed interest that may go on Schedule E: the
 * part the taxpayer says a trading fund had, all of it until they say. For the
 * bounds set before Form 4952 is figured (461/otherLosses.ts, schedule-eic/possible.ts).
 */
export function fundCarryoverCeiling(inputs: ResolverInputs): number {
  if (k1InvestmentInterest(inputs).tradingFunds.length === 0) return 0;
  return (
    num(inputs, INVESTMENT_INTEREST_KEYS.tradingFundDisallowedCarryover) ??
    num(inputs, INVESTMENT_INTEREST_KEYS.disallowedCarryover) ??
    0
  );
}

/* The K-1's own deductions that code B repeats: one that nobody can take, and one that line 5 has already. */
const NOT_FROM_CODE_B: ReadonlyArray<ItemType> = [
  "nondeductible_portfolio_deduction",
  "royalty_deduction",
];

const notFromCodeB = ({ items }: PassThroughEntity) =>
  sum(...items.filter((item) => NOT_FROM_CODE_B.includes(item.type)).map((item) => item.amount));

/* The part of each trading fund's results on one side of 0, positive (passThrough/tradingResults.ts). */
const tradingPart = (items: ReadonlyArray<ReceivedItem>, sign: 1 | -1) =>
  byEntity(
    items
      .filter(({ item }) => sign * (item.amount ?? 0) > 0)
      .map(({ entity, item }) => ({ entity, item: { ...item, amount: sign * item.amount! } })),
  );

/* Line 4d: the trading funds' gains, which no Schedule D line has. */
export function k1TradingGains(inputs: ResolverInputs): Figured {
  const receipt = tradingResults(inputs);
  if (receipt.kind !== "received") return openReceipt(receipt);
  return {
    amount: sum(...tradingPart(receipt.items, 1).map(([, amount]) => amount)),
    waitsOn: [],
  };
}

export function k1InvestmentExpenses(inputs: ResolverInputs): Figured {
  const receipt = receivedOnReturn(inputs, "form_4952_line_5");
  const trading = tradingResults(inputs);
  if (receipt.kind !== "received") return openReceipt(receipt);
  if (trading.kind !== "received") return openReceipt(trading);
  const unread = receipt.items.filter(({ item }) => item.amount === undefined);
  if (unread.length > 0) return { waitsOn: unread.map(({ entity }) => entity.key) };
  const stated = new Map(
    byEntity(receipt.items).map(([entity, amount]) => [
      entity.key,
      atLeast(0, sum(amount, -notFromCodeB(entity))),
    ]),
  );
  for (const [{ key }, loss] of tradingPart(trading.items, -1)) {
    stated.set(key, atLeast(stated.get(key) ?? 0, loss));
  }
  return { amount: sum(...stated.values()), waitsOn: [] };
}
