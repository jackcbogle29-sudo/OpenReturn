/*
 * Whether a drawn document says what its value object says: every value is on
 * the page, and every recorded text is one of the values.
 */

import type { DrawnValue } from "../documents/draw.js";
import type { FamilyDocument } from "./familyDocuments.js";
import { leavesOf, OF_PARTIES, shows, valueAt } from "./values.js";

/*
 * Set by the filer or by the app; or the form's own print (the number of a K-1
 * box); or left blank by the form (a birth date beside an SSN on Form 1095-A).
 */
const NEVER_PRINTED =
  /^(owner|form|boxes\.\d+\.box|institution|interestInDollars|interest\.\d+\.date|coveredIndividuals\.\d+\.dob|businessId|farmId|farmRentalId|rentalPropertyId|personalPropertyRental|foreignCurrency|providerType|householdEmployee|employerProvided|barredRelative|taxExempt|sales\.\d+\.(box|trade\.tradeId))(\.|$)/;

/* A layout works these out from the values: the totals of a broker, the pay behind a W-2. */
const WORKED_OUT = /^(subtotal|earnings)\./;

/** What is wrong with the page: a sentence for each problem, none when it is right. */
export function documentProblems(
  { form, value, parties, printedName, taxYear, file }: FamilyDocument,
  drawn: DrawnValue[],
): string[] {
  const texts = new Map<string, string[]>();
  for (const { field, text } of drawn) texts.set(field, [...(texts.get(field) ?? []), text]);
  const { issuer, recipient, accountNumber } = parties;
  const known = {
    ...value,
    issuer: { ...issuer, name: printedName },
    recipient,
    accountNumber,
  };
  const leaves = leavesOf(value)
    .map(({ path }) => path)
    .filter((path) => ![OF_PARTIES, NEVER_PRINTED, WORKED_OUT].some((name) => name.test(path)))
    /* An empty box is a "no" or a zero. */
    .filter((path) => ![false, 0].includes(valueAt(value, path) as number));
  const isDrawn = (path: string) =>
    [...texts.keys()].some((field) => field === path || path.startsWith(`${field}.`));
  /* The Social Security form prints its issuer in the heading. */
  const hasIssuer = form === "ssa-1099" || isDrawn("issuer.name") || isDrawn("issuerName");
  const wanted = ["recipient.name", ...leaves];
  return [
    ...(hasIssuer ? [] : ["the issuer's name is not drawn"]),
    ...wanted.filter((path) => !isDrawn(path)).map((path) => `${path} is not drawn`),
    ...[...texts]
      .filter(([field]) => !WORKED_OUT.test(field))
      .filter(([field, found]) => {
        const said = valueAt(known, field);
        /* A bank statement prints the tax it withheld with a minus. */
        const isTaken = field.endsWith("taxWithheld") && shows(found, -Number(said));
        return !isTaken && !shows(found, said);
      })
      .map(([field, found]) => `${field} is drawn as "${found.join(" | ")}"`),
  ].map((problem) => `${taxYear} ${file}: ${problem}`);
}
