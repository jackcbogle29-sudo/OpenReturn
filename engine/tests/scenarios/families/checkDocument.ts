/*
 * Whether a drawn document says what its value object says: every value is on
 * the page, and every recorded text is one of the values.
 */

import type { DrawnValue } from "../documents/draw.js";
import type { FamilyDocument } from "./familyDocuments.js";
import { leavesOf, shows, valueAt } from "./values.js";

/* The names and numbers of the two parties. They are recorded as "issuer.name", "recipient.tin". */
const OF_PARTIES =
  /^(name|tin|phone|address|recipient|student(Name|Tin)|employee|(payer|employer|lender|filer|broker|issuer|entity)(Name|Tin|Ein|Address))(\.|$)/;

/* Set by the filer or by the app: no form prints it. */
const NEVER_PRINTED =
  /^(owner|form|businessId|farmId|farmRentalId|rentalPropertyId|personalPropertyRental|foreignCurrency|providerType|householdEmployee|employerProvided|barredRelative|taxExempt|sales\.\d+\.(box|trade\.tradeId))(\.|$)/;

/* A layout works these out from the values: the totals of a broker, the pay behind a W-2. */
const WORKED_OUT = /^(subtotal|earnings)\./;

/** What is wrong with the page: a sentence for each problem, none when it is right. */
export function documentProblems(
  { value, parties, printedName, taxYear, file }: FamilyDocument,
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
    .filter((path) => valueAt(value, path) !== false);
  const wanted = ["issuer.name", "recipient.name", ...leaves];
  const isDrawn = (path: string) =>
    [...texts.keys()].some((field) => field === path || path.startsWith(`${field}.`));
  return [
    ...wanted.filter((path) => !isDrawn(path)).map((path) => `${path} is not drawn`),
    ...[...texts]
      .filter(([field]) => !WORKED_OUT.test(field))
      .filter(([field, found]) => !shows(found, valueAt(known, field)))
      .map(([field, found]) => `${field} is drawn as "${found.join(" | ")}"`),
  ].map((problem) => `${taxYear} ${file}: ${problem}`);
}
