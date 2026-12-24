/*
 * An interest that ended or got smaller this year: whether it was sold, and the
 * sale itself, which is a Form 8949 row of its own
 * (federal/passThrough/openFacts.ts, disposal.ts).
 */

import { disposedOfAllStock, disposedOfPart } from "../federal/passThrough/disposal.js";
import { endsInLiquidation } from "../federal/passThrough/partnerBasis.js";
import { isPubliclyTraded } from "../federal/passThrough/publiclyTraded.js";
import { saleBasisDifference } from "../federal/passThrough/saleBasis.js";
import { formatDollars, roundDollars } from "../money.js";
import {
  isPartner,
  isShareholder,
  isTrust,
  ofHolding,
  type K1Case,
  type QuestionRule,
} from "./rule.js";

/*
 * The K-1 says that the interest ended or went down: the Final K-1 box, item J
 * of a partnership's K-1, or no shares at the end of the year. A partnership
 * interest that ended in a distribution of property has its own fact (Form 7217).
 */
function mayHaveEnded({ entity }: K1Case): boolean {
  const { k1 } = entity;
  if (k1.form === "1041" || endsInLiquidation(entity)) return false;
  if (k1.form === "1120-S") return k1.finalK1 === true || disposedOfAllStock(entity);
  return k1.finalK1 === true || k1.decreasedBySale === true || k1.decreasedByExchange === true;
}

/* The interest is gone, not to a spouse, and no recorded sale has the stated gain. */
function saleUnknown(k1: K1Case): boolean {
  const { disposedOfEntirely, disposedToSpouse, gainOnDisposition } = k1.holding;
  if (disposedOfEntirely !== true || isTrust(k1)) return false;
  if (isShareholder(k1) && disposedToSpouse !== false) return false;
  const gain = roundDollars(gainOnDisposition);
  if (gain === undefined) return true;
  return gain !== 0 && roundDollars(k1.entity.dispositionSaleGain) !== gain;
}

/*
 * The part of the price that is paid later. A missing answer is read as "no",
 * and then all of the gain is this year's (k1Holding.ts paidOverTime). Stock and
 * units of an established market have no installment method
 * (usc-26-2025::sec::s453::k), and a loss is this year's in any case.
 */
function mayBePaidLater({ entity, holding }: K1Case): boolean {
  const sold = holding.disposedOfEntirely === true || holding.partialDisposal !== undefined;
  return (
    sold &&
    entity.form !== "1041" &&
    !isPubliclyTraded(entity) &&
    holding.disposedToSpouse !== true &&
    (holding.gainOnDisposition ?? 1) > 0 &&
    holding.paidOverTime === undefined
  );
}

/* Asked first: an interest that ended without a sale can be more than the return takes. */
export const ENDED_RULES: ReadonlyArray<QuestionRule> = [
  ofHolding(
    ["disposedOfEntirely"],
    (k1) => k1.holding.disposedOfEntirely === undefined && mayHaveEnded(k1),
    (k1) =>
      isShareholder(k1)
        ? "The K-1 says that it is the final one, or that you had no shares at the end of 2025. Did you give up all of your stock in 2025: sold it, gave it away, had it bought back, or got paid out when the corporation closed?"
        : "The K-1 says that it is the final one, or that your share went down by a sale or an exchange. Did you sell your whole interest in 2025, to someone who is not a relative or a business of yours? If you sold only a part, or the partnership closed and paid you out, the answer is no.",
    { always: true, whenStopped: true },
  ),
];

export const SALE_RULES: ReadonlyArray<QuestionRule> = [
  ofHolding(
    ["disposedToSpouse"],
    (k1) =>
      isShareholder(k1) &&
      disposedOfAllStock(k1.entity) &&
      k1.holding.disposedToSpouse === undefined,
    "Did all of the stock go to your spouse, or to a former spouse because of a divorce?",
  ),
  ofHolding(
    ["paidOverTime"],
    mayBePaidLater,
    "Were you paid the whole price in 2025, or does a part of it come later, such as a note, installments or an earn-out?",
    { always: true },
  ),
  ofHolding(
    ["gainOnDisposition", "dispositionSaleKeys"],
    saleUnknown,
    (k1) =>
      `About the sale: when did you buy the interest, when did you sell it, what were you paid${isPartner(k1) ? " (with your share of the partnership's debts that you no longer owe)" : ""}, and what was your tax basis in it on the day of the sale? If you bought it at different times, give each purchase apart. Did a broker send you a Form 1099-B for the sale?${isPartner(k1) ? " Its basis is what you paid, and your tax basis changes each year: the sales schedule that comes with the K-1, or last year's basis worksheet with this year's K-1, gives it." : ""}`,
  ),
  ofHolding(
    ["dispositionSaleKeys"],
    (k1) => saleBasisDifference(k1.entity) !== undefined,
    (k1) => {
      const { sale = 0, worksheet = 0 } = saleBasisDifference(k1.entity) ?? {};
      return `The sale is recorded with a tax basis of $${formatDollars(sale)}, but your basis on January 1 with this year's K-1 gives $${formatDollars(worksheet)}. Which one is right? A broker, or your own record of what you paid, often shows the price of the interest and not the tax basis, which goes up with income and down with losses and distributions. If the first one is right, then the basis on January 1, or what you put in during 2025, is not.`;
    },
  ),
  ofHolding(
    ["partialDisposal"],
    (k1) => disposedOfPart(k1.entity) && k1.holding.partialDisposal === undefined,
    "The K-1 shows fewer shares at the end of 2025 than at the start. On what day did you sell or give up the shares, what was your basis in those shares on January 1, 2025, and what distributions did you get on them before that day (0 if none)? If you sold them: when did you buy them, what were you paid, and what was your basis in them on that day?",
  ),
];
