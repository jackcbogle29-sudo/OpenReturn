import type { TaxFactRow } from "@openreturn/engine/facts";
import { z } from "zod";
import { inTurn } from "../../db/inTurn";
import { listFacts, listFactsByKeys, recordFacts } from "../../db/taxFacts";
import {
  amountsIn,
  areTwo,
  differences,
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
import {
  factRow,
  idFor,
  IngestQuestion,
  ownNumber,
  type FactInput,
  type IngestCtx,
} from "./ingestShared";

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
  /* True when each spouse can have a form with the same amounts: one that says whose it is can be next to one that does not. */
  eachSpouse?: boolean;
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
  alongside?: (form: FactInput) => FactInput[] | Promise<FactInput[]>;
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
interface Search {
  document: IngestedDocument;
  /* The facts of the call. */
  given: FactInput[];
  /* Every row of its kind, the newest first. */
  rows: TaxFactRow[];
  /* The rows that count, by form: a form of more than one fact has more than one. */
  forms: TaxFactRow[][];
  /* The rows that took a form of its kind off the return. */
  takenBack: TaxFactRow[];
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
  const newest = rows.filter(
    (row, index) => rows.findIndex((each) => each.key === row.key) === index,
  );
  const onFile = newest
    .filter(({ value }) => !isBlank(value) && !isTakenBack(value))
    .sort((one, other) => placeOf(one) - placeOf(other));
  const formOf = ({ key, value }: TaxFactRow): unknown => {
    if (document.onlyOne) return document.name;
    return document.isRecord ? (value as Fields).record : key;
  };
  const forms = [...new Set(onFile.map(formOf))].map((form) =>
    onFile.filter((row) => formOf(row) === form),
  );
  const takenBack = newest.filter(({ value }) => isTakenBack(value));
  return { document, given, rows, forms, takenBack };
}

/* The facts under their id with a number: "acme-2". The return holds one form of a kind with no ids. */
function numbered({ document: { keyOf }, given }: Search, number: number): FactInput[] {
  if (keyOf === undefined) return given;
  return given.map((fact) => ({ ...fact, key: keyOf(`${idIn(fact.key, keyOf)}-${number}`) }));
}

const isFree = ({ forms }: Search, facts: FactInput[]): boolean =>
  forms.flat().every((row) => facts.every((fact) => fact.key !== row.key));

function nextNumber(found: Search): number {
  let number = 2;
  while (!isFree(found, numbered(found, number))) number += 1;
  return number;
}

const howToAdd = (found: Search, form: string): string =>
  found.document.onlyOne ??
  `If it is another form${form}, call again with anotherForm: ${nextNumber(found)}.`;

/* What the fact holds once it has replaced the row. */
const valueOver = ({ document }: Search, fact: FactInput, row: TaxFactRow): unknown =>
  document.changes?.over(row.value as Fields, fact.value as Fields) ?? fact.value;

/* "box1", "box2": the fields that differ. Names only: a value can hold an SSN. */
function whatDiffers(found: Search, form: TaxFactRow[]): string[] {
  const { document, given } = found;
  const fields = form.flatMap((row, index) => {
    const byKey = given.find((fact) => fact.key === row.key);
    const fact = byKey ?? (document.onlyOne ? undefined : given[index]);
    if (fact === undefined) return [];
    const value = valueOver(found, fact, row);
    if (isObject(row.value) && isObject(value)) return differences(row.value, value);
    return isSame(row.value, value) ? [] : [row.key.split(".").at(-1)!];
  });
  if (document.isRecord && form.length !== given.length) fields.push("rows");
  return [...new Set(fields)].filter((field) => !/^(corrected|amendedK1)$/.test(field));
}

/* A form that goes in under these keys. The rows of a record know each other by the first key. */
const formAt = ({ document }: Search, facts: FactInput[]): FactInput[] =>
  document.isRecord
    ? facts.map((fact) => ({
        ...fact,
        value: { ...(fact.value as Fields), record: facts[0].key },
      }))
    : facts;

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
  const note = `Replaced the form recorded under ${key}. Different: ${whatDiffers(found, form).join(", ") || "nothing"}.`;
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

/* The document as a new form. One that prints only what changed is none by itself. */
function addForm(found: Search, facts: FactInput[]): PlacedDocument {
  if (found.document.changes?.alone) throw found.document.changes.alone;
  return { facts: formAt(found, facts) };
}

/*
 * The document where the rows hold it already: one row for each fact, for a
 * record of two equal bonds has both. What was recorded stays, and a box that
 * it left blank is filled in.
 */
function repeatForm(found: Search, rows: TaxFactRow[]): PlacedDocument | undefined {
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
  if (isCorrection && form.length > facts.length) return undefined;
  const note = `Already recorded under ${again[0].key} with the same amounts, so it counts once. ${howToAdd(found, " with the same amounts")}`;
  return { facts: again, repeated: true, note };
}

/* "box2a" is "box 2a", "accountNumber" is "account number". */
const inWords = (field: string): string => field.replace(/_?([A-Z]|\d+)|_/g, " $1").toLowerCase();

const DOLLARS = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

/* How a person knows a form: "$61,000.00, marked CORRECTED". */
function looksOf(values: unknown[]): string {
  const [amount] = values.flatMap(amountsIn);
  const mark = values.some(isMarkedCorrected) ? ", marked CORRECTED" : "";
  return `${amount === undefined ? "no amount" : DOLLARS.format(amount)}${mark}`;
}

function recordedForms(found: Search, forms: TaxFactRow[][]) {
  return forms
    .map((form) => ({
      key: form[0].key,
      /* A bond's note ends in its row. */
      source: (form[0].sourceNote ?? form[0].key).replace(/, row \d+\)$/, ")"),
      looks: looksOf(form.map((row) => row.value)),
      differs: whatDiffers(found, form),
    }))
    .sort((one, other) => one.differs.length - other.differs.length);
}

/* The question, for Cade and for a person: is it one of these forms, or does it correct one? */
function questionAbout(found: Search, forms: TaxFactRow[][]): IngestQuestion {
  const { document, given, rows } = found;
  const looks = looksOf(given.map((fact) => fact.value));
  const recorded = recordedForms(found, forms);
  const keys = recorded.map(({ key }) => key);
  const isOriginal =
    !given.some((fact) => isMarkedCorrected(fact.value)) &&
    rows.some((row) => keys.includes(row.key) && isMarkedCorrected(row.value));
  const eachSpouse =
    document.eachSpouse && saysWhose(given)
      ? "If each spouse got a form, and the one on file is the other spouse's, this is another form"
      : undefined;
  const hints = [
    eachSpouse && `${eachSpouse}.`,
    `Leave it out if it is the same paper${isOriginal ? ", or the one that a corrected form replaced" : ""}.`,
    document.changes?.alone?.question ??
      (document.changes &&
        "Where this one shows nothing, the form that it corrects stays as it is."),
    document.onlyOne,
  ].filter((hint) => hint);
  const list = recorded.map((each) => {
    const differs = each.differs.map(inWords).join(", ") || "nothing";
    return `${each.source} (${each.looks}; different: ${differs})`;
  });
  const anotherForm = { label: "It is another form", input: { anotherForm: ownNumber() } };
  const otherAnswers = document.changes?.alone?.answers ?? (document.onlyOne ? [] : [anotherForm]);
  return new IngestQuestion(
    [
      `${document.name}: a form like it is already recorded. Nothing was recorded. On file:`,
      ...recorded.map(
        ({ key, source, looks: looksLike, differs }) =>
          `- ${key} (${source}; ${looksLike}). Different: ${differs.join(", ") || "nothing"}.`,
      ),
      ...(eachSpouse ? [`${eachSpouse}: call again with anotherForm: ${nextNumber(found)}.`] : []),
      `If this is one of these read again, or the original of a corrected one, leave it out. If it corrects or completes one, call again with that one's key: corrects: "${keys[0]}". ${howToAdd(found, "")} If you cannot tell, ask the user.`,
    ].join("\n"),
    `This form (${looks}) is like ${list.length === 1 ? "one" : list.length} on the return: ${[`${list.join("; ")}.`, ...hints].join(" ")}`,
    [
      ...recorded.map((each) => ({
        label:
          recorded.length === 1
            ? "It corrects that one"
            : `It corrects this one: ${each.source} (${each.looks})`,
        input: { corrects: each.key },
      })),
      ...otherAnswers,
    ],
  );
}

/*
 * The document as a new form with no `anotherForm`. When this very form was taken
 * off the return, that is a question too.
 */
function addUnlessTakenBack(found: Search, facts: FactInput[]): PlacedDocument {
  const { document, rows, takenBack } = found;
  const [{ value }] = facts;
  const isThisForm = (row: TaxFactRow) =>
    isObject(row.value) && isOneCompany(row.value, value) && isSame(row.value, value);
  const gone = takenBack.find(({ key }) => rows.some((row) => row.key === key && isThisForm(row)));
  if (gone === undefined) return addForm(found, facts);
  const why = `was recorded and then taken off the return (${gone.sourceNote ?? "no source note"})`;
  throw new IngestQuestion(
    `${document.name}: this form ${why}. Nothing was recorded. Leave it out, unless the user says that it belongs on the return after all: then call again with anotherForm: ${nextNumber(found)}.`,
    `This form ${why}.`,
    [{ label: "Put it back", input: { anotherForm: ownNumber() } }],
  );
}

/* Where the form goes: the key of the form it corrects, the keys that hold it already, or a free id. */
async function placeDocument(
  ctx: IngestCtx,
  input: FormInput,
  document: IngestedDocument,
): Promise<PlacedDocument> {
  const found = await search(ctx, input, document);
  const { given, rows, forms } = found;
  const { keyOf } = document;
  if (input.corrects) return replaceForm(found, input.corrects);

  if (input.anotherForm && keyOf) {
    const facts = numbered(found, input.anotherForm);
    if (isFree(found, facts)) return addForm(found, facts);
    /* The same call again, or a number that another form has. */
    const again = repeatForm(
      found,
      forms.flat().filter((row) => facts.some((fact) => fact.key === row.key)),
    );
    if (again) return again;
    throw questionAbout(found, forms);
  }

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
  const ownerIsOpen = ({ value }: TaxFactRow) =>
    document.eachSpouse === true && saysWhose(given) && !saysWhose([{ value }]);
  const again = repeatForm(
    found,
    maybeSame.flat().filter((row) => !ownerIsOpen(row)),
  );
  /* With another form under its own id, it can be a correction that made the two alike. */
  if (again && (again.facts.some(isOwn) || !maybeSame.flat().some(isOwn))) return again;

  /* A correction can change what tells two forms apart, and the form it corrected can be missing. */
  const canCorrect = (row: TaxFactRow, fact: FactInput) =>
    (isMarkedCorrected(fact.value) || valuesOf(row).every(isMarkedCorrected)) &&
    valuesOf(row).some((value) => !isOfAnother(value, valueOver(found, fact, row)));
  const alike = pick(
    ofCompany,
    (row, fact) => maybeSame.flat().includes(row) || canCorrect(row, fact),
  );
  if (alike.length > 0) throw questionAbout(found, alike);
  return addUnlessTakenBack(
    found,
    isFree(found, given) ? given : numbered(found, nextNumber(found)),
  );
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
  return inTurn(async () => {
    const placed = await placeDocument(ctx, input, document);
    const given = (await document.alongside?.(placed.facts[0])) ?? [];
    const alongside = placed.repeated ? await stillHeld(ctx, given) : given;
    const rows = [...placed.facts, ...alongside].map((fact) => factRow(ctx, fact));
    await recordFacts(ctx.scope, rows);
    const factKeys = placed.facts.filter((fact) => fact.value !== null).map((fact) => fact.key);
    return { factKey: factKeys[0], factKeys, note: placed.note, factsWritten: rows.length };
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
