import { z } from "zod";
import type { Scope } from "../../db/appDb";
import { recordFact, type TaxFact } from "../../db/taxFacts";
import { requireUserContext } from "../core/userContext";

export interface IngestCtx {
  scope: Scope;
  userId: string;
  filingId: string;
  year: number;
  sourceNote: string | undefined;
}

export interface FactInput {
  category: string;
  key: string;
  value: unknown;
  /* Only when it is not the call's own source note. */
  sourceNote?: string;
}

export const factRow = (ctx: IngestCtx, fact: FactInput): TaxFact => ({
  id: crypto.randomUUID(),
  userId: ctx.userId,
  filingId: ctx.filingId,
  taxYear: ctx.year,
  ...fact,
  sourceNote: fact.sourceNote ?? ctx.sourceNote,
});

/* Replaces what the key held: for answers. A document goes through recordDocument. */
export async function recordIngestFact(
  ctx: IngestCtx,
  category: string,
  key: string,
  value: unknown,
): Promise<void> {
  await recordFact(ctx.scope, factRow(ctx, { category, key, value }));
}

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

/*
 * A number that no other form has: for "It is another form". Two equal forms can
 * wait for their answers side by side, so the next free number would be one form's twice.
 */
export const ownNumber = (): number =>
  1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000);

export const slugify = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/* "06/02/25" and "6/2/2025" are one day. Any other text is its slug. */
export const dayOf = (date = ""): string => {
  const match = /^(\d{1,2})\/(\d{1,2})\/(?:20)?(\d{2})$/.exec(date.trim());
  if (!match) return slugify(date);
  const [, month, day, year] = match;
  return `20${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
};

/*
 * What code cannot tell about a document. Nothing is recorded, and the caller
 * answers with the same call plus one of these inputs. The message is for Cade.
 * The desktop records a reading with no Cade: it asks the person the question.
 */
export class IngestQuestion extends Error {
  constructor(
    message: string,
    readonly question: string,
    readonly answers: { label: string; input: Record<string, unknown> }[],
  ) {
    super(message);
  }
}

/*
 * The id a fact key takes: the one Cade passed, else the first default with
 * something in it. The engine finds no form under an id with a dot, so an id
 * with one is cleaned (recordedIdFor has the exception). Any other id stays as
 * passed: a saved fact can hold it.
 */
export function idFor(given: string | undefined, ...defaults: string[]): string {
  const id = given?.includes(".") ? slugify(given) : given;
  return [id, ...defaults].find((each) => each) ?? "";
}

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
  idFor(input.accountSlug, slugify(input.payer.name), `tin-${input.payer.tin.replace(/-/g, "")}`);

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
