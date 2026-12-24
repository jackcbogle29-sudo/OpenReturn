import type { TaxFactRow } from "@openreturn/engine/facts";
import { z } from "zod";
import { listFacts, listFactsByKeys, recordPlannedFacts } from "../../db/taxFacts";
import {
  dayOf,
  factRow,
  idFor,
  IngestQuestion,
  slugify,
  type FactInput,
  type IngestCtx,
} from "./ingestShared";

/*
 * The one place an ingest tool writes a document, and its one question: is this
 * form on the return already? The newest fact of a key wins, so a second form
 * under the first one's key would drop it with no word; one form read twice
 * under two keys would count twice. So the answer comes from what the forms
 * print, not from their keys. Of two forms of one kind from one company:
 *   - two account numbers, two SSNs or two owners are two forms: both count;
 *   - the same amounts are one form read twice: it counts once;
 *   - under one id, or with one of them marked CORRECTED, code cannot tell a
 *     correction from a second form: nothing is recorded, and the caller
 *     answers with `corrects` or `anotherForm`;
 *   - any others are two forms.
 */

export const correctsField = {
  corrected: z
    .boolean()
    .optional()
    .describe("True when the form is marked CORRECTED or is a W-2c. Leave it out otherwise."),
  corrects: z
    .string()
    .optional()
    .describe(
      "Only when this form corrects or completes a recorded one: the fact key of that one, as its call returned it. This form then replaces it.",
    ),
  anotherForm: z
    .boolean()
    .optional()
    .describe(
      "True only when a call said that a form like this one is recorded, and this is really another form.",
    ),
};

export const noteField = {
  note: z
    .string()
    .optional()
    .describe("Set when the call did not simply record a new form: read it before going on"),
};

type Owner = "taxpayer" | "spouse";

/* The fields of a call that say which form it is: the answers above, and what tells two forms apart. */
export interface FormInput {
  corrected?: boolean;
  corrects?: string;
  anotherForm?: boolean;
  owner?: Owner;
  accountNumber?: string;
}

/* A call's fields without the answers, for a tool whose fact holds the rest of them. */
export function withoutAnswers<Input extends FormInput>(
  input: Input,
): Omit<Input, "corrected" | "corrects" | "anotherForm"> {
  const { corrected: _corrected, corrects: _corrects, anotherForm: _another, ...rest } = input;
  return rest;
}

export interface IngestedDocument {
  /* The document as a message names it: "Form 1098-E from Loan Servicer". */
  name: string;
  /* Under the id the caller gave, or one made from what the form prints. */
  facts: FactInput[];
  /* The fact key for an id: another form with the same id goes under the id with -2. */
  keyOf?: (id: string) => string;
  /* Whether a fact key is one of this kind of form. */
  isForm?: (key: string) => boolean;
  /* The key it would have as the other spouse's form. */
  otherSpousesKey?: string;
  /* In place of keyOf and isForm, when the return holds one such form: what to do with a second. */
  onlyOne?: string;
  /* Facts that go in only with the document: the identity facts of a W-2. */
  alongside?: (form: FactInput) => FactInput[] | Promise<FactInput[]>;
}

/* A form with no owner is kept as the taxpayer's. */
export const otherSpouse = (owner: Owner | undefined): Owner =>
  owner === "spouse" ? "taxpayer" : "spouse";

/* The id in a key that keyOf made. */
export function idIn(key: string, keyOf: (id: string) => string): string {
  const [start, end] = keyOf("\n").split("\n");
  return key.slice(start.length, key.length - end.length);
}

type Fields = Record<string, unknown>;
const isObject = (value: unknown): value is Fields => typeof value === "object" && value !== null;

/* A box read as 0 or as blank is the same box. A stated 0 ("no mortgage interest") is no form. */
const isBlank = (value: unknown): boolean =>
  isObject(value) ? Object.values(value).every(isBlank) : !value;

/* A copy can print the last digits alone: "XXX-XX-1234". */
function digitsAgree(one: unknown, other: unknown): boolean {
  const [left, right] = [one, other].map((text) => String(text ?? "").replace(/\D/g, ""));
  return left.endsWith(right) || right.endsWith(left);
}

const TAXPAYER_NUMBER = /(tin|ein|ssn)$/i;
/* Two readings of one form can spell these two ways, or leave one out. */
const SPELLING = /^(?!student|employee|insured).*name$|address$|phone$|^accountNumber$/i;
const MARK = /^(corrected|amendedK1)$/;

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

const differences = (one: Fields, other: Fields): string[] =>
  [...new Set([...Object.keys(one), ...Object.keys(other)])].filter(
    (field) => !agree(field, one[field], other[field]),
  );

const isSame = (one: unknown, other: unknown): boolean => agree("", one, other);

const printed = (form: Fields, field: RegExp): unknown =>
  Object.entries(form).find(([key, value]) => field.test(key) && value)?.[1];

/* By the TIN when both forms print one, else by the name. */
function isOneCompany(one: unknown, other: unknown): boolean {
  if (!isObject(one) || !isObject(other)) return false;
  const [tin, otherTin] = [one, other].map((form) => printed(form, TAXPAYER_NUMBER));
  if (tin && otherTin) return digitsAgree(tin, otherTin);
  const [name, otherName] = [one, other].map((form) => slugify(String(printed(form, /name$/i))));
  return name === otherName;
}

/* A W-2 is a person's by its SSN when both print one, else by the owner. */
function areTwo(one: unknown, other: unknown): boolean {
  if (!isObject(one) || !isObject(other)) return false;
  const [form, second] = [one, other] as (FormInput & { employee?: { ssn?: string } })[];
  if (!digitsAgree(form.accountNumber, second.accountNumber)) return true;
  if (form.employee?.ssn && second.employee?.ssn)
    return !digitsAgree(form.employee.ssn, second.employee.ssn);
  return Boolean(form.owner && second.owner && form.owner !== second.owner);
}

const isMarkedCorrected = (value: unknown): boolean =>
  isObject(value) && Boolean(value.corrected || value.amendedK1);

/* A call's document against the forms of its kind on file. */
interface Search {
  document: IngestedDocument;
  /* The facts of the call. */
  given: FactInput[];
  /* Every row of its kind, the newest first. */
  rows: TaxFactRow[];
  /* The row that counts for each key. */
  onFile: TaxFactRow[];
  /* The facts under their own id, then under the id with -2, -3: one of these places is free. */
  places: FactInput[][];
}

async function search(
  ctx: IngestCtx,
  { corrected, owner, accountNumber }: FormInput,
  document: IngestedDocument,
): Promise<Search> {
  const given = document.facts.map((fact) =>
    isObject(fact.value)
      ? { ...fact, value: { corrected, owner, accountNumber, ...fact.value } }
      : fact,
  );
  const { category } = given[0];
  const rows = (await listFacts(ctx.scope, { taxYear: ctx.year, category, limit: null })).filter(
    (row) => document.isForm?.(row.key) || given.some((fact) => fact.key === row.key),
  );
  const onFile = rows
    .filter((row, index) => rows.findIndex((each) => each.key === row.key) === index)
    .filter((row) => !isBlank(row.value));
  const { keyOf } = document;
  const places = [given];
  while (keyOf && places.length <= onFile.length) {
    const suffix = places.length + 1;
    places.push(
      given.map((fact) => ({ ...fact, key: keyOf(`${idIn(fact.key, keyOf)}-${suffix}`) })),
    );
  }
  return { document, given, rows, onFile, places };
}

const holds = (onFile: TaxFactRow[], facts: FactInput[]): boolean =>
  facts.every((fact) =>
    onFile.some((row) => row.key === fact.key && isSame(row.value, fact.value)),
  );

/* "box1, box2": the fields that differ. Names only: a value can hold an SSN. */
function whatDiffers(row: TaxFactRow, facts: FactInput[]): string {
  const { value } = facts.find((fact) => fact.key === row.key) ?? facts[0];
  if (isSame(row.value, value)) return "nothing";
  return isObject(row.value) && isObject(value)
    ? differences(row.value, value).join(", ")
    : "the value";
}

/* The document in place of the form that it corrects. */
function replaceForm({ document, given, onFile, places }: Search, key: string): PlacedDocument {
  const target = onFile.find((row) => row.key === key);
  if (target === undefined)
    throw new Error(
      `${document.name}: corrects takes the key of a recorded form, and ${key} is none. Nothing was recorded. On file: ${onFile.map((row) => row.key).join(", ") || "none, so leave corrects out"}.`,
    );
  const facts = places.find((place) => place.some((fact) => fact.key === key)) ?? [
    { ...given[0], key },
  ];
  const note = `Replaced the form recorded under ${key}. Different: ${whatDiffers(target, facts)}.`;
  return { facts, note };
}

/*
 * The recorded form that this one is, read again: one row for each fact, for a
 * record of two equal bonds has both. What was recorded stays, and a box that
 * it left blank is filled in.
 */
function readAgain({ given }: Search, alike: TaxFactRow[]): FactInput[] | undefined {
  /* Its own id holds another form: this one can be a correction that made the two alike. */
  const isElsewhere = alike.some((row) =>
    given.some((fact) => fact.key === row.key && !isSame(row.value, fact.value)),
  );
  const facts = given.filter((fact) => !isBlank(fact.value));
  const left = [...alike];
  const again = facts.flatMap((fact) => {
    const index = left.findIndex(
      (row) => (isObject(row.value) || row.key === fact.key) && isSame(row.value, fact.value),
    );
    if (index < 0) return [];
    const [{ key, value }] = left.splice(index, 1);
    const isRecord = isObject(value) && isObject(fact.value);
    return { ...fact, key, value: isRecord ? { ...(fact.value as Fields), ...value } : value };
  });
  return !isElsewhere && again.length > 0 && again.length === facts.length ? again : undefined;
}

/* The second form itself, when its call with anotherForm comes again. */
function secondFormAgain({ given, onFile, places }: Search, alike: TaxFactRow[]) {
  const copies = alike.filter((row) => isSame(row.value, given[0].value));
  const [own, ...others] = places;
  if (copies.length > own.length) others.push(own);
  return others.find((facts) => holds(onFile, facts));
}

function questionAbout({ document, given }: Search, onFile: TaxFactRow[]): IngestQuestion {
  const isOriginal =
    !isMarkedCorrected(given[0].value) && onFile.some((row) => isMarkedCorrected(row.value));
  const differs = onFile.map((row) => whatDiffers(row, given));
  const sources = onFile.map((row) => row.sourceNote ?? row.key);
  const another = document.onlyOne ?? "If it is another form, call again with anotherForm: true.";
  const lines = onFile.map(
    ({ key, value }, index) =>
      `- ${key}${isMarkedCorrected(value) ? ", marked CORRECTED" : ""} (${sources[index]}). Different: ${differs[index]}.`,
  );
  return new IngestQuestion(
    [
      `${document.name}: a form like it is already recorded. Nothing was recorded. On file:`,
      ...lines,
      `If this is one of these read again, or the original of a corrected one, leave it out. If it corrects or completes one, call again with that one's key: corrects: "${onFile[0].key}". ${another} If you cannot tell, ask the user.`,
    ].join("\n"),
    isOriginal
      ? `The return has a corrected form like this one (${sources.join("; ")}). If this is the form that it corrected, leave this one out.`
      : `The return already has a form like this one, with ${differs.includes("nothing") ? "the same amounts" : "other values"} (${sources.join("; ")}).`,
    [
      ...onFile.map(({ key }, index) => ({
        label:
          index === 0 && onFile.length === 1
            ? "It corrects that one"
            : `It corrects this one: ${sources[index]}`,
        input: { corrects: key },
      })),
      ...(document.onlyOne ? [] : [{ label: "It is another form", input: { anotherForm: true } }]),
    ],
  );
}

interface PlacedDocument {
  facts: FactInput[];
  /* The return already has the form. */
  repeated?: boolean;
  note?: string;
}

/* Where the form goes: the key of the form it corrects, the keys that hold it already, or a free id. */
async function placeDocument(
  ctx: IngestCtx,
  input: FormInput,
  document: IngestedDocument,
): Promise<PlacedDocument> {
  const found = await search(ctx, input, document);
  if (input.corrects) return replaceForm(found, input.corrects);

  const { given, rows, onFile, places } = found;
  const [{ value }] = given;
  const ownKeys = [...places.flat().map((fact) => fact.key), document.otherSpousesKey];
  const alike = onFile.filter(
    (row) =>
      (ownKeys.includes(row.key) || isOneCompany(row.value, value)) && !areTwo(row.value, value),
  );
  const again = input.anotherForm ? secondFormAgain(found, alike) : readAgain(found, alike);
  if (again)
    return {
      facts: again,
      repeated: true,
      note: `Already recorded under ${again[0].key} with the same amounts, so it counts once. ${document.onlyOne ?? "If this is another form with the same amounts, call again with anotherForm: true."}`,
    };

  const doubtful = alike.filter(
    (row) =>
      ownKeys.includes(row.key) ||
      isMarkedCorrected(row.value) ||
      isMarkedCorrected(value) ||
      /* Its values now, or before a correction. */
      rows.some((each) => each.key === row.key && isSame(each.value, value)),
  );
  if (doubtful.length > 0 && !input.anotherForm) throw questionAbout(found, doubtful);

  const free = places.find((facts) =>
    facts.every((fact) => onFile.every((row) => row.key !== fact.key)),
  );
  if (free) return { facts: free };
  throw new Error(`${document.name}: nothing was recorded. ${document.onlyOne}`);
}

/* The facts beside a form read again, as they stand now. A value stated since then stays. */
async function stillHeld(ctx: IngestCtx, facts: FactInput[]): Promise<FactInput[]> {
  const keys = facts.map((fact) => fact.key);
  const recorded = await listFactsByKeys(ctx.scope, ctx.year, keys);
  return facts.flatMap((fact) => {
    const row = recorded.find((each) => each.key === fact.key);
    if (row === undefined) return fact;
    return isSame(row.value, fact.value) ? { ...fact, value: row.value } : [];
  });
}

/*
 * Records the document with every fact of it, or throws with nothing written.
 * A form the return already has is written again under the key that holds it.
 * The desktop removes a document with the rows that its reading wrote: a second
 * copy of the form then keeps it on the return.
 */
export async function recordDocument(
  ctx: IngestCtx,
  input: FormInput,
  document: IngestedDocument,
): Promise<{ factKey: string; factKeys: string[]; note?: string; factsWritten: number }> {
  const { facts, factKeys, note } = await recordPlannedFacts(ctx.scope, async () => {
    const placed = await placeDocument(ctx, input, document);
    const given = (await document.alongside?.(placed.facts[0])) ?? [];
    const alongside = placed.repeated ? await stillHeld(ctx, given) : given;
    return {
      facts: [...placed.facts, ...alongside].map((fact) => factRow(ctx, fact)),
      factKeys: placed.facts.map((fact) => fact.key),
      note: placed.note,
    };
  });
  return { factKey: factKeys[0], factKeys, note, factsWritten: facts.length };
}

/*
 * As idFor, but an id with a dot stays when a saved fact holds it. The engine
 * sums some boxes over every fact of a category (dividends, the withholding on
 * W-2s), so a copy under the cleaned id would count twice.
 */
export async function recordedIdFor(
  ctx: IngestCtx,
  keyOf: (id: string) => string,
  given: string | undefined,
  otherwise: string,
): Promise<string> {
  if (given?.includes(".")) {
    const saved = await listFactsByKeys(ctx.scope, ctx.year, [keyOf(given)]);
    if (saved.length > 0) return given;
  }
  return idFor(given, otherwise);
}
