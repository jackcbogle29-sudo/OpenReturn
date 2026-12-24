import { isReplacedSale, type TaxFactRow } from "@openreturn/engine/facts";
import { dayOf, slugify } from "./ingestShared";

/* Whether two readings are of one form: compared by what forms print, never by their fact keys. */

export type Fields = Record<string, unknown>;
export const isObject = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null;

/* A box read as 0 or as blank is the same box. A stated 0 ("no mortgage interest") is no form. */
export const isBlank = (value: unknown): boolean =>
  isObject(value) ? Object.values(value).every(isBlank) : !value;

/* A fact has no delete: this value takes a recorded form off the return. */
export const isTakenBack = (value: unknown): boolean => value === null || isReplacedSale(value);

const digitsOf = (text: unknown): string => String(text ?? "").replace(/\D/g, "");

/* A copy can print the last digits alone: "XXX-XX-1234". */
function digitsAgree(one: unknown, other: unknown): boolean {
  const [left, right] = [digitsOf(one), digitsOf(other)];
  return left.endsWith(right) || right.endsWith(left);
}

const TAXPAYER_NUMBER = /(tin|ein|ssn)$/i;
/* Two readings of one form can spell these two ways, or leave one out. */
const SPELLING = /^(?!student|employee|insured).*name$|address$|phone$|^accountNumber$/i;
const MARK = /^(corrected|amendedK1)$/;

/* A statement can print spaces or dashes in it. */
export const cusipOf = (form: Fields): string =>
  slugify(String(form.cusip ?? "")).replaceAll("-", "");
/* The CUSIP names the bond, so its description can be spelled two ways too. */
const areOneBond = (one: Fields, other: Fields): boolean =>
  cusipOf(one) !== "" && cusipOf(one) === cusipOf(other);

function agree(field: string, one: unknown, other: unknown): boolean {
  if (SPELLING.test(field) || MARK.test(field) || (isBlank(one) && isBlank(other))) return true;
  if (TAXPAYER_NUMBER.test(field)) return digitsAgree(one, other);
  if (isBlank(one) || isBlank(other)) {
    const read = isBlank(one) ? other : one;
    return isObject(read) ? differences({}, read).length === 0 : typeof read === "string";
  }
  if (isObject(one) && isObject(other)) return differences(one, other).length === 0;
  return typeof one === "string" && typeof other === "string"
    ? dayOf(one) === dayOf(other)
    : one === other;
}

export const differences = (one: Fields, other: Fields): string[] =>
  [...new Set([...Object.keys(one), ...Object.keys(other)])].filter(
    (field) =>
      !agree(field, one[field], other[field]) &&
      !(/^(cusip|description)$/.test(field) && areOneBond(one, other)),
  );

export const isSame = (one: unknown, other: unknown): boolean => agree("", one, other);

const printed = (form: Fields, field: RegExp): unknown =>
  Object.entries(form).find(([key, value]) => field.test(key) && value)?.[1];

/* By the TIN when both forms print one ("APPLIED FOR" is none), else by the name. */
export function isOneCompany(one: unknown, other: unknown): boolean {
  if (!isObject(one) || !isObject(other)) return false;
  const [tin, otherTin] = [one, other].map((form) => digitsOf(printed(form, TAXPAYER_NUMBER)));
  if (tin && otherTin) return digitsAgree(tin, otherTin);
  const [name, otherName] = [one, other].map((form) => slugify(String(printed(form, /name$/i))));
  return name === otherName;
}

/* What tells two forms of one company apart. */
export interface FormOwner {
  owner?: "taxpayer" | "spouse";
  accountNumber?: string;
}

/* A W-2 is a person's by its SSN when both print one, else by the owner. */
export function areTwo(one: unknown, other: unknown): boolean {
  if (!isObject(one) || !isObject(other)) return false;
  const [form, second] = [one, other] as (FormOwner & { employee?: { ssn?: string } })[];
  if (!digitsAgree(form.accountNumber, second.accountNumber)) return true;
  if (form.employee?.ssn && second.employee?.ssn)
    return !digitsAgree(form.employee.ssn, second.employee.ssn);
  return Boolean(form.owner && second.owner && form.owner !== second.owner);
}

export const isMarkedCorrected = (value: unknown): boolean =>
  isObject(value) && Boolean(value.corrected || value.amendedK1);

/* "box1, box2": the fields that differ. Names only: a value can hold an SSN. */
export function whatDiffers(row: TaxFactRow, value: unknown): string {
  if (isSame(row.value, value)) return "nothing";
  return isObject(row.value) && isObject(value)
    ? differences(row.value, value).join(", ")
    : "the value";
}
