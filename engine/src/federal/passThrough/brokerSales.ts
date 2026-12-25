/*
 * The recorded sales that may be the sale of a K-1's interest, though its holding
 * does not name them. One sale can reach the return twice, in either order: the owner
 * tells of it (K1_INTEREST_ACCOUNT), and a Form 1099-B reports it. The two seldom
 * agree: the broker's price leaves the partnership's debts out, its basis is what the
 * units cost, its lots are others, and an owner rounds. The name, prices and day help
 * decide which rows to ask about first. Only the owner can link them. The K-1
 * waits (openFacts.ts) until its holding names the sale (dispositionSaleKeys) or says
 * that it is another one (unrelatedSaleKeys). A sale with the entity's name that nobody
 * told of is asked about too: the broker's basis is not the owner's (saleBasis.ts).
 */

import { printedSaleDetails, type K1HoldingFactValue } from "../../facts/kinds/k1Holding.js";
import { isPartnerK1, type K1FactValue } from "../../facts/kinds/scheduleK1.js";
import { isOwnersSaleKey, tradeRowsOf, type TradeFactValue } from "../../facts/kinds/trade.js";
import { roundDollars, sum } from "../../money.js";
import { printedDateIso } from "../8949/term.js";

/* A recorded sale, by what a person knows it by. */
export interface RecordedInterestSale {
  key: string;
  description: string;
  symbol?: string;
  cusip?: string;
  costBasis?: number;
  dateAcquired?: string;
  quantity?: number;
  dateSold: string;
  proceeds: number;
  security: string;
  claimed: boolean;
}

/* A broker can prefix a security with the units sold in this lot. */
const withoutQuantity = (name: string) =>
  name.trim().replace(/^[\d,.]+\s+(?:(?:sh(?:s|ares?)?|units?)\.?\s+(?:of\s+)?)?/i, "");

/* Words that brokers and K-1s add, drop and shorten as they like. */
const NOT_THE_NAME =
  /^(the|and|lp|llp|lllp|llc|inc|incorporated|corp|corporation|co|company|ltd|limited|partners|partnership|com|common|units?|class|.)$/;
/* Enough to tell "United States Oil Fund" from a Treasury bill. */
const FIRST_WORDS = 3;

const nameWords = (name: string): string[] =>
  withoutQuantity(name)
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

/* Keep a named sale too: another lot can arrive after the first one is linked. */
export function interestSalesOf(
  facts: ReadonlyArray<{ key: string; value: unknown; category: string }>,
  holdings: Iterable<K1HoldingFactValue>,
): RecordedInterestSale[] {
  const named = new Set([...holdings].flatMap((holding) => holding.dispositionSaleKeys ?? []));
  return tradeRowsOf(facts).map(({ key, value }) => {
    const {
      description = "",
      dateSold,
      dateAcquired,
      quantity,
      proceeds,
      costBasis,
      symbol,
      cusip,
    } = value as TradeFactValue;
    const security = (cusip || symbol || withoutQuantity(description) || key).toUpperCase();
    return {
      key,
      description,
      symbol,
      cusip,
      costBasis,
      dateSold,
      dateAcquired,
      quantity,
      proceeds,
      security,
      claimed: named.has(key),
    };
  });
}

/* A price the owner may have rounded. Only a lead, never a basis for replacing a sale. */
const near = (one: number, other: number) => roundDollars(one / 100) === roundDollars(other / 100);

/*
 * The sales one K-1's owner is asked about. None for a trust, whose interest no broker
 * sells, nor while the K-1 says that a part of a partnership interest was sold: that is
 * a question or a gap of its own (limits.ts partnershipEnded).
 */
export function possibleSalesOf(
  sales: ReadonlyArray<RecordedInterestSale>,
  k1: K1FactValue,
  {
    disposedOfEntirely,
    dispositionSaleKeys,
    unrelatedSaleKeys,
    unrelatedSaleDetails,
  }: K1HoldingFactValue = {},
): RecordedInterestSale[] {
  const partSold =
    isPartnerK1(k1) &&
    disposedOfEntirely !== true &&
    (k1.decreasedBySale === true || k1.decreasedByExchange === true);
  if (k1.form === "1041" || partSold) return [];
  const linked = sales.filter(({ key }) => dispositionSaleKeys?.includes(key));
  const told = linked.filter(({ key }) => isOwnersSaleKey(key));
  const days = new Set(told.map(({ dateSold }) => printedDateIso(dateSold)));
  const prices = told.map(({ proceeds }) => proceeds);
  if (prices.length > 1) prices.push(sum(...prices));
  const previouslyLinked = new Set(linked.map(({ security }) => security));
  /* A key alone, including one recorded before we kept the details, cannot identify a corrected row. */
  const dismissed = new Set(unrelatedSaleKeys);
  const remaining = sales.filter((sale) => {
    if (sale.claimed || isOwnersSaleKey(sale.key)) return false;
    return (
      !dismissed.has(sale.key) || unrelatedSaleDetails?.[sale.key] !== printedSaleDetails(sale)
    );
  });

  /*
   * Keep every lot of a security together across dates and accounts. A statement can
   * have many other stocks on the same day. The question names only the rows it
   * accepts an answer for. A later call sees the remaining rows.
   */
  const groups = new Map<string, RecordedInterestSale[]>();
  for (const sale of remaining) {
    const group = groups.get(sale.security) ?? [];
    group.push(sale);
    groups.set(sale.security, group);
  }
  const bySecurity = [...groups.values()];
  const named = bySecurity.filter((group) =>
    group.some(
      ({ security, description }) =>
        previouslyLinked.has(security) || hasNameOf(description, k1.entityName),
    ),
  );
  if (named.length > 0) return named.flat();
  if (told.length === 0) return [];
  const byPrice = bySecurity.filter((group) => {
    const proceeds = group.map((lot) => lot.proceeds);
    const total = sum(...proceeds);
    return prices.some((price) => near(price, total) || proceeds.some((part) => near(price, part)));
  });
  if (byPrice.length > 0) return byPrice.flat();
  const byDay = bySecurity.filter((group) =>
    group.some(({ dateSold }) => {
      const day = printedDateIso(dateSold);
      return day !== undefined && days.has(day);
    }),
  );
  if (byDay.length > 0) return byDay.flat();
  /*
   * Traded units can have an unrelated market name and no single sale date.
   * While the owner's sale still stands, ask about the remaining broker rows.
   * A privately held business never triggers this question.
   */
  return k1.form === "1065" && k1.publiclyTraded === true ? remaining : [];
}
