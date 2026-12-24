import { z } from "zod";
import { listFactsByKeys, recordPlannedFacts } from "../../db/taxFacts";
import { isSame } from "./compareForms";
import { factRow, idFor, type FactInput, type IngestCtx } from "./ingestShared";
import {
  placeDocument,
  type FormInput,
  type IngestedDocument,
  type TakenBack,
} from "./placeDocument";

export { idIn, type FormInput, type IngestedDocument, type TakenBack } from "./placeDocument";

/* The one place an ingest tool writes a document: under the keys that placeDocument finds for it. */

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
    "Answers from before this change that did not count it. They are taken back: ask each one that `pendingFacts` lists, or `openQuestions` for a K-1, again, about all the forms on file. For a child's form it names a field of `record-child-investment-answers`, about all the child's forms.",
  );

/* A call's fields without the answers, for a tool whose fact holds the rest of them. */
export function withoutAnswers<Input extends FormInput>(
  input: Input,
): Omit<Input, "corrected" | "corrects" | "anotherForm"> {
  const { corrected: _corrected, corrects: _corrects, anotherForm: _another, ...rest } = input;
  return rest;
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
    .filter((row) => row.value !== null && row.value !== false)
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
  const { facts, factKeys, note, askAgain } = await recordPlannedFacts(ctx.scope, async () => {
    const placed = await placeDocument(ctx, input, document);
    const given = (await document.alongside?.(placed.facts)) ?? [];
    const alongside = placed.repeated ? await stillHeld(ctx, given) : given;
    const forms = [...placed.facts, ...(placed.emptied ?? [])];
    const takenBack = (await document.takesBack?.(forms)) ?? { facts: [], askAgain: [] };
    return {
      facts: [...forms, ...alongside, ...takenBack.facts].map((fact) => factRow(ctx, fact)),
      factKeys: placed.facts.map((fact) => fact.key),
      note: placed.note,
      askAgain: takenBack.askAgain,
    };
  });
  return {
    factKey: factKeys[0],
    factKeys,
    note,
    factsWritten: facts.length,
    ...(askAgain.length > 0 && { askAgain }),
  };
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
