/*
 * Whether two printed names are one payer. Last year's return and this year's
 * form print the same bank in different ways: "FIRST PRAIRIE BANK, N.A." and
 * "First Prairie Bank". A rename or a merger is not guessed: the taxpayer is
 * asked, with the new name in the same question.
 */

import type { SourceFamily } from "./types.js";

const words = (list: string): ReadonlySet<string> => new Set(list.split(" "));

/* What kind of entity or form it is, not who it is. */
const LEFT_OUT = words(
  "inc incorporated llc lp llp lllp corp corporation co company companies ltd limited plc na fsb ssb pc pllc the of and by from via form schedule acct account",
);

/* "natl=national, fcu=federal credit union" */
const spellings = (list: string): ReadonlyMap<string, string> =>
  new Map(list.split(", ").map((pair) => pair.split("=") as [string, string]));

const ABBREVIATIONS = spellings(
  "1st=first, assn=association, assoc=association, bk=bank, cu=credit union, dept=department, fcu=federal credit union, fd=fund, fds=funds, fed=federal, fin=financial, finl=financial, grp=group, hldgs=holdings, intl=international, isd=independent school district, inv=investments, investment=investments, invt=investments, invts=investments, mgmt=management, natl=national, ptrs=partners, sav=savings, sd=school district, sec=securities, secs=securities, service=services, svc=services, svcs=services, svgs=savings, tr=trust, treasurydirect=treasury direct, univ=university, us=united states, usa=united states",
);

const STREET_WORDS = spellings(
  "av=avenue, ave=avenue, blvd=boulevard, cir=circle, ct=court, dr=drive, e=east, hwy=highway, ln=lane, n=north, pkwy=parkway, pl=place, rd=road, s=south, st=street, ter=terrace, w=west",
);

const NOT_AN_ADDRESS_WORD = words("apt apartment unit suite ste no");

/* What a property is, not which one: "Single family residence", "Oil & gas royalties". */
const KIND_OF_PROPERTY = words(
  "rental rentals property properties residential residence single multi family house home duplex condo apartments building commercial vacation short term land self lease leases oil gas mineral minerals royalty royalties interest interests income various other see attached statement and",
);

/* Words many payers share: one of these alone does not name a payer. */
const COMMON = words(
  "bank banks banking national federal first credit union savings financial services group holdings trust securities brokerage investments capital partners fund funds management association insurance american united state states usa community international wealth advisors clearing mortgage home loan loans department payroll employer medical county city university",
);

const plainWords = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[.'’]/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

/* "n a" is "na" and "j p" is "jp". i, v and x stay apart: they number a fund. */
const joinInitials = (list: readonly string[]): string[] =>
  list
    .join(" ")
    .replace(/\b[a-hj-uwyz](?: [a-hj-uwyz])+\b/g, (run) => run.replaceAll(" ", ""))
    .split(" ");

/* "#1234-5678" and "xx1234" are account numbers; 2019 can name a fund. */
const isAccountNumber = (word: string): boolean =>
  /\d{4,}|^x{2,}\d+$/.test(word) && !/^(19|20)\d\d$/.test(word);

/*
 * What a row of Schedule B says of the income: "Marlow Keene & Co - US Treasury
 * interest". At the start of the row the Treasury is the payer.
 */
const KIND_OF_INCOME =
  /(?<=\S.*)\b(u\.?\s?s\.?|united states) (treasur(y|ies)|gov(ernmen)?t)\b|\b(interest|dividends?|obligations?|oid|tax-?exempt|taxable)\b/gi;

/* The words that name a payer, once each, in printed order. */
export function payerWords(name: string): string[] {
  const payer = name.replace(KIND_OF_INCOME, " ");
  const spelled = (/[a-z]/i.test(payer) ? payer : name)
    .replace(/\bnational association\b/gi, "na")
    .replace(/\b(schedule )?k-?1\b|\b1120-?s\b|\b10(65|41)\b/gi, " ");
  const kept = joinInitials(plainWords(spelled))
    .flatMap((word) => (ABBREVIATIONS.get(word) ?? word).split(" "))
    .filter((word) => word && !LEFT_OUT.has(word) && !isAccountNumber(word));
  return [...new Set(kept)];
}

/* The words of a property's address, once each. The house number is one of them. */
export function addressWords(address: string): string[] {
  const kept = plainWords(address).map((word) => STREET_WORDS.get(word) ?? word);
  return [...new Set(kept.filter((word) => !NOT_AN_ADDRESS_WORD.has(word)))];
}

export const sameWords = (one: readonly string[], other: readonly string[]): boolean =>
  one.length > 0 && one.length === other.length && one.every((word) => other.includes(word));

/* holds: every word of the shorter one is in the longer one. */
const within = (one: readonly string[], other: readonly string[]) => {
  const [short, long] = one.length <= other.length ? [one, other] : [other, one];
  const shared = short.filter((word) => long.includes(word)).length;
  return { short, shared, holds: short.length > 0 && shared === short.length };
};

const numbersOf = (list: readonly string[]): string =>
  list.filter((word) => /^(i{1,3}|iv|vi{0,3}|ix|x|\d+)$/.test(word)).join();

/* "Keene" is "Marlow Keene & Co., Inc.": the short name holds a word of its own, and no fund number differs. */
export function isShortForm(one: readonly string[], other: readonly string[]): boolean {
  const { short, holds } = within(one, other);
  const names = short.some((word) => word.length > 2 && !COMMON.has(word));
  return holds && names && numbersOf(one) === numbersOf(other);
}

/* The street, or the name of a lease: a town and its ZIP code do not tell which property it is. */
const streetWords = (address: string): string[] => addressWords(address.split(",")[0]!);

/* An oil lease has none: "Tullis Draw Lease, Rankin, TX 79778". */
export const hasHouseNumber = (address: string): boolean =>
  /^\d/.test(streetWords(address)[0] ?? "");

const tellingWords = (address: string): string[] =>
  streetWords(address).filter((word) => !KIND_OF_PROPERTY.has(word));

/* One word alone can be a town, or what masks the street. */
export const namesALease = (address: string): boolean =>
  streetWords(address).length > 1 && tellingWords(address).length > 0;

/*
 * This year's fact holds the street; last year's Schedule E prints the city and ZIP code too. An
 * oil lease has no house number: "Tullis Draw Lease" is what its address starts with.
 */
export function isSameStreet(one: readonly string[], other: readonly string[]): boolean {
  const { short, holds } = within(one, other);
  return holds && short.length > 1;
}

/* "TULLIS DRAW LSE" is "Tullis Draw Lease". Two house numbers of one street are two properties. */
export function isNearlyTheLease(one: string, other: string): boolean {
  const { short, shared } = within(tellingWords(one), tellingWords(other));
  return !(hasHouseNumber(one) && hasHouseNumber(other)) && shared > short.length / 2;
}

/*
 * The part of an id that names a source or a person: "first-prairie-bank" in
 * "form.investment.first-prairie-bank". It comes from last year's name in its
 * printed order, so it stays the same whatever this year's form prints. The
 * answer keys of the test families call it.
 */
export function yearOverYearSlug(family: SourceFamily | "person", name: string): string {
  const all = plainWords(name);
  const naming = family === "rental" ? streetWords(name) : payerWords(name);
  const kept = family === "person" || naming.length === 0 ? all : naming;
  return kept.join("-") || "unnamed";
}
