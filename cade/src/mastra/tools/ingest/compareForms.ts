/*
 * What the values of two forms of one kind say of them: whether one company
 * sent both, whether they are alike in every field, and whether they are two
 * forms for sure. A value can come from a second reading of one paper: a digit
 * wrong, a name spelled another way, a field left out.
 */

import { isReplacedSale } from "@openreturn/engine/facts";
import { dayOf, slugify } from "./ingestShared";

export type Fields = Record<string, unknown>;
export const isObject = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null;

/* A box read as 0 or as blank is the same box. A stated 0 ("no mortgage interest") is no form. */
export const isBlank = (value: unknown): boolean =>
  isObject(value) ? Object.values(value).every(isBlank) : !value;

/* A fact has no delete: this value takes a recorded form off the return. */
export const isTakenBack = (value: unknown): boolean => value === null || isReplacedSale(value);

export const isMarkedCorrected = (value: unknown): boolean =>
  isObject(value) && Boolean(value.corrected || value.amendedK1);

/* The call says whose form it is, on a joint return. */
export const saysWhose = (forms: ReadonlyArray<{ value: unknown }>): boolean =>
  forms.some(({ value }) => isObject(value) && value.owner !== undefined);

/* By path: "employee.ssn", "donee.name". */
const COMPANY_NUMBER = /(^|\.)(payer|filer|employer|entity)?(tin|ein)$/i;
const COMPANY_NAME = /(^|\.)(payer|filer|employer|entity|lender|broker|vendor|issuer)?name$/i;
const FORM_NUMBER =
  /(^|\.)((account|policy|invoice|serial)Number|vin|cusip|ssn|insuredSsn|studentTin)$/;
const PERSON_NAME = /(^|\.)(first|employee|insured|student)Name$/;
const PERSON = new RegExp(`${PERSON_NAME.source}|(^|\\.)owner$`);
/* Two readings can spell these two ways. `record` is recordDocument's own. */
const NOT_COMPARED = /^(?!student|employee|insured).*name$|address$|phone$|^record$/i;

/* A copy can print the last characters alone: "XXX-XX-1234", "Z12XXX456", "ending in 1234". */
const numberOf = (text: unknown): string =>
  String(text ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .split(/^X|X{2,}|ENDINGIN/)
    .filter((part) => part)
    .at(-1) ?? "";
const isOneNumber = ([one, other]: string[]): boolean => one.endsWith(other) || other.endsWith(one);

function agree(field: string, one: unknown, other: unknown): boolean {
  if (NOT_COMPARED.test(field) || (isBlank(one) && isBlank(other))) return true;
  if (COMPANY_NUMBER.test(field) || FORM_NUMBER.test(field))
    return isOneNumber([one, other].map(numberOf));
  if (isBlank(one) || isBlank(other)) {
    const read = isBlank(one) ? other : one;
    return isObject(read) ? differences({}, read).length === 0 : typeof read === "string";
  }
  if (isObject(one) && isObject(other)) return differences(one, other).length === 0;
  return typeof one === "string" && typeof other === "string"
    ? dayOf(one) === dayOf(other)
    : one === other;
}

/* A statement can print spaces or dashes in it. */
export const cusipOf = (form: Fields): string =>
  slugify(String(form.cusip ?? "")).replaceAll("-", "");
/* The CUSIP names the bond, so its description can be spelled two ways too. */
const areOneBond = (one: Fields, other: Fields): boolean =>
  cusipOf(one) !== "" && cusipOf(one) === cusipOf(other);

/* The fields in which two forms differ. */
export const differences = (one: Fields, other: Fields): string[] =>
  [...new Set([...Object.keys(one), ...Object.keys(other)])].filter(
    (field) =>
      !agree(field, one[field], other[field]) &&
      !(field === "description" && areOneBond(one, other)),
  );

/* Every amount of a form but 0, in its order: a person knows the form by the first one. */
export function amountsIn(value: unknown): number[] {
  if (typeof value === "number") return value === 0 ? [] : [value];
  if (!isObject(value)) return [];
  const fields = Object.entries(value).filter(([field]) => !/year|percent/i.test(field));
  return fields.flatMap(([, each]) => amountsIn(each));
}

const fieldsOf = (form: Fields, path = ""): [path: string, value: unknown][] =>
  Object.entries(form).flatMap(([field, value]) =>
    isObject(value) && !Array.isArray(value)
      ? fieldsOf(value, `${path}${field}.`)
      : [[path + field, value]],
  );

/* By the number or by the name: either can be read wrong. A form that prints no name can be from any company. */
export function isOneCompany(one: unknown, other: unknown): boolean {
  if (!isObject(one) || !isObject(other)) return false;
  const inBoth = (field: RegExp) =>
    [one, other].map((form) => {
      const printed = fieldsOf(form).find(([path, value]) => field.test(path) && value);
      return String(printed?.[1] ?? "");
    });
  const [numbers, names] = [inBoth(COMPANY_NUMBER), inBoth(COMPANY_NAME).map(slugify)];
  if (numbers.every((tin) => /\d/.test(tin)) && isOneNumber(numbers.map(numberOf))) return true;
  return names.includes("") || names[0] === names[1];
}

/* Alike in every field, and from one company. */
export const isSame = (one: unknown, other: unknown): boolean =>
  agree("", one, other) && (!isObject(one) || isOneCompany(one, other));

/* More than one misreading apart: a misreading changes one character, or leaves a part out. */
function isClearlyOther([one, other]: string[]): boolean {
  const shorter = Math.min(one.length, other.length);
  let start = 0;
  while (start < shorter && one[start] === other[start]) start += 1;
  let end = 0;
  while (end < shorter - start && one.at(-1 - end) === other.at(-1 - end)) end += 1;
  const shared = start + end;
  return shared < shorter && (shared === 0 || shared + 1 < Math.max(one.length, other.length));
}

const isDay = (text: string): boolean => /^\d{4}-\d\d-\d\d$/.test(dayOf(text));
/* "River, Ana" is "Ana River". */
const wordsOf = (name: string): string => slugify(name).split("-").sort().join("-");

/* What both forms print in the fields. */
function pairsOf(one: unknown, other: unknown, field: RegExp): string[][] {
  if (!isObject(one) || !isObject(other)) return [];
  const second = new Map(fieldsOf(other));
  return fieldsOf(one).flatMap(([path, value]) =>
    field.test(path) && value && second.get(path)
      ? [[String(value), String(second.get(path))]]
      : [],
  );
}

const numbersOf = (one: unknown, other: unknown): string[][] =>
  pairsOf(one, other, FORM_NUMBER).map((pair) => pair.map(numberOf));

const haveTwoAmounts = (one: unknown, other: unknown): boolean =>
  amountsIn(one)[0] !== amountsIn(other)[0];

/*
 * Whether a CORRECTED form is another person's or account's. It can have another
 * number or another first amount than its original, and both only for one person:
 * a W-2c corrects an SSN too.
 */
export const isOfAnother = (one: unknown, other: unknown): boolean =>
  haveTwoAmounts(one, other) &&
  numbersOf(one, other).some(isClearlyOther) &&
  !pairsOf(one, other, PERSON_NAME).some(([name, second]) => wordsOf(name) === wordsOf(second));

/*
 * Two forms of one company, neither marked CORRECTED, that are two for sure:
 * of two accounts, persons or days, or with two ids, two first amounts and no
 * number in common.
 */
export function areTwo(one: unknown, other: unknown, hasOneId: boolean): boolean {
  if (!isObject(one) || !isObject(other)) return false;
  const numbers = numbersOf(one, other);
  /* One number is one account or one person, whatever the id, the name and the owner say. */
  if (numbers.some(isOneNumber)) return numbers.some(isClearlyOther);
  const persons = pairsOf(one, other, PERSON).map((pair) => pair.map(wordsOf));
  const days = pairsOf(one, other, /./)
    .filter((pair) => pair.every(isDay))
    .map((pair) => pair.map(dayOf));
  if ([...numbers, ...persons, ...days].some(isClearlyOther)) return true;
  return (!hasOneId || numbers.length > 0) && haveTwoAmounts(one, other);
}
