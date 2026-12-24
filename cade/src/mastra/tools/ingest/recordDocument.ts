import type { TaxFactRow } from "@openreturn/engine/facts";
import { z } from "zod";
import { listFacts, listFactsByKeys, recordPlannedFacts } from "../../db/taxFacts";
import { factRow, idFor, slugify, type FactInput, type IngestCtx } from "./ingestShared";

/*
 * The one place an ingest tool writes a document. A document's fact key comes
 * from what the form prints (the company, a date), and two real forms can print
 * the same: both spouses' W-2s from one employer, two accounts at one bank. The
 * newest fact of a key wins, so a plain write would drop the first form with no
 * word. Code cannot tell a second form from a correction of the first, so a
 * recorded form with other values is never replaced unless the call says so.
 */

export const correctsField = {
  corrects: z
    .boolean()
    .optional()
    .describe(
      "True only when this call corrects or completes the same form recorded before (a W-2c, a form marked CORRECTED, an amended K-1, an answer that came later): it then replaces that one. Leave it out for a first form and for another form from the same company.",
    ),
};

/* For a tool whose key had no id of its own to vary. */
export const formIdField = {
  formId: z
    .string()
    .optional()
    .describe(
      "Leave it out for the first form. For another form that the tool says is already recorded: a short id, such as '2'. Pass it again, with corrects: true, to correct that form.",
    ),
};

export const withFormId = (id: string, formId: string | undefined): string =>
  formId === undefined ? id : slugify(`${id}-${formId}`);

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
    "Answers that did not count this form. They are taken back, and `pendingFacts` lists them: ask each again, about all the forms on file. For a child's form it names a field of `record-child-investment-answers`, about all the child's forms.",
  );

/* The ifAnother of a tool whose id is the account's (statementFields). */
export const NEW_ACCOUNT_SLUG =
  "call again with a new accountSlug, and use it for every form of that account";

export interface IngestedDocument {
  /* The document as a message names it: "Form 1098-E from Loan Servicer". */
  name: string;
  facts: FactInput[];
  /* True when each fact is a form of its own: the bonds of one call of ingest-1099-oid. */
  eachIsAForm?: boolean;
  /* What to do when it is another form, after "If it is another form, ": "call again with a new formId". */
  ifAnother: string;
  corrects?: boolean;
  /* Facts that go in only with the document, over what they held: the identity facts of a W-2. */
  alongside?: () => FactInput[] | Promise<FactInput[]>;
  /*
   * The keys of the answers about all the documents of one kind that do not
   * count this new or changed fact; `before` is what its key held.
   */
  answersAbout?: (fact: FactInput, before: unknown) => string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/* One text for one value: no undefined fields, as the database gives it back, and the others in one order. */
const textOf = (value: unknown): string =>
  JSON.stringify(value ?? null, (_, each: unknown) =>
    isRecord(each) ? Object.fromEntries(Object.entries(each).sort()) : each,
  );

const sameValue = (left: unknown, right: unknown): boolean => textOf(left) === textOf(right);

/* "box1, box2": the fields that differ. Names only: a value can hold an SSN. */
function differencesOf(document: IngestedDocument, recorded: TaxFactRow): string {
  const given = document.facts.find((fact) => fact.key === recorded.key)?.value;
  if (!isRecord(recorded.value) || !isRecord(given)) return "the value";
  const old = recorded.value;
  const fields = [...new Set([...Object.keys(old), ...Object.keys(given)])];
  return fields.filter((field) => !sameValue(old[field], given[field])).join(", ");
}

const nothingToCorrect = (document: IngestedDocument): Error =>
  new Error(
    `${document.name}: corrects is true, but nothing is recorded under ${document.facts[0].key}. Nothing was recorded. If the form is recorded under another key (list-tax-facts shows them), pass the id in that key. If it was never recorded, call again without corrects.`,
  );

function wouldReplace(document: IngestedDocument, recorded: TaxFactRow[]): Error {
  const held = recorded.map(
    (row) =>
      `${row.key} already holds other values (${row.sourceNote ?? "no source note"}). Different: ${differencesOf(document, row)}.`,
  );
  return new Error(
    `${document.name}: ${held.join(" ")} Nothing was recorded. If this is the same form, corrected or completed, call again with corrects: true. If it is another form, ${document.ifAnother}. If you cannot tell, ask the user.`,
  );
}

/*
 * A form whose key holds other values can still be on file: under another id
 * (the second account at a bank), or replaced since by its correction. A second
 * read of it must not count twice, or undo the correction.
 */
async function throwIfOnFile(
  ctx: IngestCtx,
  document: IngestedDocument,
  { category, key, value }: FactInput,
): Promise<void> {
  const rows = await listFacts(ctx.scope, { taxYear: ctx.year, category, limit: null });
  const same = rows.find((row) => sameValue(row.value, value));
  if (same === undefined) return;
  const latest = rows.find((row) => row.key === same.key);
  const form = document.eachIsAForm ? `the form for ${key}` : "this form";
  const found =
    latest === same
      ? `${form} is already recorded under ${same.key}`
      : `${same.key} held these values until they were corrected or taken back (${latest?.sourceNote ?? "no source note"})`;
  const leaveOut = document.eachIsAForm
    ? `Leave ${form} out and send the others`
    : `Leave ${form} out`;
  throw new Error(
    `${document.name}: ${found}. Nothing was recorded. ${leaveOut}, unless it corrects the form that ${key} holds (call again with corrects: true) or is another form with the same numbers (${document.ifAnother}).`,
  );
}

const sameAgain = (document: IngestedDocument): string =>
  `Already recorded under ${document.facts[0].key} with the same values, so nothing was written. If it is another form with the same numbers, ${document.ifAnother}.`;

function replacedForm(document: IngestedDocument, recorded: TaxFactRow[]): string {
  const replaced = recorded.map((row) => `${row.key}. Different: ${differencesOf(document, row)}.`);
  return `Replaced the form recorded under ${replaced.join(" Also ")} If that was another form, record that one again with corrects: true, then this one under its own id, if the tool takes one.`;
}

const holds = (recorded: TaxFactRow[], fact: FactInput): boolean =>
  recorded.some(
    (row) =>
      row.key === fact.key && row.category === fact.category && sameValue(row.value, fact.value),
  );

/* The facts to write and what to tell Cade, or an error that says how to call again. */
function planFor(
  document: IngestedDocument,
  recorded: TaxFactRow[],
): { changed: FactInput[]; note?: string } {
  if (document.corrects && recorded.length === 0) throw nothingToCorrect(document);
  const changed = document.facts.filter((fact) => !holds(recorded, fact));
  if (changed.length === 0) return { changed, note: sameAgain(document) };
  const replaced = recorded.filter((row) =>
    changed.some((fact) => fact.key === row.key && !sameValue(row.value, fact.value)),
  );
  if (replaced.length === 0) return { changed };
  if (!document.corrects) throw wouldReplace(document, replaced);
  return { changed, note: replacedForm(document, replaced) };
}

/*
 * The answers that do not count the document, taken back: each is recorded as
 * null, so its key is pending again and the return waits for it. A false "as
 * printed" (interest.oid_as_printed) stands, because each bond then has a
 * question of its own.
 */
async function answersTakenBack(
  ctx: IngestCtx,
  { name, answersAbout }: IngestedDocument,
  changed: FactInput[],
  recorded: TaxFactRow[],
): Promise<FactInput[]> {
  const valueOf = (key: string) => recorded.find((row) => row.key === key)?.value;
  const keys = changed.flatMap((fact) => answersAbout?.(fact, valueOf(fact.key)) ?? []);
  const given = await listFactsByKeys(ctx.scope, ctx.year, [...new Set(keys)]);
  const sourceNote = `Taken back: ${name} came in or changed after it`;
  return given
    .filter((row) => row.value !== null && row.value !== false)
    .map(({ category, key }) => ({ category, key, value: null, sourceNote }));
}

/* Records the document with every fact of it, or throws with nothing written. */
export async function recordDocument(
  ctx: IngestCtx,
  document: IngestedDocument,
): Promise<{ note?: string; factsWritten: number; askAgain?: string[] }> {
  const keys = document.facts.map((fact) => fact.key);
  const { facts, note, askAgain } = await recordPlannedFacts(ctx.scope, async () => {
    const recorded = await listFactsByKeys(ctx.scope, ctx.year, keys);
    const forms = document.eachIsAForm ? document.facts : document.facts.slice(0, 1);
    for (const form of document.corrects ? [] : forms) {
      const isHeld = recorded.some((row) => row.key === form.key) && !holds(recorded, form);
      if (isHeld) await throwIfOnFile(ctx, document, form);
    }
    const plan = planFor(document, recorded);
    const alongside = plan.changed.length > 0 ? ((await document.alongside?.()) ?? []) : [];
    const takenBack = await answersTakenBack(ctx, document, plan.changed, recorded);
    const rows = [...plan.changed, ...alongside, ...takenBack].map((fact) => factRow(ctx, fact));
    return { facts: rows, note: plan.note, askAgain: takenBack.map((fact) => fact.key) };
  });
  return { note, factsWritten: facts.length, ...(askAgain.length > 0 && { askAgain }) };
}

type Owner = "taxpayer" | "spouse";

interface OwnedForm {
  owner?: Owner;
  employee?: { ssn?: string };
}

const isW2 = (form: OwnedForm): boolean => "employerEin" in form;

/* An employee's copy can print the last four digits alone. */
const lastDigitsOf = (ssn: string): string => ssn.replace(/\D/g, "").slice(-4);

/*
 * By the SSN when both print one (a W-2), else by the owner. A form with no owner can be either
 * spouse's. Every box equal is one form read twice: the call then has to say that it is not.
 */
function canBeOnePersons(recorded: OwnedForm, form: OwnedForm): boolean {
  const { owner, employee } = form;
  if (isW2(form) && sameValue({ ...recorded, owner, employee }, form)) return true;
  const [recordedSsn, ssn] = [recorded.employee?.ssn, form.employee?.ssn];
  if (recordedSsn && ssn) return lastDigitsOf(recordedSsn) === lastDigitsOf(ssn);
  return !recorded.owner || !form.owner || recorded.owner === form.owner;
}

/*
 * The default id of a form with an owner. The spouse's starts with "spouse-",
 * so both spouses' forms from one company are kept. But a form that can be the
 * same person's keeps the id it was recorded under, whoever it was read as
 * then: a second copy under the other id would count twice.
 */
export async function defaultIdOf(
  ctx: IngestCtx,
  form: OwnedForm,
  id: string,
  keyOf: (id: string) => string,
): Promise<string> {
  const ids = form.owner === "spouse" ? [`spouse-${id}`, id] : [id, `spouse-${id}`];
  const recorded = (await listFactsByKeys(ctx.scope, ctx.year, ids.map(keyOf)))
    .filter((row) => canBeOnePersons(row.value as OwnedForm, form))
    .map((row) => row.key);
  return ids.find((each) => recorded.includes(keyOf(each))) ?? ids[0];
}

/*
 * For a form whose fact holds no owner: the other spouse's key when it
 * holds these very values. The form was then read before Cade knew whose it was.
 */
export async function ownersKeyOf(
  ctx: IngestCtx,
  [own, other]: string[],
  value: object,
): Promise<string> {
  const [held, both] = await listFactsByKeys(ctx.scope, ctx.year, [own, other]);
  return !both && held?.key === other && sameValue(held.value, value) ? other : own;
}

export const ownerFirst = (owner: Owner): Owner[] =>
  owner === "spouse" ? ["spouse", "taxpayer"] : ["taxpayer", "spouse"];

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
