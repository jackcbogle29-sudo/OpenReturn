/*
 * The same line 1 stock row on Schedules D (540) and (540NR). Form 8949
 * supplies the validated code and amount, including its gaps and zeroes.
 */
import { isDigitalAssetBox } from "../../../federal/8949/boxes.js";
import type { BoxedTrade } from "../../../federal/8949/copyPlan.js";
import { roundDollars, sum } from "../../../money.js";

interface StockSale {
  basis: number;
  californiaBasis?: number;
  proceeds: number;
  amount: number;
}

interface SaleBases {
  federalBasis?: number;
  californiaBasis?: number;
  /* Column (c) for this row only. */
  basis: number | undefined;
  saleGap?: string;
}

type Rule = (sale: StockSale) => SaleBases;

/*
 * DECISION (2026-12-25, by the author, schedule-d-ca-2): line 1(c) takes the
 * "cost or adjusted basis of the asset for California purposes"
 * (ca-540-sched-d-inst-2025::sec::line-1::b02). Form 8949 puts the correction
 * or disallowed loss in (g) instead (irs-8949-inst-2025::sec::part-ii::b31,
 * b39). There is no (g) here. Subtract that printed amount from the printed
 * cost for the row. B corrects the basis itself. W changes only the loss
 * shown here: IRC 1091(d) adjusts the replacement shares, not the ones sold.
 */
const STOCK_ADJUSTMENTS = new Map<string, Rule>([
  [
    "B",
    ({ basis, californiaBasis, amount }) => {
      const federalBasis = roundDollars(basis) - roundDollars(amount);
      return {
        federalBasis,
        californiaBasis: roundDollars(californiaBasis),
        basis: californiaBasis ?? federalBasis,
      };
    },
  ],
  [
    "W",
    ({ basis, californiaBasis, proceeds, amount }) => {
      const costs = { federalBasis: basis, californiaBasis, basis: undefined };
      // IRC 1091(a), (b) and 26 CFR 1.1091-1(c): the loss of the matched shares.
      if (californiaBasis !== undefined && californiaBasis !== basis) {
        return {
          ...costs,
          saleGap:
            "Form 8949 code W: a different California basis needs the California loss on the matched shares.",
        };
      }
      /*
       * Form 8949 allows W with zero when no federal loss is disallowed
       * (b39). That zero still says nothing about a different California loss.
       */
      if (amount < 0 || (amount > 0 && amount > sum(basis, -proceeds))) {
        return {
          ...costs,
          saleGap:
            "Form 8949 code W cannot be negative or disallow more than the loss on this sale.",
        };
      }
      return { ...costs, basis: roundDollars(basis) - roundDollars(amount) };
    },
  ],
]);

export function saleBases(
  { adjustment, basis, box, trade }: BoxedTrade,
  californiaBasis: number | undefined,
): SaleBases & { adjusted: boolean } {
  const costs = {
    federalBasis: basis,
    californiaBasis,
    basis: californiaBasis ?? basis,
    adjusted: false,
  };
  if (!adjustment || trade.noShareCount || isDigitalAssetBox(box)) {
    return { ...costs, adjusted: (trade.adjustmentAmount ?? 0) !== 0 };
  }
  const { code, amount, codeGap, amountGap } = adjustment;
  const saleGap = codeGap ?? amountGap;
  if (saleGap !== undefined || code === undefined || amount === undefined) {
    return { ...costs, saleGap };
  }
  const rule = STOCK_ADJUSTMENTS.get(code);
  if (!rule) {
    /*
     * A single reporting code can carry zero. Two netted adjustments
     * cannot be separated even when their total is zero.
     */
    if (amount === 0 && code.length === 1) return costs;
    return {
      ...costs,
      saleGap: `California Schedule D cannot apply Form 8949 code ${code} to a stock sale.`,
    };
  }
  if (basis === undefined) return { ...costs, basis: undefined };
  return { ...rule({ basis, californiaBasis, proceeds: trade.proceeds, amount }), adjusted: false };
}
