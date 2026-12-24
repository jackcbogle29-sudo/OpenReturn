/* Whether the people of a family, their homes and the names on their documents hang together. */

import type { Family, Source } from "./family.js";
import { inYear, spouseIn, TAX_YEARS, type Year } from "./familyDocuments.js";
import { isState, placeProblem } from "./places.js";

const YEARS = Object.keys(TAX_YEARS) as Year[];

/** The day of "MM/DD/YYYY" or "YYYY-MM-DD", or nothing when the calendar has none. */
export function dayOf(text: string): Date | undefined {
  const parts =
    /^(?<month>\d\d)\/(?<day>\d\d)\/(?<year>\d{4})$/.exec(text)?.groups ??
    /^(?<year>\d{4})-(?<month>\d\d)-(?<day>\d\d)$/.exec(text)?.groups;
  if (!parts) return undefined;
  const [year, month, day] = [parts.year, parts.month, parts.day].map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day));
  return date.getUTCMonth() === month! - 1 ? date : undefined;
}

/** The age at the end of a tax year. */
export const ageIn = ({ dob }: { dob: string }, year: Year): number =>
  TAX_YEARS[year] - Number(dob.slice(-4));

/* A source names a dependent by first name, and the SSN goes by it too. */
const RESERVED = ["taxpayer", "spouse", "joint"];
const CHILD = /^(son|daughter|stepson|stepdaughter|stepchild|child|foster child)$/i;
const PARENT = /^(parent|mother|father)$/i;
const YOUNGEST_PARENT = 14;

function personProblems(family: Family): string[] {
  const { taxpayer, spouse, dependents = [] } = family;
  const filers = [taxpayer, ...(spouse ? [spouse] : [])];
  const wrongDates = [...filers, ...dependents]
    .filter(({ dob }) => !/^\d\d\/\d\d\/\d{4}$/.test(dob) || !dayOf(dob))
    .map(({ first, dob }) => `the birth date of ${first}, ${dob}, is not a day as MM/DD/YYYY`);
  if (wrongDates.length > 0) return wrongDates;
  const firsts = dependents.map(({ first }) => first);
  const oldest = Math.max(...filers.map((filer) => ageIn(filer, "thisYear")));
  const youngest = Math.min(...filers.map((filer) => ageIn(filer, "thisYear")));
  const rules: Array<[holds: boolean, problem: string]> = [
    ...filers.map((filer): [boolean, string] => [
      ageIn(filer, "thisYear") >= 16,
      `${filer.first} files a return at ${ageIn(filer, "thisYear")}: check the birth date`,
    ]),
    ...firsts.map((first, index): [boolean, string] => [
      firsts.indexOf(first) === index && !RESERVED.includes(first),
      `two people would share the SSN of "${first}": give each dependent a first name of its own`,
    ]),
    ...dependents.flatMap((person): Array<[boolean, string]> => {
      const age = ageIn(person, "thisYear");
      const { first, relationship } = person;
      return [
        [age >= 0, `${first} is born after 2025: no return of the family claims them`],
        [
          !CHILD.test(relationship) || oldest - age >= YOUNGEST_PARENT,
          `${first} is ${age} and a ${relationship} of a filer of ${oldest}`,
        ],
        [
          !PARENT.test(relationship) || age - youngest >= YOUNGEST_PARENT,
          `${first} is ${age} and the ${relationship} of a filer of ${youngest}`,
        ],
      ];
    }),
  ];
  return rules.filter(([holds]) => !holds).map(([, problem]) => problem);
}

function statusProblems(family: Family): string[] {
  const statuses = YEARS.map((year) => inYear(family.filingStatus, year));
  const isMarried = statuses.map((status) => status.startsWith("married"));
  const missing = YEARS.filter((_, index) => isMarried[index] && !family.spouse).map(
    (year) =>
      `${TAX_YEARS[year]} is ${inYear(family.filingStatus, year)}: the family has no spouse`,
  );
  const unused = family.spouse && !isMarried.includes(true);
  return [...missing, ...(unused ? ["the spouse is on no return: neither year is married"] : [])];
}

/* A document that adds income or a deduction to a return it does not belong on. */
function recipientProblems(family: Family, source: Source): string[] {
  const { to = "taxpayer", noFacts } = source.options;
  const isDependents = !["taxpayer", "spouse", "joint"].includes(to);
  if (isDependents) {
    return source.form === "1098-t" || noFacts || source.form === "1099-q"
      ? []
      : [`${source.id}-${source.form} is ${to}'s: it is no income of this return (noFacts: true)`];
  }
  if (to !== "spouse") return [];
  return YEARS.filter((year) => source[year]).flatMap((year) => {
    const status = inYear(family.filingStatus, year);
    const isTheirs = spouseIn(family, year) && status !== "married_filing_separately";
    if (isTheirs) return [];
    const why = `the ${TAX_YEARS[year]} return is ${status}, so it is on the spouse's own return`;
    return [`${source.id}-${source.form} is the spouse's, and ${why}: leave the year out`];
  });
}

/** What is wrong with who and where: a sentence for each problem. */
export function peopleProblems(family: Family): string[] {
  const homes = YEARS.map((year) => inYear(family.address, year));
  const issuers = new Map(family.sources.map(({ issuer }) => [issuer.id, issuer]));
  const places = [...homes, ...[...issuers.values()].filter(({ state }) => isState(state))];
  return [
    ...(family.story.trim() ? [] : ["the family has no story"]),
    ...personProblems(family),
    ...statusProblems(family),
    ...new Set(places.flatMap((place) => placeProblem(place) ?? [])),
    ...family.sources.flatMap((source) => recipientProblems(family, source)),
  ];
}
