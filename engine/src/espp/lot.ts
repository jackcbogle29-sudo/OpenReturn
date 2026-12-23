/*
 * The ordinary income of one lot: the shares of one Form 3922 in one sale. Each
 * share stands alone (cfr-26-2025::sec::s1.421-2::a-2), so a sale of several
 * purchases is figured lot by lot. Pure arithmetic on the form's boxes.
 */

import type { EsppPurchaseFactValue } from "../facts/index.js";
import { isAfterYears } from "../federal/4797/dates.js";
import { atLeast, sum } from "../money.js";

export interface EsppLot {
  form: Pick<EsppPurchaseFactValue, "box3" | "box4" | "box5" | "box8">;
  /* Boxes 1 and 2 and the date of sale, YYYY-MM-DD. */
  granted: string;
  exercised: string;
  sold: string;
  /* In the form's units: before a later split. */
  shares: number;
  /* The lot's part of Form 1099-B box 1d. */
  proceeds: number;
}

const YEARS_AFTER_GRANT = 2;

/*
 * The holding period: "no disposition of such share is made by him within 2
 * years after the date of the granting of the option nor within 1 year after
 * the transfer of such share to him" (usc-26-2025::sec::s423::a). The
 * anniversary itself is too early: a grant of June 1, 2006 needs a sale on June
 * 2, 2008 or later (cfr-26-2025::sec::s1.421-2::b-1-ii-ex1).
 *
 * DECISION (2026-12-23, by the author, espp-1): the 1 year starts at box 2, not
 * box 7. Box 7 is "the date legal title of the shares was first transferred" by
 * the employee, often the deposit with the broker
 * (irs-3921-inst-2025::sec::box-7-date-legal-title-transferred::b01,
 * ::specific-instructions-for-form-3922::b02). The law counts from "the
 * transfer to an individual ... pursuant to his exercise"
 * (cfr-26-2025::sec::s1.421-1::g), which is the exercise.
 */
export function heldLongEnough({ granted, exercised, sold }: EsppLot): boolean {
  return isAfterYears(granted, sold, YEARS_AFTER_GRANT) && isAfterYears(exercised, sold, 1);
}

/* "The amount paid for the share under the option" (usc-26-2025::sec::s423::c-1). */
export const paidFor = ({ form, shares }: Pick<EsppLot, "form" | "shares">): number =>
  shares * form.box5;

/*
 * Held long enough: "the lesser of" the value at the sale over the price paid,
 * and the value at the grant over the option price, which box 8 gives when it
 * was not fixed at the grant (usc-26-2025::sec::s423::c, c-1, c-2, c-cont). A
 * sale at or below cost has none (irs-pub-525-2025::sec::statutory-stock-options::b10).
 * Not held long enough: the value at the exercise over the price paid. "This
 * ordinary income isn't limited to your gain from the sale of the stock" (::b11).
 *
 * DECISION (2026-12-23, by the author, espp-3): the value at the sale is box 1d
 * for the shares sold. The law says "fair market value ... at the time of such
 * disposition" (::s423::c-1); box 1d can be less by a commission, and no
 * document prints the value.
 */
export function ordinaryIncome(lot: EsppLot): number {
  const { box3, box4, box5, box8 } = lot.form;
  if (!heldLongEnough(lot)) return atLeast(0, lot.shares * (box4 - box5));
  const discountAtGrant = atLeast(0, lot.shares * (box3 - (box8 ?? box5)));
  return Math.min(discountAtGrant, atLeast(0, sum(lot.proceeds, -paidFor(lot))));
}
