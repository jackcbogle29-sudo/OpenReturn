import type { EsppResult } from "../../espp/resolve.js";
import {
  correctBasisKeyOf,
  isCorrectBasisFact,
  isCorrectBasisKey,
  isForm8949Box,
  isLongTermBox,
  makeForm8949BoxDecisionKey,
  makeOtherSharesFactKey,
  printsShareCount,
  printsUnitCount,
  tradeRowsOf,
  type Form8949Box,
  type TradeFactValue,
} from "../../facts/index.js";
import { exchangeRateGap, waitsForExchangeRate } from "../../incomeInDollars.js";
import { roundDollars } from "../../money.js";
import { isDigitalAssetBox } from "./boxes.js";
import type { BoxedTrade } from "./copyPlan.js";
import { withCorrectBasis } from "./correctBasis.js";
import { netProceedsOfUnreportedSale, rowAdjustment } from "./lines.js";
import { termOfDates } from "./term.js";
import { isUntestedLoss, withWashSale } from "./washSale.js";

export interface PartitionedTrades {
  short: TradeFactValue[];
  long: TradeFactValue[];
  boxed: BoxedTrade[];
  factKeys: string[];
  /* The stated-quantity key of each trade whose share count is unknown. */
  missingQuantityKeys: string[];
  /* The box decision of each trade whose term neither a decision nor the dates settle. */
  missingTermKeys: string[];
  /* The reported-basis key of each trade with no basis in box 1e and none stated. */
  missingBasisKeys: string[];
  /* The answer each sale with a corrected basis waits for (correctBasis.ts, washSale.ts). */
  missingCorrectionKeys: string[];
  /* The subset of unanswered corrections and counts holding Schedule D for Form 3922. */
  pendingPlanKeys: string[];
  /* The stated correct bases that no sale can read, asked again on Form 1040: the sale may be on no form. */
  unreadCorrectBasisKeys: string[];
}

type FactRow = { key: string; value: unknown; category: string };

type PlanFigures = Pick<EsppResult, "correctBases" | "sharesBoughtNear">;

/* What the taxpayer states about a sale: its basis, its share count, and how many other shares they got. */
interface StatedAnswers {
  numbers: Map<string, number>;
  /* Every fact as recorded, a value no line can read too. */
  values: ReadonlyMap<string, unknown>;
  /* Every sale on file by its fact key, with its stated share count. */
  sales: Map<string, TradeFactValue>;
  unreadCorrectBases: ReadonlySet<string>;
  /* What Forms 3922 say of each sale. */
  plan: PlanFigures;
}

function statedAnswers(facts: ReadonlyArray<FactRow>, plan: PlanFigures): StatedAnswers {
  const stated: StatedAnswers = {
    numbers: new Map(),
    values: new Map(facts.map((fact) => [fact.key, fact.value])),
    sales: new Map(),
    unreadCorrectBases: new Set(unreadCorrectBases(facts)),
    plan,
  };
  for (const { category, key, value } of facts) {
    if (category !== "capital_gains") continue;
    if (typeof value === "number") stated.numbers.set(key, value);
  }
  for (const { key, value } of tradeRowsOf(facts)) {
    const trade = value as TradeFactValue;
    const quantity = trade.quantity ?? stated.numbers.get(`${key}.quantity`);
    stated.sales.set(key, { ...trade, quantity });
  }
  return stated;
}

/*
 * The keys of the correct bases that cannot be used: not a number of 0 or more,
 * in another category, or next to no sale on file. Nothing else on the return
 * shows that such a basis was left out, so each is asked again. A null takes one
 * back: a fact is replaced, never deleted.
 */
function unreadCorrectBases(facts: ReadonlyArray<FactRow>): string[] {
  const readable = new Set(tradeRowsOf(facts).map((sale) => correctBasisKeyOf(sale.key)));
  return facts
    .filter((fact) => isCorrectBasisKey(fact.key) && fact.value !== null)
    .filter(
      (fact) =>
        !isCorrectBasisFact(fact) ||
        !readable.has(fact.key) ||
        typeof fact.value !== "number" ||
        fact.value < 0,
    )
    .map((fact) => fact.key);
}

/*
 * Whether a basis is stated in the place of a blank box 1e while box 1e shows
 * another amount: no line reads it, and what the taxpayer meant is the correct
 * basis. The same dollars, or a null, say nothing.
 */
function hasUnreadReportedBasis(
  trade: TradeFactValue,
  key: string,
  values: ReadonlyMap<string, unknown>,
): boolean {
  const reported = values.get(`${key}.reported_basis`) ?? undefined;
  if (trade.costBasis === undefined || reported === undefined) return false;
  return typeof reported !== "number" || roundDollars(reported) !== roundDollars(trade.costBasis);
}

/*
 * The box of a sale: the per-trade box decision wins over the dates, since
 * the broker reports the term (Form 1099-B box 2). With no decision the dates
 * set the Part (term.ts). When neither settles the term (a "VARIOUS" or blank
 * acquisition date), the engine asks for the box and the sale waits in Part I:
 * the instructions send a broker's unknown term to "your own records"
 * (irs-8949-inst-2025::sec::short-term-or-long-term::b02).
 *
 * With no decision, the statement's basis sets the box. Box A or D takes a sale
 * "with an amount shown for cost or other basis"; box B or E a sale "without an
 * amount shown for cost or other basis" (irs-8949-inst-2025::sec::part-i::b02,
 * b03; part-ii::b02, b03 the same for long-term). A blank box 1e is box B or E.
 */
function boxOf(
  trade: TradeFactValue,
  decided: unknown,
): { box: Form8949Box; longTerm: boolean; termKnown: boolean } {
  if (isForm8949Box(decided)) {
    return { box: decided, longTerm: isLongTermBox(decided), termKnown: true };
  }
  const term = termOfDates(trade.dateAcquired, trade.dateSold);
  const longTerm = term === "long";
  const basisShown = trade.costBasis !== undefined;
  const box: Form8949Box = longTerm
    ? basisShown
      ? "partII.boxD"
      : "partII.boxE"
    : basisShown
      ? "partI.boxA"
      : "partI.boxB";
  return { box, longTerm, termKnown: term !== undefined };
}

/*
 * Whether column (a) needs a count the description lacks: "For stock, include
 * the number of shares", and "For a digital asset, include ... the exact units
 * sold" (irs-8949-inst-2025::sec::part-ii::b15). Property that is not stock
 * (a bond, real estate) prints its description alone.
 */
function needsCount(trade: TradeFactValue, box: Form8949Box): boolean {
  if (isDigitalAssetBox(box)) return !printsUnitCount(trade.description);
  if (trade.noShareCount === true) return false;
  return !printsShareCount(trade.description);
}

/*
 * DECISION (2026-11-29, by the author, 8949-1): every sale is a Form 8949 row,
 * a box A or D sale with no adjustment too. Exception 1 says "You may
 * aggregate those transactions and report them directly on either line 1a ...
 * or line 8a ... of Schedule D" (irs-8949-inst-2025::sec::part-ii::b04, b05);
 * line 1 says "Enter all sales and exchanges of capital assets" on the form
 * (line-1::b01). The engine applies one rule to every return: the rows.
 */
export function partitionTrades(
  facts: ReadonlyArray<FactRow>,
  decisionByKey: Map<string, unknown>,
  plan: PlanFigures = { correctBases: new Map(), sharesBoughtNear: new Map() },
): PartitionedTrades {
  const stated = statedAnswers(facts, plan);
  const out: PartitionedTrades = {
    short: [],
    long: [],
    boxed: [],
    factKeys: [],
    missingQuantityKeys: [],
    missingTermKeys: [],
    missingBasisKeys: [],
    missingCorrectionKeys: [],
    pendingPlanKeys: [],
    unreadCorrectBasisKeys: [...stated.unreadCorrectBases],
  };
  for (const [key, trade] of stated.sales) addTrade(out, key, trade, stated, decisionByKey);
  return out;
}

/*
 * The sale with its correct basis, or with the key it waits for. For a sale of
 * plan shares the forms give the basis, and a stated one is read only when box 1e
 * is not what they say the shares cost (espp/resolve.ts, espp-4).
 */
function corrected(
  trade: TradeFactValue,
  key: string,
  box: Form8949Box,
  stated: StatedAnswers,
): { trade: TradeFactValue; waitsFor?: string } {
  const correctBasisKey = correctBasisKeyOf(key);
  const unread = stated.unreadCorrectBases.has(correctBasisKey);
  const answer = unread ? undefined : stated.numbers.get(correctBasisKey);
  const correct = stated.plan.correctBases.get(key) ?? answer;
  const converted = exchangeRateGap(trade) === undefined && !waitsForExchangeRate(trade);
  if (!converted) return { trade };
  if (correct === undefined) {
    const waits =
      unread ||
      stated.plan.correctBases.has(key) ||
      hasUnreadReportedBasis(trade, key, stated.values);
    return waits ? { trade, waitsFor: correctBasisKey } : { trade };
  }
  const sale = withCorrectBasis(trade, box, correct);
  if (sale.adjustmentGap !== undefined || !isUntestedLoss(trade, sale, box)) {
    return { trade: sale };
  }
  const otherSharesKey = makeOtherSharesFactKey(key);
  const otherShares = stated.numbers.get(otherSharesKey);
  const onForms = stated.plan.sharesBoughtNear.get(key) ?? 0;
  if (otherShares === undefined || otherShares < onForms) {
    return { trade: sale, waitsFor: otherSharesKey };
  }
  /* A partial loss needs the share count already asked for in column (a). */
  if (otherShares > 0 && trade.quantity === undefined && needsCount(trade, box)) {
    return { trade: sale, waitsFor: `${key}.quantity` };
  }
  const otherSales = [...stated.sales].filter(([each]) => each !== key).map(([, each]) => each);
  return { trade: withWashSale(sale, otherShares, otherSales) };
}

/*
 * One sale. Column (e) needs its basis: box 1e, else the basis the taxpayer
 * states. "For noncovered securities, enter the correct basis of the property
 * in column (e) if: No basis is shown on Form 1099-B or Form 1099-DA"
 * (irs-8949-inst-2025::sec::part-ii::b27). With neither, the engine asks for
 * it and the sale waits; it never takes the basis as $0.
 */
function addTrade(
  out: PartitionedTrades,
  key: string,
  printed: TradeFactValue,
  stated: StatedAnswers,
  decisionByKey: Map<string, unknown>,
): void {
  const boxKey = makeForm8949BoxDecisionKey(printed.tradeId);
  const { box, longTerm, termKnown } = boxOf(printed, decisionByKey.get(boxKey));
  if (printed.quantity === undefined && needsCount(printed, box)) {
    out.missingQuantityKeys.push(`${key}.quantity`);
  }
  if (!termKnown) out.missingTermKeys.push(boxKey);
  const { trade, waitsFor } = corrected(
    netProceedsOfUnreportedSale(printed, box),
    key,
    box,
    stated,
  );
  if (waitsFor !== undefined) {
    if (waitsFor !== `${key}.quantity`) out.missingCorrectionKeys.push(waitsFor);
    if (stated.plan.correctBases.has(key)) out.pendingPlanKeys.push(waitsFor);
  }
  (longTerm ? out.long : out.short).push(trade);
  const blankColumn = trade.basisColumnBlank === true ? 0 : undefined;
  const basis = trade.costBasis ?? stated.numbers.get(`${key}.reported_basis`) ?? blankColumn;
  // A sale in a foreign currency not converted has no amounts (incomeInDollars.ts).
  const rateGap = exchangeRateGap(printed);
  const waitsForRate = waitsForExchangeRate(printed);
  const basisMissing = basis === undefined && !waitsForRate && rateGap === undefined;
  if (basisMissing) out.missingBasisKeys.push(`${key}.reported_basis`);
  const adjustment =
    trade.adjustmentGap === undefined
      ? rowAdjustment(trade.adjustmentCode, trade.adjustmentAmount, box, {
          contingentPaymentDebt: trade.contingentPaymentDebt,
        })
      : { codeGap: trade.adjustmentGap, amountGap: trade.adjustmentGap };
  out.boxed.push({
    trade,
    box,
    basis,
    ...(waitsForRate && { waitsForRate: true }),
    ...((!termKnown || basisMissing || waitsFor !== undefined) && { waitsForAnswer: true }),
    ...(rateGap !== undefined && { rateGap }),
    ...(Object.keys(adjustment).length > 0 && { adjustment }),
  });
  out.factKeys.push(key);
}
