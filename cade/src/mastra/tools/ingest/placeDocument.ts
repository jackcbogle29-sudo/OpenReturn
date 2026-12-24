import type { TaxFactRow } from "@openreturn/engine/facts";
import { listFacts, newestFacts } from "../../db/taxFacts";
import {
  areTwo,
  isBlank,
  isMarkedCorrected,
  isObject,
  isOfAnother,
  isOneCompany,
  isSame,
  isTakenBack,
  saysWhose,
  type Fields,
} from "./compareForms";
import { howToAdd, questionAbout, questionAboutTakenBack, whatDiffers } from "./formQuestions";
import type { FactInput, IngestCtx, IngestQuestion } from "./ingestShared";

/*
 * The one question about a document that an ingest tool writes: is this form on
 * the return already? The newest fact of a key wins, so a second form under the
 * first one's key would drop it with no word; one form read twice under two keys
 * would count twice. The answer comes from what the forms print, and code gives
 * it only when it is sure. Of two forms of one kind from one company:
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

/* The fields of a call that say which form it is: the answers above, and what tells two forms apart. */
export interface FormInput {
  corrected?: boolean;
  corrects?: string;
  anotherForm?: number;
  owner?: "taxpayer" | "spouse";
  accountNumber?: string;
  payerName?: string;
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
  /* The id in a key, when keys of several kinds share one: a K-1's entity, whichever form it files. */
  idOf?: (key: string) => string | undefined;
  /* In place of keyOf and isForm, when the return holds one such form: what to do with a second. */
  onlyOne?: string;
  /* True when a company sends one person one such form: any other one from it is asked about. */
  isOneOfAKind?: boolean;
  /* True when each spouse can have a form with the same amounts: one that says whose it is can be next to one that does not. */
  eachSpouse?: boolean;
  /* True when each fact is a form of its own: the bonds of one Form 1099-OID. */
  eachIsAForm?: boolean;
  /* One fact for each row of the document (savings bonds): a correction replaces them all. */
  isRecord?: boolean;
  /* What a message says of a recorded form beside its key: "the spouse's". */
  whose?: (key: string) => string | undefined;
  /* For a form that prints only what changed (w2c.ts). */
  changes?: {
    /* The form with the rest of the one it corrects. */
    over: (recorded: Fields, form: Fields) => Fields;
    /* What to ask when it has none to correct. */
    alone?: IngestQuestion;
  };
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

/* The id in a key that keyOf made. */
export function idIn(key: string, keyOf: (id: string) => string): string {
  const [start, end] = keyOf("\n").split("\n");
  return key.slice(start.length, key.length - end.length);
}

export interface PlacedDocument {
  facts: FactInput[];
  /* Nulls under the keys that a corrected form leaves. */
  emptied?: FactInput[];
  /* The return already has the document. */
  repeated?: boolean;
  note?: string;
}

/* A call's form against the forms of its kind on file. */
export interface Search {
  document: IngestedDocument;
  /* The facts of the call, or the one of them that is a form of its own. */
  given: FactInput[];
  /* Every row of its kind, the newest first. */
  rows: TaxFactRow[];
  /* The rows that count, by form: a form of more than one fact has more than one. */
  forms: TaxFactRow[][];
  /* The keys that other forms of the call have. */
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
  const rows = (await listFacts(ctx.scope, { taxYear: ctx.year, limit: null })).filter(
    (row) => document.isForm?.(row.key) || given.some((fact) => fact.key === row.key),
  );
  /* The rows under the call's own keys first, in its order. */
  const placeOf = ({ key }: TaxFactRow): number =>
    [...given.map((fact) => fact.key), key].indexOf(key);
  const onFile = newestFacts(rows)
    /* Under another category it is a fact that the engine never reads. */
    .filter(({ category }) => category === given[0].category)
    .filter(({ value }) => !isBlank(value) && !isTakenBack(value))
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

const idAt = ({ idOf, keyOf }: IngestedDocument, key: string): string =>
  idOf?.(key) ?? (keyOf ? idIn(key, keyOf) : key);
const isAt = (document: IngestedDocument, key: string, other: string): boolean =>
  key === other || (document.idOf !== undefined && idAt(document, key) === idAt(document, other));

/* The facts under their id with a number: "acme-2". The return holds one form of a kind with no ids. */
function numbered({ document: { keyOf }, given }: Search, number: number): FactInput[] {
  if (keyOf === undefined) return given;
  return given.map((fact) => ({ ...fact, key: keyOf(`${idIn(fact.key, keyOf)}-${number}`) }));
}

function isFree({ document, forms, taken }: Search, facts: FactInput[]): boolean {
  const held = [...forms.flat().map((row) => row.key), ...taken];
  return held.every((key) => facts.every((fact) => !isAt(document, fact.key, key)));
}

/* The first number that no form has. A form with no ids takes none. */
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
  const { keyOf, idOf } = document;
  const form = forms.find((rows) => rows.some((row) => row.key === key));
  if (form === undefined) {
    const onFile = forms.flat().map((row) => row.key);
    throw new Error(
      `${document.name}: corrects takes the key of a recorded form, and ${key} is none. Nothing was recorded. On file: ${onFile.join(", ") || "none, so leave corrects out"}.`,
    );
  }
  const differs = (rows: TaxFactRow[]) => differencesFrom(found, rows).join(", ") || "nothing";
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
  const note = `Replaced the form recorded under ${key}. Different: ${differs(form)}.`;
  if (document.onlyOne) return { facts: given, note };
  const more = numbered(found, nextNumber(found));
  /* A K-1 read as another form's goes under the right form's key, with the same id. */
  const rightKey = (row: TaxFactRow) => (idOf && keyOf ? keyOf(idAt(document, row.key)) : row.key);
  const facts = given.map((fact, index) => {
    const row = form.at(index);
    return row ? { ...fact, key: rightKey(row), value: valueOver(found, fact, row) } : more[index];
  });
  /* The corrected record no longer lists this row, or the form went under the right key. */
  const emptied = form
    .filter((row) => !facts.some((fact) => fact.key === row.key))
    .map((row) => ({ category: idOf ? "other" : row.category, key: row.key, value: null }));
  return { facts: formAt(found, facts), emptied, note };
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
  const isOwn = ({ key }: { key: string }) => given.some((fact) => isAt(document, fact.key, key));
  const hasOneId = (row: TaxFactRow, { key }: FactInput) =>
    row.key === key || keyOf?.(idIn(row.key, keyOf).replace(/-\d+$/, "")) === key;
  /* What the row's key holds now, and what it held before. */
  const valuesOf = ({ key }: TaxFactRow) =>
    rows.filter((row) => row.key === key).flatMap(({ value }) => (isBlank(value) ? [] : [value]));
  const pick = (from: TaxFactRow[][], test: (row: TaxFactRow, fact: FactInput) => boolean) =>
    from.filter((form) => form.some((row) => given.some((fact) => test(row, fact))));

  const ofCompany = pick(forms, (row, { value }) => isOwn(row) || isOneCompany(row.value, value));
  const maybeSame = document.isOneOfAKind
    ? ofCompany
    : pick(ofCompany, (row, fact) =>
        valuesOf(row).some((value) => !areTwo(value, fact.value, hasOneId(row, fact))),
      );
  const ownerIsOpen = ({ value }: TaxFactRow) =>
    document.eachSpouse === true && saysWhose(given) && !saysWhose([{ value }]);
  const again = readAgain(
    found,
    maybeSame.flat().filter((row) => !ownerIsOpen(row)),
  );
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
  const entries = document.eachIsAForm ? given.map((fact) => [fact]) : [given];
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

/* The row that took this very form off the return. */
const takenBackBy = ({ rows, document }: Search, [form]: FactInput[]): TaxFactRow | undefined =>
  newestFacts(rows)
    .filter(({ value }) => isTakenBack(value))
    .find(({ key }) =>
      rows.some(
        (each) =>
          each.key === key &&
          isObject(each.value) &&
          (isOneCompany(each.value, form.value) || isAt(document, form.key, key)) &&
          isSame(each.value, form.value),
      ),
    );

/* Where the document goes: the keys that hold it already, the key of the form it corrects, or a free id. */
export async function placeDocument(
  ctx: IngestCtx,
  input: FormInput,
  document: IngestedDocument,
): Promise<PlacedDocument> {
  const found = await search(ctx, input, document);
  if (input.corrects) return replaceForm(found, input.corrects);

  const number = document.keyOf && input.anotherForm;
  const asPrinted = placeEach(found, placeForm);
  const places = number ? placeEach(found, answered(asPrinted, number)) : asPrinted;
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
  const [gone] = number ? [] : added.flatMap(({ facts }) => takenBackBy(found, facts) ?? []);
  if (gone) throw questionAboutTakenBack(document, gone, nextNumber(found));
  /* One that prints only what changed is no form by itself. */
  if (added.length > 0 && document.changes?.alone) throw document.changes.alone;

  const facts = placed.flatMap((place) => place.facts);
  const repeated = placed.flatMap((place) => (place.kind === "again" ? [place.facts[0].key] : []));
  if (repeated.length === 0) return { facts };
  return {
    facts,
    repeated: added.length === 0,
    note: `Already recorded under ${repeated.join(", ")} with the same amounts, so it counts once. ${howToAdd(document, nextNumber(found), " with the same amounts")}`,
  };
}
