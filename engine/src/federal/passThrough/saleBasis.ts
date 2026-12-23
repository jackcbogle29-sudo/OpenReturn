/*
 * The basis of an interest sold this year, from its two sources: the recorded
 * sale (a Form 1099-B, or what the owner said) and the K-1's own worksheet. A
 * broker reports what the units cost. The owner's basis has moved since: a
 * partner's rises with income and falls with losses and distributions
 * (usc-26-2025::sec::s705::a-1, ::a-2), a shareholder's too
 * (usc-26-2025::sec::s1367::a-1, ::a-2), and the gain is what the sale brought
 * less that basis (usc-26-2025::sec::s1001::a).
 */

import { sum } from "../../money.js";
import { figureBasis } from "./basis.js";
import type { PassThroughEntity } from "./items.js";
import { figurePartnerBasis } from "./partnerBasis.js";

/*
 * The worksheet's basis at the sale. A partner's is line 18, after the share of
 * the partnership's liabilities is gone (line 9a). A sale whose price counts
 * those liabilities, as section 752(d) has it
 * (usc-26-2025::sec::s752::d), has a basis that counts them too: the gain is
 * the same. A shareholder's is Form 7203 line 15. Empty while the worksheet
 * waits or cannot be figured.
 */
function worksheetBases(entity: PassThroughEntity): number[] {
  if (entity.form === "1120-S") {
    const known = entity.holding?.stockBasisAtStart !== undefined;
    const basis = known ? figureBasis(entity) : undefined;
    return basis?.kind === "figured" ? [basis.figures.stock.line15] : [];
  }
  const basis = figurePartnerBasis(entity);
  if (basis.kind !== "figured") return [];
  const { line18, line9a } = basis.figures.lines;
  return [line18, line18 + line9a];
}

/* The two sources round each box and each lot to a dollar: a few dollars are no difference. */
export const BASIS_ROUNDING = 10;

/*
 * The two amounts when they differ; undefined when they agree, or when one is
 * not known. The K-1 then waits on the holding: only the owner knows which one is
 * right, and the higher one would hide a gain or allow a loss.
 */
export function saleBasisDifference(
  entity: PassThroughEntity,
): { sale: number; worksheet: number } | undefined {
  const sale = entity.dispositionSaleBasis;
  if (entity.holding?.disposedOfEntirely !== true || sale === undefined) return undefined;
  const bases = worksheetBases(entity);
  if (bases.length === 0) return undefined;
  const agree = bases.some((basis) => Math.abs(sum(sale, -basis)) <= BASIS_ROUNDING);
  return agree ? undefined : { sale, worksheet: bases[0] };
}
