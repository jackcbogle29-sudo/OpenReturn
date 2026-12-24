/*
 * An interest that ended or got smaller this year: whether it was sold, and the
 * sale itself, which is a Form 8949 row of its own
 * (federal/passThrough/openFacts.ts, disposal.ts).
 */

import { isOwnersSaleKey } from "../facts/index.js";
import { disposedOfAllStock, disposedOfPart } from "../federal/passThrough/disposal.js";
import { endsInLiquidation, partnerDebtsOf } from "../federal/passThrough/partnerBasis.js";
import { isPubliclyTraded } from "../federal/passThrough/publiclyTraded.js";
import { saleBasisDifference } from "../federal/passThrough/saleBasis.js";
import { atLeast, formatDollars, roundDollars, sum } from "../money.js";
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

/* "$8,000", or nothing for a K-1 with no debts, or one that does not print them. */
const debtsAtSale = ({ entity }: K1Case) => partnerDebtsOf(entity)?.end ?? 0;

/*
 * The price and the basis count the partner's share of the debts, or both leave it
 * out (saleBasis.ts): the owner's own sale has it in both, a broker's in none.
 */
function aboutTheSale(k1: K1Case): string {
  const debts = debtsAtSale(k1);
  const inBoth = `Count your share of the partnership's debts that the buyer took over${debts > 0 ? `, $${formatDollars(debts)} by item K1,` : ""} in what you were paid and in the basis.`;
  const broker = `Its basis is what you paid, and your tax basis changes each year: the sales schedule that comes with the K-1, or last year's basis worksheet with this year's K-1, gives it.${debts > 0 ? " With a Form 1099-B, leave the debts out of the basis, because its price leaves them out." : ""}`;
  return [
    "About the sale: when did you buy the interest, when did you sell it, what were you paid, and what was your tax basis in it on the day of the sale? If you bought it at different times, give each purchase apart.",
    ...(isPartner(k1) ? [inBoth] : []),
    "Did a broker send you a Form 1099-B for the sale?",
    ...(isPartner(k1) ? [broker] : []),
  ].join(" ");
}

/* The debts of January 1 alone explain the difference: the basis of that day leaves them out, or the sale's has them once too often. */
function debtsAtTheStart({ entity, holding }: K1Case): string {
  const { sale = 0, basis = 0, startWithDebts = 0 } = saleBasisDifference(entity) ?? {};
  const start = holding.partnershipBasisAtStart ?? 0;
  const itHasThem =
    basis < 0
      ? "If it has them in it, the debts are more than your basis at the sale, and a CPA must figure the gain."
      : `If it has them in it, the right basis for the sale is $${formatDollars(basis)}.`;
  return `The sale is recorded with a tax basis of $${formatDollars(sale)}. Your basis on January 1 with this year's K-1 gives another amount, and the difference is your share of the partnership's debts on January 1, $${formatDollars(startWithDebts - start)} by item K1. Does the $${formatDollars(start)} that you gave for January 1 have those debts in it? If it leaves them out, as a sales schedule does, your basis that day was $${formatDollars(startWithDebts)}, and the sale is right. ${itHasThem}`;
}

/*
 * The debts alone explain the difference, and the price decides: a basis without them
 * is right next to a price without them, also when the partnership had paid them back
 * before the sale and the K-1 prints the 0 that was left.
 */
function debtsInThePrice({ entity }: K1Case): string {
  const { sale = 0, basis = 0, debts = 0 } = saleBasisDifference(entity) ?? {};
  const price = formatDollars(sum(entity.dispositionSaleGain, sale));
  return `The sale is recorded with a price of $${price} and a tax basis of $${formatDollars(sale)}. That basis leaves out your $${formatDollars(debts)} share of the partnership's debts (item K1). Does the $${price} have that share in it? If it is only the money that you got, or if the debts were paid back before the sale, the answer is no, and the sale is right as it is. If it has the debts in it, the tax basis must have them too: $${formatDollars(basis)}.`;
}

function basesDiffer({ entity }: K1Case): boolean {
  const difference = saleBasisDifference(entity);
  return (
    difference !== undefined &&
    difference.startWithDebts === undefined &&
    difference.priceUnclear !== true
  );
}

function whichBasis({ entity }: K1Case): string {
  const { sale = 0, basis = 0, debts = 0, countsDebts } = saleBasisDifference(entity) ?? {};
  const share = `your $${formatDollars(debts)} share of the partnership's debts`;
  const withDebts = countsDebts
    ? ` That is with ${share}, which the price must have in it too.`
    : ` That is without ${share}, because the broker's price leaves it out.`;
  const start = disposedOfPart(entity) ? "the basis of those shares" : "your basis";
  return `The sale is recorded with a tax basis of $${formatDollars(sale)}, but ${start} on January 1 with this year's K-1 gives $${formatDollars(atLeast(0, basis))}.${debts > 0 ? withDebts : ""} Which one is right? A broker, or your own record of what you paid, often shows the price of the interest and not the tax basis, which goes up with income and down with losses and distributions. If the first one is right, then the basis on January 1, or what you put in during 2025, is not.`;
}

const possibleSales = ({ entity }: K1Case) => entity.possibleSales ?? [];

/*
 * A recorded sale may be this interest's (brokerSales.ts), and no other question asks
 * how the interest was sold.
 */
function saleUnplaced(k1: K1Case): boolean {
  const { entity, holding } = k1;
  const askedOfSale =
    saleUnknown(k1) ||
    (holding.disposedOfEntirely === undefined && mayHaveEnded(k1)) ||
    (disposedOfPart(entity) && holding.partialDisposal === undefined);
  return !askedOfSale && possibleSales(k1).length > 0;
}

/* A day with many sales: enough of them to know the statement by. */
const NAMED_SALES = 3;

/* The two seldom have the same amounts, so the question says why. */
function whichSale(k1: K1Case): string {
  const sales = possibleSales(k1);
  const named = sales
    .slice(0, NAMED_SALES)
    .map(
      ({ description, dateSold, proceeds }) =>
        `"${description}", sold ${dateSold} for $${formatDollars(proceeds)}`,
    );
  const more = sales.length - named.length;
  const all = [...named, ...(more > 0 ? [`${more} more`] : [])].join("; ");
  const which = sales.length > 1 ? "one of these" : "this";
  const interest = `your interest in ${k1.entity.name}`;
  const recorded = `The return has a sale from a Form 1099-B that may be of ${interest}: ${all}.`;
  return k1.holding.dispositionSaleKeys?.some(isOwnersSaleKey) === true
    ? `${recorded} You also told me about a sale of it yourself. Is ${which} that same sale? The amounts can differ, because a broker can split a sale${isPartner(k1) ? " and leaves out the partnership's debts" : ""}. Or did you sell one part through the broker and another part without one? Or is it something else that you sold?`
    : `${recorded} Is ${which} a sale of it? If so, did you sell all of the interest or a part, and what was your tax basis in what you sold on that day? A broker shows what you paid, and your tax basis changes each year.`;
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
  ofHolding(["gainOnDisposition", "dispositionSaleKeys"], saleUnknown, aboutTheSale),
  ofHolding(["unrelatedSaleKeys"], saleUnplaced, whichSale, {
    saleKeys: (k1) => possibleSales(k1).map(({ key }) => key),
  }),
  ofHolding(
    ["dispositionSaleKeys", "partnershipBasisAtStart"],
    (k1) => saleBasisDifference(k1.entity)?.startWithDebts !== undefined,
    debtsAtTheStart,
  ),
  ofHolding(
    ["priceLeavesOutDebts"],
    (k1) => saleBasisDifference(k1.entity)?.priceUnclear === true,
    debtsInThePrice,
  ),
  ofHolding(["dispositionSaleKeys"], basesDiffer, whichBasis),
  /* A part of the stock is gone, and nothing says that it was sold: a gain that nobody records is on no line. */
  ofHolding(
    ["gainOnDisposition", "dispositionSaleKeys"],
    ({ entity, holding }) =>
      disposedOfPart(entity) &&
      holding.partialDisposal !== undefined &&
      holding.dispositionSaleKeys === undefined &&
      holding.gainOnDisposition === undefined,
    "Did you sell the shares that you no longer have, or did the corporation buy them back? Then when did you get them, what were you paid, and what was your basis in them on that day? If you gave them away, say so.",
    { always: true },
  ),
  ofHolding(
    ["partialDisposal"],
    (k1) => disposedOfPart(k1.entity) && k1.holding.partialDisposal === undefined,
    "The K-1 shows fewer shares at the end of 2025 than at the start. On what day did you sell or give up the shares, what was your basis in those shares on January 1, 2025, and what distributions did you get on them before that day (0 if none)? If you sold them: when did you buy them, what were you paid, and what was your basis in them on that day?",
  ),
];
