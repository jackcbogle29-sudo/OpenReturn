import { z } from "zod";
import type { Scope } from "../../db/appDb";
import { listFactsByKeys, recordFact } from "../../db/taxFacts";
import { requireUserContext } from "../core/userContext";

export interface IngestCtx {
  scope: Scope;
  userId: string;
  filingId: string;
  year: number;
  sourceNote: string | undefined;
}

export async function recordIngestFact(
  ctx: IngestCtx,
  category: string,
  key: string,
  value: unknown,
): Promise<void> {
  await recordFact(ctx.scope, {
    id: crypto.randomUUID(),
    userId: ctx.userId,
    filingId: ctx.filingId,
    taxYear: ctx.year,
    category,
    key,
    value,
    sourceNote: ctx.sourceNote,
  });
}

/*
 * An answer about all the documents of one kind, given before this one came in
 * or changed, does not count it. The answer is taken back: it is recorded as
 * null, so its key is pending again and the return waits for it. A false "as
 * printed" (interest.oid_as_printed) stands, because each bond then has a
 * question of its own. Returns the keys taken back.
 */
export async function takeBackAnswers(
  ctx: IngestCtx,
  form: string,
  keys: string[],
): Promise<string[]> {
  const given = (await listFactsByKeys(ctx.scope, ctx.year, [...new Set(keys)])).filter(
    (row) => row.value !== null && row.value !== false,
  );
  const note = { ...ctx, sourceNote: `Taken back: a Form ${form} came in or changed after it` };
  for (const row of given) await recordIngestFact(note, row.category, row.key, null);
  return given.map((row) => row.key);
}

export const askAgainField = z
  .array(z.string())
  .optional()
  .describe(
    "Answers that did not count this form. They are taken back, and `pendingFacts` lists them: ask each again, about all the forms on file. For a child's form it names a field of `record-child-investment-answers`, about all the child's forms.",
  );

export const AddressSchema = z.object({
  line1: z.string(),
  line2: z.string().optional(),
  city: z.string(),
  state: z.string(),
  zip: z.string(),
});

export const PayerSchema = z.object({
  name: z.string(),
  tin: z.string().describe("Payer's TIN printed on the form"),
  phone: z.string().optional(),
  address: AddressSchema.optional(),
});

export const slugify = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const statementFields = {
  year: z.number().int(),
  accountSlug: z
    .string()
    .optional()
    .describe(
      "Stable slug for this account in fact keys. Defaults to slugified payer name. Use a single short token like 'apex-individual' or 'fidelity-brokerage'. Pass the same slug in every call for one statement.",
    ),
  payer: PayerSchema,
  accountNumber: z
    .string()
    .optional()
    .describe("The account number as printed. Leave it out when the form prints none."),
  sourceNote: z.string().optional(),
};

interface StatementInput {
  year: number;
  accountSlug?: string;
  payer: { name: string; tin: string };
  sourceNote?: string;
}

export const accountSlugFor = (input: Pick<StatementInput, "accountSlug" | "payer">): string =>
  input.accountSlug || slugify(input.payer.name) || `tin-${input.payer.tin.replace(/-/g, "")}`;

export async function statementContext(
  input: StatementInput,
  toolContext: Parameters<typeof requireUserContext>[0],
  form: string,
): Promise<{ ctx: IngestCtx; slug: string }> {
  const { scope, userId, filingId } = await requireUserContext(toolContext);
  const slug = accountSlugFor(input);
  const sourceNote = input.sourceNote ?? `${form} ingested via structured payload`;
  return { ctx: { scope, userId, filingId, year: input.year, sourceNote }, slug };
}
