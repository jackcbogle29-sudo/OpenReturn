/*
 * The recorded sales that may be the sale of a K-1's interest, though its holding
 * does not name them. One sale can reach the return twice, in either order: the owner
 * tells of it (K1_INTEREST_ACCOUNT), and a Form 1099-B reports it. The two seldom
 * agree: the broker's price leaves the partnership's debts out, its basis is what the
 * units cost, its lots are others, and an owner rounds. So no amount is compared: the
 * day of the told sale, or a security with the entity's name, is enough to ask. The K-1
 * waits (openFacts.ts) until its holding names the sale (dispositionSaleKeys) or says
 * that it is another one (unrelatedSaleKeys). A sale with the entity's name that nobody
 * told of is asked about too: the broker's basis is not the owner's (saleBasis.ts).
 */

import type { K1HoldingFactValue } from "../../facts/kinds/k1Holding.js";
import { isPartnerK1, type K1FactValue } from "../../facts/kinds/scheduleK1.js";
import { isOwnersSaleKey, tradeRowsOf, type TradeFactValue } from "../../facts/kinds/trade.js";
import { printedDateIso } from "../8949/term.js";

/* A recorded sale, by what a person knows it by. */
export interface RecordedInterestSale {
  key: string;
  description: string;
  dateSold: string;
  proceeds: number;
}

/* Words that brokers and K-1s add, drop and shorten as they like. */
const NOT_THE_NAME =
  /^(the|and|lp|llp|lllp|llc|inc|incorporated|corp|corporation|co|company|ltd|limited|partners|partnership|com|common|units?|class|.)$/;
/* Enough to tell "United States Oil Fund" from a Treasury bill. */
const FIRST_WORDS = 3;

const nameWords = (name: string): string[] =>
  name
    .toLowerCase()
    .replaceAll(".", "")
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== "" && !NOT_THE_NAME.test(word))
    .slice(0, FIRST_WORDS);

/* "prods" is short for "products" and "hldgs" for "holdings": the first letter, then others in their order. */
function isShortFor(short: string, long: string): boolean {
  let found = 0;
  for (const letter of long) if (letter === short[found]) found += 1;
  return found === short.length && short[0] === long[0];
}
const isSameWord = (one: string, other: string) =>
  one.length <= other.length ? isShortFor(one, other) : isShortFor(other, one);

/* "SALTGRASS PIPELNS L P COM UNIT" is Saltgrass Pipelines LP: as many first words as both have. */
export function hasNameOf(description: string, entityName: string): boolean {
  const [printed, name] = [nameWords(description), nameWords(entityName)];
  const both = Math.min(printed.length, name.length);
  return both > 0 && name.slice(0, both).every((word, index) => isSameWord(word, printed[index]));
}

/* The sales of the return that a K-1 can have: the owners' own, and those that no K-1's holding names. */
export function interestSalesOf(
  facts: ReadonlyArray<{ key: string; value: unknown; category: string }>,
  holdings: Iterable<K1HoldingFactValue>,
): RecordedInterestSale[] {
  const named = new Set([...holdings].flatMap((holding) => holding.dispositionSaleKeys ?? []));
  return tradeRowsOf(facts)
    .filter(({ key }) => isOwnersSaleKey(key) || !named.has(key))
    .map(({ key, value }) => {
      const { description = "", dateSold, proceeds } = value as TradeFactValue;
      return { key, description, dateSold, proceeds };
    });
}

/*
 * The sales one K-1's owner is asked about. None for a trust, whose interest no broker
 * sells, nor while the K-1 says that a part of a partnership interest was sold: that is
 * a question or a gap of its own (limits.ts partnershipEnded).
 */
export function possibleSalesOf(
  sales: ReadonlyArray<RecordedInterestSale>,
  k1: K1FactValue,
  { disposedOfEntirely, dispositionSaleKeys, unrelatedSaleKeys }: K1HoldingFactValue = {},
): RecordedInterestSale[] {
  const partSold =
    isPartnerK1(k1) &&
    disposedOfEntirely !== true &&
    (k1.decreasedBySale === true || k1.decreasedByExchange === true);
  if (k1.form === "1041" || partSold) return [];
  const told = sales.filter(
    ({ key }) => isOwnersSaleKey(key) && dispositionSaleKeys?.includes(key) === true,
  );
  const days = told.map(({ dateSold }) => printedDateIso(dateSold));
  return sales.filter(({ key, description, dateSold }) => {
    if (isOwnersSaleKey(key) || unrelatedSaleKeys?.includes(key)) return false;
    const day = printedDateIso(dateSold);
    return (day !== undefined && days.includes(day)) || hasNameOf(description, k1.entityName);
  });
}
