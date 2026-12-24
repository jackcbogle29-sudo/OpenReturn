/*
 * The basis of an interest sold this year, from its two sources: the recorded
 * sale (a Form 1099-B, or what the owner said) and the K-1's own worksheet. A
 * broker reports what the units cost. The owner's basis has moved since: a
 * partner's rises with income and falls with losses and distributions
 * (usc-26-2025::sec::s705::a-1, ::a-2), a shareholder's too
 * (usc-26-2025::sec::s1367::a-1, ::a-2), and the gain is what the sale brought
 * less that basis (usc-26-2025::sec::s1001::a).
 *
 * A partner's price and basis both count the share of the partnership's debts that
 * the buyer takes over, or both leave it out: the gain is the same, "liabilities
 * shall be treated in the same manner as liabilities in connection with the sale or
 * exchange of property not associated with partnerships" (usc-26-2025::sec::s752::d).
 * One with the debts and one without is wrong by all of them. Which it is follows
 * from the price, so the right basis is one amount: the owner gives a price with the
 * debts in it (K1_INTEREST_ACCOUNT), and a broker's price on Form 1099-B is the money
 * alone. An owner whose basis is the worksheet's without the debts may have left them
 * out of the price too: that is asked (priceLeavesOutDebts), since the basis does not say.
 */

import { isOwnersSaleKey } from "../../facts/kinds/trade.js";
import { atLeast, sum } from "../../money.js";
import { figureBasis, figureDisposalBasis } from "./basis.js";
import { disposedOfPart } from "./disposal.js";
import type { PassThroughEntity } from "./items.js";
import { BASIS_ROUNDING, figurePartnerBasis, partnerDebtsOf } from "./partnerBasis.js";

/* The price of the recorded sale has the partner's share of the debts in it. */
export const priceCountsDebts = ({ holding }: PassThroughEntity): boolean =>
  holding?.priceLeavesOutDebts !== true &&
  (holding?.dispositionSaleKeys ?? []).some(isOwnersSaleKey);

/* The worksheet's basis at the sale, as this sale's price has it. */
interface BasisAtSale {
  /* Below 0 when a broker's price leaves out debts that are more than the basis. */
  basis: number;
  /* The partner's share of the debts just before the sale, and whether `basis` has it in it. */
  debts: number;
  countsDebts: boolean;
}

/*
 * A partner's is line 18, with the share of the debts at the sale in it (line 3a;
 * partnerBasis.ts shareAtTheEnd), less that share for a broker's sale. A
 * shareholder's is Form 7203 line 15, of the first form when only a part of the stock
 * was sold: "Use the first to figure your stock basis at the date of sale"
 * (irs-7203-inst-2025::sec::line-13::b01). Undefined while the worksheet waits or
 * cannot be figured.
 */
function basisAtSale(entity: PassThroughEntity): BasisAtSale | undefined {
  if (entity.form === "1120-S") {
    const known = entity.holding?.stockBasisAtStart !== undefined;
    const figure = disposedOfPart(entity) ? figureDisposalBasis : figureBasis;
    const basis = known ? figure(entity) : undefined;
    return basis?.kind === "figured"
      ? { basis: basis.figures.stock.line15, debts: 0, countsDebts: false }
      : undefined;
  }
  const worksheet = figurePartnerBasis(entity);
  if (worksheet.kind !== "figured") return undefined;
  const { line18, line3a } = worksheet.figures.lines;
  const countsDebts = priceCountsDebts(entity);
  return { basis: countsDebts ? line18 : line18 - line3a, debts: line3a, countsDebts };
}

/* All of the interest was sold, or the part of the stock that the owner's answer is about. */
const isSold = (entity: PassThroughEntity) =>
  entity.holding?.disposedOfEntirely === true ||
  (disposedOfPart(entity) && entity.holding?.partialDisposal !== undefined);

const agree = (one: number, other: number) => Math.abs(sum(one, -other)) <= BASIS_ROUNDING;

export interface SaleBasisDifference extends BasisAtSale {
  /* The basis of the recorded sale. */
  sale: number;
  /*
   * The stated basis on January 1 leaves the debts of that day out, as a broker's or
   * a partnership's sales schedule does: they alone explain the difference. The basis
   * with them in it.
   */
  startWithDebts?: number;
  /* The basis is right for a price without the debts, and nobody has said if the owner's price has them. */
  priceUnclear?: boolean;
}

/*
 * The two amounts when they differ; undefined when they agree, or when one is
 * not known. The K-1 then waits on the holding: only the owner knows which one is
 * right, and the higher one would hide a gain or allow a loss.
 */
export function saleBasisDifference(entity: PassThroughEntity): SaleBasisDifference | undefined {
  const { holding, dispositionSaleBases: bases } = entity;
  if (bases === undefined || !isSold(entity)) return undefined;
  const sale = sum(...bases);
  const worksheet = basisAtSale(entity);
  if (worksheet === undefined || agree(sale, atLeast(0, worksheet.basis))) return undefined;
  const start = partnerDebtsOf(entity)?.start ?? 0;
  const leftOut = start > 0 && agree(sale, worksheet.basis + start);
  const { basis, debts, countsDebts } = worksheet;
  const priceUnclear =
    countsDebts && debts > 0 && !leftOut && holding?.priceLeavesOutDebts === undefined;
  return {
    ...worksheet,
    sale,
    ...(priceUnclear && agree(sale, atLeast(0, basis - debts)) && { priceUnclear }),
    ...(leftOut ? { startWithDebts: (holding?.partnershipBasisAtStart ?? 0) + start } : {}),
  };
}

/*
 * Why the recorded sale cannot give the gain: a broker's price leaves the debts out,
 * and they are more than the basis, so the gain is above the whole price.
 */
export function saleBasisGap(entity: PassThroughEntity): string | undefined {
  if (entity.holding?.disposedOfEntirely !== true) return undefined;
  const { basis, debts } = basisAtSale(entity) ?? { basis: 0, debts: 0 };
  const keys = entity.holding.dispositionSaleKeys ?? [];
  if (debts > 0 && keys.some(isOwnersSaleKey) && !keys.every(isOwnersSaleKey)) {
    return `a part of the interest was sold through a broker and a part without one. The broker's price leaves out your share of the partnership's debts, $${debts} in all (item K1), the other price has it, and nothing says how much of it goes with each part.`;
  }
  if (basis >= -BASIS_ROUNDING || saleBasisDifference(entity)?.startWithDebts !== undefined) {
    return undefined;
  }
  return `without your $${debts} share of the partnership's debts (item K1), your basis at the sale is below zero (-$${-basis}), so the gain is more than the broker's price. Form 8949 then needs the debts in the price (section 752(d)), which is not modeled for a sale on Form 1099-B. If the basis given for January 1 leaves the debts of that day out, add them to it.`;
}
