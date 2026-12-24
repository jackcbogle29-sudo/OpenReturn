import type { TaxFactRow } from "@openreturn/engine/facts";
import { listFacts, newestFacts } from "../../db/taxFacts";
import { IngestQuestion, type FactInput, type IngestCtx } from "./ingestShared";
import {
  areTwo,
  isBlank,
  isMarkedCorrected,
  isObject,
  isOneCompany,
  isSame,
  isTakenBack,
  whatDiffers,
  type Fields,
  type FormOwner,
} from "./sameForm";

/*
 * The one question about a document that an ingest tool writes: is this form
 * on the return already? The newest fact of a key wins, so a second form under
 * the first one's key would drop it with no word; one form read twice under
 * two keys would count twice. So the answer comes from what the forms print,
 * not from their keys. Of two forms of one kind from one company:
 *   - two account numbers, two SSNs or two owners are two forms: both count;
 *   - the same amounts are one form read twice: it counts once;
 *   - under one id, or with one of them marked CORRECTED, code cannot tell a
 *     correction from a second form: nothing is recorded, and the caller
 *     answers with `corrects` or `anotherForm`;
 *   - any others are two forms.
 */

/* The fields of a call that say which form it is: the answers above, and what tells two forms apart. */
export interface FormInput extends FormOwner {
  corrected?: boolean;
  corrects?: string;
  anotherForm?: boolean;
}

export interface IngestedDocument {
  /* The document as a message names it: "Form 1098-E from Loan Servicer". */
  name: string;
  /* Under the id the caller gave, or one made from what the form prints. */
  facts: FactInput[];
  /* True when each fact is a form of its own: the bonds of one Form 1099-OID. */
  eachIsAForm?: boolean;
  /* The fact key for an id: another form with the same id goes under the id with -2. */
  keyOf?: (id: string) => string;
  /* Whether a fact key is one of this kind of form. */
  isForm?: (key: string) => boolean;
  /* The id in a key, when keys of several kinds share one: a K-1's entity, whichever form it files. */
  idOf?: (key: string) => string | undefined;
  /* True when a company sends one person one such form: any other one from it is asked about. */
  isOneOfAKind?: boolean;
  /* What a message says of a recorded form beside its key: "the spouse's". */
  whose?: (key: string) => string | undefined;
  /* The key it would have as the other spouse's form. */
  otherSpousesKey?: string;
  /* In place of keyOf and isForm, when the return holds one such form: what to do with a second. */
  onlyOne?: string;
  /* Facts that go in only with the document: the identity facts of a W-2. */
  alongside?: (forms: FactInput[]) => FactInput[] | Promise<FactInput[]>;
  /* The answers that these new or changed forms make out of date. */
  takesBack?: (forms: FactInput[]) => Promise<TakenBack>;
}

export interface TakenBack {
  /* The facts that take them back, stored with the document. */
  facts: FactInput[];
  /* Their names, for askAgainField. */
  askAgain: string[];
}

/* A form with no owner is kept as the taxpayer's. */
export const otherSpouse = (owner: FormInput["owner"]): "taxpayer" | "spouse" =>
  owner === "spouse" ? "taxpayer" : "spouse";

/* The id in a key that keyOf made. */
export function idIn(key: string, keyOf: (id: string) => string): string {
  const [start, end] = keyOf("\n").split("\n");
  return key.slice(start.length, key.length - end.length);
}

/* A call's document against the forms of its kind on file. */
interface Search {
  document: IngestedDocument;
  /* The forms of the call: all its facts together, or each one. */
  forms: FactInput[][];
  /* Every row of its kind, the newest first. */
  rows: TaxFactRow[];
  /* The row that counts for each key. */
  onFile: TaxFactRow[];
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
  const rows = (await listFacts(ctx.scope, { taxYear: ctx.year, limit: null })).filter(
    (row) => document.isForm?.(row.key) || given.some((fact) => fact.key === row.key),
  );
  const onFile = newestFacts(rows)
    /* Under another category it is a fact that the engine never reads. */
    .filter(({ category }) => category === given[0].category)
    .filter(({ value }) => !isBlank(value) && !isTakenBack(value));
  const forms = document.eachIsAForm ? given.map((fact) => [fact]) : [given];
  return { document, forms, rows, onFile };
}

/* A form's facts under their own id, then under the id with -2, -3: one of these places is free. */
function placesOf({ document: { keyOf }, onFile, forms }: Search, form: FactInput[]) {
  const places = [form];
  while (keyOf && places.length < onFile.length + forms.length) {
    const suffix = places.length + 1;
    places.push(
      form.map((fact) => ({ ...fact, key: keyOf(`${idIn(fact.key, keyOf)}-${suffix}`) })),
    );
  }
  return places;
}

const isAt = ({ idOf }: IngestedDocument, key: string, other: string): boolean =>
  key === other || (idOf !== undefined && idOf(key) === idOf(other));

/* Whether a recorded key is one that the form has, or would have as another one. */
function isOwnKey(found: Search, form: FactInput[]): (key: string) => boolean {
  const own = placesOf(found, form).flatMap((facts) => facts.map((fact) => fact.key));
  const { document } = found;
  return (key) =>
    [...own, document.otherSpousesKey].some((each) => each && isAt(document, each, key));
}

/* The recorded forms that can be this one: under its key or from its company, and not told apart. */
function alikeOf(found: Search, form: FactInput[], rows: TaxFactRow[]): TaxFactRow[] {
  const [{ value }] = form;
  const isOwn = isOwnKey(found, form);
  return rows.filter(
    (row) => (isOwn(row.key) || isOneCompany(row.value, value)) && !areTwo(row.value, value),
  );
}

interface PlacedDocument {
  facts: FactInput[];
  /* A null under the key that the form left: the K-1 was read as another form's. */
  emptied?: FactInput[];
  /* The return already has the document. */
  repeated?: boolean;
  note?: string;
}

/* The document in place of the form that it corrects. */
function replaceForm(found: Search, key: string): PlacedDocument {
  const { document, forms, onFile } = found;
  const { keyOf, idOf, eachIsAForm, name } = document;
  const target = onFile.find((row) => row.key === key);
  if (target === undefined)
    throw new Error(
      `${name}: corrects takes the key of a recorded form, and ${key} is none. Nothing was recorded. On file: ${onFile.map((row) => row.key).join(", ") || "none, so leave corrects out"}.`,
    );
  const id = idOf?.(key);
  const right = id && keyOf ? keyOf(id) : key;
  const given = forms.flat();
  const place = placesOf(found, given).find((facts) => facts.some((fact) => fact.key === right));
  if (!place && eachIsAForm && given.length > 1)
    throw new Error(
      `${name}: no entry of this call has the key ${key}. Nothing was recorded. Send the entry that corrects it in a call of its own.`,
    );
  const facts = place ?? [{ ...given[0], key: right }, ...given.slice(1)];
  const valueAt = (at: string) => (facts.find((fact) => fact.key === at) ?? facts[0]).value;
  const replaced = onFile.filter(
    (row) =>
      row === target ||
      facts.some((fact) => fact.key === row.key && !isSame(row.value, fact.value)),
  );
  const changes = replaced.map(
    (row) => `${row.key}. Different: ${whatDiffers(row, valueAt(row.key))}.`,
  );
  return {
    facts,
    emptied: right === key ? [] : [{ category: "other", key, value: null }],
    note: `Replaced the form recorded under ${changes.join(" Also ")}`,
  };
}

/*
 * The recorded form that this one is, read again: one row for each fact, for a
 * record of two equal bonds has both. What was recorded stays, and a box that
 * it left blank is filled in.
 */
function readAgain(form: FactInput[], alike: TaxFactRow[]): FactInput[] | undefined {
  /* Its own id holds another form: this one can be a correction that made the two alike. */
  const isElsewhere = alike.some((row) =>
    form.some((fact) => fact.key === row.key && !isSame(row.value, fact.value)),
  );
  const facts = form.filter((fact) => !isBlank(fact.value));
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
function secondFormAgain(
  found: Search,
  form: FactInput[],
  taken: string[],
): FactInput[] | undefined {
  const onFile = found.onFile.filter((row) => !taken.includes(row.key));
  const copies = alikeOf(found, form, onFile).filter((row) => isSame(row.value, form[0].value));
  const [own, ...others] = placesOf(found, form);
  if (copies.length > own.length) others.push(own);
  return others.find((facts) =>
    facts.every((fact) =>
      onFile.some((row) => row.key === fact.key && isSame(row.value, fact.value)),
    ),
  );
}

/* A recorded form that the call's form can be a copy or a correction of. */
interface Doubt {
  row: TaxFactRow;
  value: unknown;
}

/* `left`: the recorded forms that no other form of the call is. */
function doubtsAbout(found: Search, form: FactInput[], left: TaxFactRow[]): Doubt[] {
  const [{ value }] = form;
  const { document, rows } = found;
  const isOwn = isOwnKey(found, form);
  return alikeOf(found, form, left)
    .filter(
      (row) =>
        document.isOneOfAKind ||
        isOwn(row.key) ||
        isMarkedCorrected(row.value) ||
        isMarkedCorrected(value) ||
        /* Its values now, or before a correction. */
        rows.some((each) => each.key === row.key && isSame(each.value, value)),
    )
    .map((row) => ({ row, value }));
}

function questionAbout({ document }: Search, doubts: Doubt[]): IngestQuestion {
  const { eachIsAForm, name, onlyOne, whose } = document;
  const isOriginal =
    !doubts.some(({ value }) => isMarkedCorrected(value)) &&
    doubts.some(({ row }) => isMarkedCorrected(row.value));
  const differs = doubts.map(({ row, value }) => whatDiffers(row, value));
  const keys = doubts.map(({ row }) => row.key);
  const sources = doubts.map(({ row: { key, sourceNote } }) =>
    [sourceNote ?? key, whose?.(key)].filter((part) => part !== undefined).join(", "),
  );
  const lines = doubts.map(
    ({ row }, index) =>
      `- ${row.key}${isMarkedCorrected(row.value) ? ", marked CORRECTED" : ""} (${sources[index]}). Different: ${differs[index]}.`,
  );
  const only = eachIsAForm ? " and only the entries that are" : "";
  const another = onlyOne ?? `If it is another form, call again with anotherForm: true${only}.`;
  /* A correction of one entry of a document is a correction of them all. */
  const correctable = eachIsAForm ? keys.slice(0, 1) : keys;
  return new IngestQuestion(
    [
      `${name}: a form like it is already recorded. Nothing was recorded. On file:`,
      ...lines,
      `If this is one of these read again, or the original of a corrected one, leave it out. If it corrects or completes one, call again with that one's key: corrects: "${keys[0]}". ${another} If you cannot tell, ask the user.`,
    ].join("\n"),
    isOriginal
      ? `The return has a corrected form like this one (${sources.join("; ")}). If this is the form that it corrected, leave this one out.`
      : `The return already has a form like this one, with ${differs.includes("nothing") ? "the same amounts" : "other values"} (${sources.join("; ")}).`,
    [
      ...correctable.map((key, index) => ({
        label:
          correctable.length === 1
            ? "It corrects that one"
            : `It corrects this one: ${sources[index]}`,
        input: { corrects: key },
      })),
      ...(onlyOne ? [] : [{ label: "It is another form", input: { anotherForm: true } }]),
    ],
  );
}

/* A form that somebody took off the return comes again: an IRA's K-1, a sale of an LLC. */
function questionAboutTakenBack({ name }: IngestedDocument, { sourceNote }: TaxFactRow) {
  const why = `was recorded and then taken off the return (${sourceNote ?? "no source note"})`;
  return new IngestQuestion(
    `${name}: this form ${why}. Nothing was recorded. Leave it out, unless the user says that it belongs on the return after all: then call again with anotherForm: true.`,
    `This form ${why}.`,
    [{ label: "Put it back", input: { anotherForm: true } }],
  );
}

/* The row that took this very form off the return. */
const takenBackBy = ({ rows, document }: Search, form: FactInput[]): TaxFactRow | undefined =>
  newestFacts(rows)
    .filter(({ value }) => isTakenBack(value))
    .find(({ key }) =>
      rows.some(
        (each) =>
          each.key === key &&
          isObject(each.value) &&
          (isOneCompany(each.value, form[0].value) || isAt(document, form[0].key, key)) &&
          isSame(each.value, form[0].value),
      ),
    );

/*
 * The forms of the call that are on file, each one a recorded form of its own:
 * a second lot next to one of them in the call is then another.
 */
function formsReadAgain(found: Search): { again: (FactInput[] | undefined)[]; left: TaxFactRow[] } {
  let left = found.onFile;
  const again = found.forms.map((form) => {
    const facts = readAgain(form, alikeOf(found, form, left));
    left = left.filter((row) => !facts?.some((fact) => fact.key === row.key));
    return facts;
  });
  return { again, left };
}

/* The keys of another form: its own, or the first with -2, -3 that no form has. */
function freePlace(found: Search, form: FactInput[], taken: string[]): FactInput[] {
  const { document, onFile } = found;
  const held = [...onFile.map((row) => row.key), ...taken];
  const free = placesOf(found, form).find((facts) =>
    facts.every((fact) => !held.some((key) => isAt(document, fact.key, key))),
  );
  if (free) return free;
  throw new Error(`${document.name}: nothing was recorded. ${document.onlyOne}`);
}

/* Where the document goes: the keys that hold it already, the key of the form it corrects, or a free id. */
export async function placeDocument(
  ctx: IngestCtx,
  input: FormInput,
  document: IngestedDocument,
): Promise<PlacedDocument> {
  const found = await search(ctx, input, document);
  if (input.corrects) return replaceForm(found, input.corrects);

  const { forms } = found;
  const { again, left } = formsReadAgain(found);
  const others = forms.filter((_, index) => !again[index]);
  const doubts = others.flatMap((form) => doubtsAbout(found, form, left));
  if (!input.anotherForm) {
    if (doubts.length > 0) throw questionAbout(found, doubts);
    const [gone] = others.flatMap((form) => takenBackBy(found, form) ?? []);
    if (gone) throw questionAboutTakenBack(document, gone);
  }

  /* anotherForm answers a question about the forms in doubt, else the note about the ones read again. */
  const areSecond = input.anotherForm && doubts.length === 0;
  const taken: string[] = [];
  const repeated: string[] = [];
  const facts = forms.flatMap((form, index) => {
    const same = input.anotherForm ? secondFormAgain(found, form, taken) : undefined;
    const recorded = (areSecond ? undefined : again[index]) ?? same;
    if (recorded) repeated.push(recorded[0].key);
    const placed = recorded ?? freePlace(found, form, taken);
    taken.push(...placed.map((fact) => fact.key));
    return placed;
  });
  if (repeated.length === 0) return { facts };
  const alone = document.eachIsAForm ? " and only that one" : "";
  return {
    facts,
    repeated: repeated.length === forms.length,
    note: `Already recorded under ${repeated.join(", ")} with the same amounts, so it counts once. ${document.onlyOne ?? `If this is another form with the same amounts, call again with anotherForm: true${alone}.`}`,
  };
}
