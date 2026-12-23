/*
 * Checks a made document against the values it was made from: every value is on
 * the page and recorded, every recorded text is one of the values, no two
 * values overlap, and none leaves the page.
 */

import { PAGE_H, PAGE_W, type DrawnValue } from "../scenarios/documents/draw.js";
import type { DocumentParties } from "../scenarios/documents/layout.js";

type Leaf = string | number | boolean;

/* Value-object names of the issuer: recorded as "issuer.name" and "issuer.tin". */
const ISSUER: Record<string, string> = {
  employerName: "issuer.name",
  payerName: "issuer.name",
  lenderName: "issuer.name",
  employerEin: "issuer.tin",
  payerTin: "issuer.tin",
  lenderTin: "issuer.tin",
};

/* Facts about the document that no form prints. */
const NEVER_PRINTED = ["owner", "foreignCurrency"];

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

/* "box12.0.amount": 714.36. A blank, a false and an undefined print nothing. */
function flatten(value: unknown, path = ""): Array<[path: string, leaf: Leaf]> {
  if (isObject(value))
    return Object.entries(value).flatMap(([key, item]) =>
      flatten(item, path === "" ? key : `${path}.${key}`),
    );
  if (value === undefined || value === null || value === "" || value === false) return [];
  return [[path, value as Leaf]];
}

/* A W-2 holds names and addresses in parts; a document prints them whole. */
function wholePeople({ employee, employerAddress }: Record<string, unknown>): Record<string, Leaf> {
  const people: Record<string, Leaf> = {};
  const join = (...parts: unknown[]) => parts.filter(Boolean).join(" ");
  const address = (party: string, value: unknown) => {
    if (!isObject(value)) return;
    people[`${party}.street`] = join(value.line1, value.line2);
    people[`${party}.cityStateZip`] = join(value.city, value.state, value.zip);
  };
  address("issuer", employerAddress);
  if (isObject(employee)) {
    const { firstName, middleInitial, lastName, suffix, ssn } = employee;
    people["recipient.name"] = join(firstName, middleInitial, lastName, suffix);
    people["recipient.tin"] = ssn as string;
    address("recipient", employee.address);
  }
  return people;
}

function expectedValues(value: object, parties: DocumentParties, notPrinted: string[]) {
  const {
    employee: _employee,
    employerAddress: _address,
    ...rest
  } = value as Record<string, unknown>;
  const expected = new Map<string, Leaf>(flatten(parties));
  for (const [path, leaf] of flatten(rest)) {
    const key = path.slice(path.lastIndexOf(".") + 1);
    expected.set(ISSUER[key] ?? path, leaf);
  }
  for (const [field, leaf] of Object.entries(wholePeople(value as Record<string, unknown>)))
    expected.set(field, leaf);
  /* "earnings.less.boxes" also names "earnings.less.0.boxes.1". */
  for (const field of [...expected.keys()]) {
    const general = field.replace(/\.\d+(?=\.|$)/g, "");
    if (notPrinted.some((name) => general === name || general.startsWith(`${name}.`)))
      expected.delete(field);
  }
  return expected;
}

const plain = (text: string): string =>
  text.toLowerCase().replace(/[.,]/g, "").replace(/\s+/g, " ").trim();

/* Whether a text is the value as a document prints it: "$1,688.41", "XXX-XX-9101", "X". */
export function prints(text: string, value: Leaf): boolean {
  if (value === true) return /^(X|\[X\]|(\*+ )?CORRECTED( \*+)?)$/.test(text);
  if (typeof value === "number") return Number(text.replace(/[$,%\s]/g, "")) === value;
  const [printed, wanted] = [plain(text), plain(String(value))];
  if (printed === wanted) return true;
  const isMasked = /^[xPos*]{3}-?[xPos*]{2}-?\d{4}$/.test(printed);
  return isMasked && printed.slice(-4) === wanted.slice(-4);
}

/* A name on two lines, or in two cells, is recorded in parts, in reading order. */
function wrongTexts(texts: string[], value: Leaf): string[] {
  let open: string[] = [];
  for (const text of texts) {
    open.push(text);
    if (prints(open.join(" "), value)) open = [];
  }
  return open;
}

/* Capitals only touch when lines are set too tight, so half a point is an overlap. */
function overlap(left: DrawnValue, right: DrawnValue): boolean {
  if (left.page !== right.page) return false;
  const shared = (axis: 0 | 1) =>
    Math.min(left.box[axis] + left.box[axis + 2], right.box[axis] + right.box[axis + 2]) -
    Math.max(left.box[axis], right.box[axis]);
  return shared(0) > 0.5 && shared(1) > 0.5;
}

/* 12 points at the sides and the top, and the test-data line at the bottom. */
const isOffPage = ({ box: [xPos, yPos, width, height] }: DrawnValue): boolean =>
  xPos < 12 || yPos < 12 || xPos + width > PAGE_W - 12 || yPos + height > PAGE_H - 15;

/** What is wrong, one line each. Empty when the document is right. */
export function drawnProblems(
  drawn: DrawnValue[],
  value: object,
  parties: DocumentParties,
  /** Value paths, without list positions, that this layout leaves out. */
  notPrinted: string[] = [],
): string[] {
  const expected = expectedValues(value, parties, [...NEVER_PRINTED, ...notPrinted]);
  const texts = new Map<string, string[]>();
  for (const { field, text } of drawn) texts.set(field, [...(texts.get(field) ?? []), text]);
  const problems: string[] = [];
  for (const [field, leaf] of expected)
    if (!texts.has(field)) problems.push(`not drawn: ${field} = ${leaf}`);
  for (const [field, found] of texts) {
    const leaf = expected.get(field);
    const wrong = leaf === undefined ? found : wrongTexts(found, leaf);
    if (wrong.length > 0)
      problems.push(`not the value: ${field} = ${leaf}, drawn ${wrong.join(" | ")}`);
  }
  drawn.forEach((left, index) => {
    if (isOffPage(left)) problems.push(`off the page: ${left.field} at ${left.box.join(", ")}`);
    for (const right of drawn.slice(index + 1))
      if (overlap(left, right))
        problems.push(`overlap on page ${left.page}: ${left.field} and ${right.field}`);
  });
  return problems;
}
