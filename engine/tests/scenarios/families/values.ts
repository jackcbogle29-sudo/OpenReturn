/* A document's value object as a list of its values, and whether a printed text shows one. */

/* The names and numbers of the two parties. Pages record them as "issuer.name", "recipient.tin". */
export const OF_PARTIES =
  /^(name|tin|phone|address|recipient|student(Name|Tin)|employee|(payer|employer|lender|filer|broker|issuer|entity)(Name|Tin|Ein|Address))(\.|$)/;

export interface Leaf {
  /** "box1", "box12.0.amount" */
  path: string;
  value: string | number | boolean;
}

export function leavesOf(value: object, prefix = ""): Leaf[] {
  return Object.entries(value).flatMap(([key, entry]): Leaf[] => {
    const path = `${prefix}${key}`;
    if (entry === undefined || entry === null) return [];
    if (typeof entry === "object") return leavesOf(entry as object, `${path}.`);
    return [{ path, value: entry as Leaf["value"] }];
  });
}

/* The value at a path; an object when the path stops above the leaves. */
export function valueAt(value: object, path: string): unknown {
  return path
    .split(".")
    .reduce<unknown>((part, key) => (part as Record<string, unknown> | undefined)?.[key], value);
}

const letters = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/* "$ 1,234.50" is 1234.5, "(1,250.00)" and "-1,250" are -1250, "40%" is 40. */
function amountIn(text: string): number | undefined {
  const digits = text.replace(/[^0-9.]/g, "");
  if (digits === "" || Number.isNaN(Number(digits))) return undefined;
  return /^\W*\(.*\)|^\W*[-–−]/.test(text) ? -Number(digits) : Number(digits);
}

/* "XXX-XX-9101" shows 400-00-9101. */
const showsMasked = (text: string, value: string): boolean =>
  /^[X*]/i.test(text) && text.length === value.length && text.slice(-4) === value.slice(-4);

/* 2025-06-30 is printed 06/30/2025. */
const usualDate = (value: string): string =>
  value.replace(/^(\d{4})-(\d\d)-(\d\d)$/, (_, year, month, day) => `${month}/${day}/${year}`);

/*
 * True when the texts drawn for one field show its value. A long value may be
 * wrapped over several texts, and a text may hold more ("Phone 512-555-0101").
 */
export function shows(texts: readonly string[], value: unknown): boolean {
  if (typeof value === "number") {
    if (value === 0 && texts.includes("NONE")) return true;
    return texts.some((text) => Math.abs((amountIn(text) ?? NaN) - value) < 0.005);
  }
  if (typeof value === "boolean") return texts.length > 0 === value;
  if (typeof value === "string") {
    const wanted = [value, usualDate(value)].map(letters);
    const all = letters(texts.join(""));
    /* An X marks one of several choices, whose names the form prints itself. */
    return (
      wanted.some((text) => all.includes(text)) ||
      all === "x" ||
      texts.some((text) => showsMasked(text, value))
    );
  }
  if (typeof value !== "object" || value === null) return false;
  return leavesOf(value).every((leaf) => shows(texts, leaf.value));
}
