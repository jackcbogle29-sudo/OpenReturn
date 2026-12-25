import type { TaxFactRow } from "@openreturn/engine/facts";
import { z } from "zod";
import { inTurn } from "../../db/inTurn";
import { listFacts, listFactsByKeys, recordFacts } from "../../db/taxFacts";
import {
  areTwo,
  isBlank,
  isMarkedCorrected,
  isObject,
  isOfAnother,
  isOneCompany,
  isSame,
  type Fields,
} from "./compareForms";
import { howToAdd, questionAbout, whatDiffers } from "./formQuestions";
import { factRow, idFor, IngestQuestion, type FactInput, type IngestCtx } from "./ingestShared";

/*
 * The one place an ingest tool writes a document, and its one question: is this
 * form on the return already? The newest fact of a key wins, so a second form
 * under the first one's key would drop it with no word; one form read twice
 * under two keys would count twice. The answer comes from what the forms print,
 * and code gives it only when it is sure. Of two forms of one kind from one
 * company:
 *   - alike in every field, the CORRECTED mark too: one form read twice. It
 *     counts once;
 *   - neither marked CORRECTED, and of two accounts, persons or days, or with
 *     two ids, two first amounts and no number in common: two forms. Both
 *     count;
 *   - one marked CORRECTED, and of two accounts or persons with two first
 *     amounts: two forms as well;
 *   - anything else is a question: nothing is recorded, and the caller answers
 *     with `corrects` or `anotherForm`.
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
    .number()
    .int()
    .min(2)
    .optional()
    .describe(
      "Only when a call said that a form like this one is recorded, and this is really another form: the number that the call gave. Each more form takes a number of its own.",
    ),
};

export const noteField = {
  note: z
    .string()
    .optional()
    .describe("Set when the call did not simply record a new form: read it before going on"),
};

export const askAgainField = z
  .array(z.string())
  .optional()
  .describe(
    "Answers from before this change that did not count it. They are taken back: ask each one that `pendingFacts` lists, again, about all the forms on file. For a child's form it names a field of `record-child-investment-answers`, about all the child's forms.",
  );

type Owner = "taxpayer" | "spouse";

/* The fields of a call that say which form it is: the answers above, and what tells two forms apart. */
export interface FormInput {
  corrected?: boolean;
  corrects?: string;
  anotherForm?: number;
  owner?: Owner;
  accountNumber?: string;
  payerName?: string;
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
  /* In place of keyOf and isForm, when the return holds one such form: what to do with a second. */
  onlyOne?: string;
  /* One statement can carry a separate form for each bond. */
  eachIsAForm?: boolean;
  /* One fact for each row of the document (savings bonds): a correction replaces them all. */
  isRecord?: boolean;
  /* For a form that prints only what changed (w2c.ts). */
  changes?: {
    /* The form with the rest of the one it corrects. */
    over: (recorded: Fields, form: Fields) => Fields;
    /* What to ask when it has none to correct. */
    alone?: IngestQuestion;
  };
  /* Facts that go in only with the document: the identity facts of a W-2. */
  alongside?: (first: FactInput, forms: FactInput[]) => FactInput[] | Promise<FactInput[]>;
  takesBack?: (forms: FactInput[]) => Promise<TakenBack>;
}

export interface TakenBack {
  /* The facts that take them back, stored with the document. */
  facts: FactInput[];
  /* Their names, for askAgainField. */
  askAgain: string[];
}

/* The id in a key that keyOf made. */
export function idIn(key: string, keyOf: (id: string) => string): string {
  const [start, end] = keyOf("\n").split("\n");
  return key.slice(start.length, key.length - end.length);
}

interface PlacedDocument {
  facts: FactInput[];
  /* The return already has the form. */
  repeated?: boolean;
  note?: string;
}

/* A call's document against the forms of its kind on file. */
export interface Search {
  document: IngestedDocument;
  /* The facts of the call. */
  given: FactInput[];
  /* Every row of its kind, the newest first. */
  rows: TaxFactRow[];
  /* The rows that count, by form: a form of more than one fact has more than one. */
  forms: TaxFactRow[][];
  taken: string[];
}

async function search(
  ctx: IngestCtx,
  { corrected, owner, accountNumber, payerName }: FormInput,
  document: IngestedDocument,
): Promise<Search> {
  const printed = { corrected, owner, accountNumber, payerName };
  const given = document.facts.map((fact) =>
    isObject(fact.value) ? { ...fact, value: { ...printed, ...fact.value } } : fact,
  );
  const { category } = given[0];
  const rows = (await listFacts(ctx.scope, { taxYear: ctx.year, category, limit: null })).filter(
    (row) => document.isForm?.(row.key) || given.some((fact) => fact.key === row.key),
  );
  /* The rows under the call's own keys first, in its order. */
  const placeOf = ({ key }: TaxFactRow): number =>
    [...given.map((fact) => fact.key), key].indexOf(key);
  const onFile = rows
    .filter((row, index) => rows.findIndex((each) => each.key === row.key) === index)
    .filter((row) => !isBlank(row.value))
    .sort((one, other) => placeOf(one) - placeOf(other));
  const formOf = ({ key, value }: TaxFactRow): unknown => {
    if (document.onlyOne) return document.name;
    return document.isRecord ? (value as Fields).record : key;
  };
  const forms = [...new Set(onFile.map(formOf))].map((form) =>
    onFile.filter((row) => formOf(row) === form),
  );
  return { document, given, rows, forms, taken: [] };
}

/* The facts under their id with a number: "acme-2". The return holds one form of a kind with no ids. */
function numbered({ document: { keyOf }, given }: Search, number: number): FactInput[] {
  if (keyOf === undefined) return given;
  return given.map((fact) => ({ ...fact, key: keyOf(`${idIn(fact.key, keyOf)}-${number}`) }));
}

const isFree = ({ forms, taken }: Search, facts: FactInput[]): boolean =>
  facts.every(
    ({ key }) =>
      !taken.includes(key) && forms.every((form) => form.every((row) => row.key !== key)),
  );

function nextNumber(found: Search): number {
  let number = 2;
  if (found.document.keyOf === undefined) return number;
  while (!isFree(found, numbered(found, number))) number += 1;
  return number;
}

/* What the fact holds once it has replaced the row. */
const valueOver = ({ document }: Search, fact: FactInput, row: TaxFactRow): unknown =>
  document.changes?.over(row.value as Fields, fact.value as Fields) ?? fact.value;

/* What is different, once the call's facts have replaced the form. */
const differencesFrom = (found: Search, form: TaxFactRow[]): string[] =>
  whatDiffers(found, form, (fact, row) => valueOver(found, fact, row));

/* A form that goes in under these keys. The rows of a record know each other by the first key. */
const formAt = ({ document }: Search, facts: FactInput[]): FactInput[] =>
  document.isRecord
    ? facts.map((fact) => ({
        ...fact,
        value: { ...(fact.value as Fields), record: facts[0].key },
      }))
    : facts;

/* One entry's form in place of the one that it corrects, and the others of the call under their own keys. */
function replaceEntry(found: Search, key: string): FactInput[] {
  const { document, given } = found;
  if (given.some((fact) => fact.key === key)) return given;
  if (given.length === 1) return [{ ...given[0], key }];
  throw new Error(
    `${document.name}: no entry of this call has the key ${key}. Nothing was recorded. Send the entry that corrects it in a call of its own.`,
  );
}

/* The document in place of the form that it corrects: under that one's keys, for answers name them. */
function replaceForm(found: Search, key: string): PlacedDocument {
  const { document, given, forms } = found;
  const form = forms.find((rows) => rows.some((row) => row.key === key));
  if (form === undefined) {
    const onFile = forms.flat().map((row) => row.key);
    throw new Error(
      `${document.name}: corrects takes the key of a recorded form, and ${key} is none. Nothing was recorded. On file: ${onFile.join(", ") || "none, so leave corrects out"}.`,
    );
  }
  if (document.eachIsAForm) {
    const facts = replaceEntry(found, key);
    const at = { ...found, given: facts };
    const others = forms.filter(
      ([row]) => row.key !== key && facts.some((fact) => fact.key === row.key),
    );
    const changes = [form, ...others].flatMap(([row]) => {
      const fields = differencesFrom(at, [row]).join(", ");
      return fields || row.key === key ? [`${row.key}. Different: ${fields || "nothing"}.`] : [];
    });
    return { facts, note: `Replaced the form recorded under ${changes.join(" Also ")}` };
  }
  const note = `Replaced the form recorded under ${key}. Different: ${differencesFrom(found, form).join(", ") || "nothing"}.`;
  if (document.onlyOne) return { facts: given, note };
  const more = numbered(found, nextNumber(found));
  const facts = given.map((fact, index) => {
    const row = form.at(index);
    return row ? { ...fact, key: row.key, value: valueOver(found, fact, row) } : more[index];
  });
  /* null: the corrected record no longer lists this row. */
  const dropped = form.slice(given.length).map(({ key }) => ({ ...given[0], key, value: null }));
  return { facts: [...formAt(found, facts), ...dropped], note };
}

/*
 * The form where the rows hold it already: one row for each fact, for a record
 * of two equal bonds has both. What was recorded stays, and a box that it left
 * blank is filled in.
 */
function readAgain(found: Search, rows: TaxFactRow[]): FactInput[] | undefined {
  const left = [...rows];
  const facts = found.given.filter((fact) => !isBlank(fact.value));
  const again = facts.flatMap((fact) => {
    const index = left.findIndex(
      (row) =>
        (isObject(row.value) || row.key === fact.key) &&
        isSame(row.value, valueOver(found, fact, row)),
    );
    if (index < 0) return [];
    const [{ key, value }] = left.splice(index, 1);
    return {
      ...fact,
      key,
      value: isObject(value) ? { ...(fact.value as Fields), ...value } : value,
    };
  });
  if (again.length === 0 || again.length < facts.length) return undefined;
  /* A corrected record with fewer bonds than the one on file drops the others. */
  const form = found.forms.find((each) => each.some((row) => row.key === again[0].key)) ?? [];
  const isCorrection = found.document.isRecord && isMarkedCorrected(facts[0].value);
  return isCorrection && form.length > facts.length ? undefined : again;
}

/* Where one form goes, or the recorded forms that it can be a copy or a correction of. */
type Place =
  | { kind: "again" | "new"; facts: FactInput[] }
  | { kind: "doubt"; found: Search; forms: TaxFactRow[][] };

/* The form as another one, under the number of the call or, after an equal entry of it, the next. */
function placeAnother(found: Search, number: number): Place {
  const facts = numbered(found, number);
  if (facts.some(({ key }) => found.taken.includes(key))) return placeAnother(found, number + 1);
  if (isFree(found, facts)) return { kind: "new", facts: formAt(found, facts) };
  /* The same call again, or a number that another form has. */
  const again = readAgain(
    found,
    found.forms.flat().filter((row) => facts.some((fact) => fact.key === row.key)),
  );
  return again ? { kind: "again", facts: again } : { kind: "doubt", found, forms: found.forms };
}

function placeForm(found: Search): Place {
  const { document, given, rows, forms } = found;
  const { keyOf } = document;
  const isOwn = ({ key }: { key: string }) => given.some((fact) => fact.key === key);
  const hasOneId = (row: TaxFactRow, { key }: FactInput) =>
    row.key === key || keyOf?.(idIn(row.key, keyOf).replace(/-\d+$/, "")) === key;
  /* What the row's key holds now, and what it held before. */
  const valuesOf = ({ key }: TaxFactRow) =>
    rows.filter((row) => row.key === key && !isBlank(row.value)).map((row) => row.value);
  const pick = (from: TaxFactRow[][], test: (row: TaxFactRow, fact: FactInput) => boolean) =>
    from.filter((form) => form.some((row) => given.some((fact) => test(row, fact))));

  const ofCompany = pick(forms, (row, { value }) => isOwn(row) || isOneCompany(row.value, value));
  const maybeSame = pick(ofCompany, (row, fact) =>
    valuesOf(row).some((value) => !areTwo(value, fact.value, hasOneId(row, fact))),
  );
  const again = readAgain(found, maybeSame.flat());
  /* With another form under its own id, it can be a correction that made the two alike. */
  if (again && (again.some(isOwn) || !maybeSame.flat().some(isOwn)))
    return { kind: "again", facts: again };

  /* A correction can change what tells two forms apart, and the form it corrected can be missing. */
  const canCorrect = (row: TaxFactRow, fact: FactInput) =>
    (isMarkedCorrected(fact.value) || valuesOf(row).every(isMarkedCorrected)) &&
    valuesOf(row).some((value) => !isOfAnother(value, valueOver(found, fact, row)));
  const alike = pick(
    ofCompany,
    (row, fact) => maybeSame.flat().includes(row) || canCorrect(row, fact),
  );
  if (alike.length > 0) return { kind: "doubt", found, forms: alike };
  const facts = isFree(found, given) ? given : numbered(found, nextNumber(found));
  return { kind: "new", facts: formAt(found, facts) };
}

/*
 * A place for each form of the call. The ones read again come first: a second
 * lot next to one of them in the call is then another.
 */
function placeEach(all: Search, place: (found: Search) => Place): Place[] {
  const { document, given } = all;
  if (!document.eachIsAForm) return [place(all)];
  const entries = given.map((fact) => [fact]);
  let { forms } = all;
  const taken: string[] = [];
  const claim = (placed: Place): Place => {
    if (placed.kind === "doubt") return placed;
    const keys = placed.facts.map((fact) => fact.key);
    taken.push(...keys);
    forms = forms.filter((form) => !form.some((row) => keys.includes(row.key)));
    return placed;
  };
  const placeEntry = (entry: FactInput[]) => place({ ...all, given: entry, forms, taken });
  const again = entries.map((entry) => {
    const placed = placeEntry(entry);
    return placed.kind === "again" ? claim(placed) : undefined;
  });
  return entries.map((entry, index) => again[index] ?? claim(placeEntry(entry)));
}

/* `anotherForm` answers the question about the entries in doubt; with none, the note about those read again. */
function answered(places: Place[], number: number): (found: Search) => Place {
  const isAsked = places.some(({ kind }) => kind === "doubt");
  return (found) => {
    const place = placeForm(found);
    return isAsked && place.kind !== "doubt" ? place : placeAnother(found, number);
  };
}

/* Where the document goes: the keys that hold it already, the key of the form it corrects, or a free id. */
async function placeDocument(
  ctx: IngestCtx,
  input: FormInput,
  document: IngestedDocument,
): Promise<PlacedDocument> {
  const found = await search(ctx, input, document);
  if (input.corrects) return replaceForm(found, input.corrects);

  const number = document.keyOf && input.anotherForm;
  const asPrinted = number && !document.eachIsAForm ? [] : placeEach(found, placeForm);
  const places = number
    ? placeEach(
        found,
        document.eachIsAForm ? answered(asPrinted, number) : (one) => placeAnother(one, number),
      )
    : asPrinted;
  const doubts = places.flatMap((place) => (place.kind === "doubt" ? [place] : []));
  if (doubts.length > 0) {
    throw questionAbout(
      found,
      nextNumber(found),
      doubts.flatMap((doubt) =>
        doubt.forms.map((form) => ({ form, differs: differencesFrom(doubt.found, form) })),
      ),
    );
  }
  const placed = places.flatMap((place) => (place.kind === "doubt" ? [] : [place]));
  const added = placed.filter(({ kind }) => kind === "new");
  /* One that prints only what changed is no form by itself. */
  if (added.length > 0 && document.changes?.alone) throw document.changes.alone;

  const facts = placed.flatMap((place) => place.facts);
  const repeated = placed.flatMap((place) => (place.kind === "again" ? [place.facts[0].key] : []));
  if (repeated.length === 0) return { facts };
  return {
    facts,
    repeated: added.length === 0,
    note: `Already recorded under ${document.eachIsAForm ? repeated.join(", ") : repeated[0]} with the same amounts, so it counts once. ${howToAdd(document, nextNumber(found), " with the same amounts")}`,
  };
}

/*
 * takesBack for a total that counts one kind of form: `answersAbout` gives the
 * keys of the answers that do not count a form, whose key held `before`. Each is
 * recorded as null, so its key is pending again and the return waits for it. A
 * false "as printed" (interest.oid_as_printed) stands, because each bond then has
 * a question of its own.
 */
export async function answersTakenBack(
  ctx: IngestCtx,
  name: string,
  forms: FactInput[],
  answersAbout: (form: FactInput, before: unknown) => string[],
): Promise<TakenBack> {
  const recorded = await listFactsByKeys(
    ctx.scope,
    ctx.year,
    forms.map((form) => form.key),
  );
  const valueOf = (key: string) => recorded.find((row) => row.key === key)?.value;
  const keys = forms.flatMap((form) => answersAbout(form, valueOf(form.key)));
  const given = await listFactsByKeys(ctx.scope, ctx.year, [...new Set(keys)]);
  const sourceNote = `Taken back: ${name} came in or changed after it`;
  const facts = given
    /* A California answer bound to its total is checked by the engine across every form. */
    .filter((row) => typeof row.value === "number" || row.value === true)
    .map(({ category, key }) => ({ category, key, value: null, sourceNote }));
  return { facts, askAgain: facts.map((fact) => fact.key) };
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
): Promise<{
  factKey: string;
  factKeys: string[];
  note?: string;
  factsWritten: number;
  askAgain?: string[];
}> {
  return inTurn(async () => {
    const placed = await placeDocument(ctx, input, document);
    const given = (await document.alongside?.(placed.facts[0], placed.facts)) ?? [];
    const alongside = placed.repeated ? await stillHeld(ctx, given) : given;
    const taken = await document.takesBack?.(placed.facts);
    const rows = [...placed.facts, ...alongside, ...(taken?.facts ?? [])].map((fact) =>
      factRow(ctx, fact),
    );
    await recordFacts(ctx.scope, rows);
    const factKeys = placed.facts.filter((fact) => fact.value !== null).map((fact) => fact.key);
    return {
      factKey: factKeys[0],
      factKeys,
      note: placed.note,
      factsWritten: rows.length,
      ...(taken?.askAgain.length && { askAgain: taken.askAgain }),
    };
  });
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
