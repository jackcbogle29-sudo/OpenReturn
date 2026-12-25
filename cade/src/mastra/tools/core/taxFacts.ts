import { createTool } from "@mastra/core/tools";
import { changesK1Input, ssnOf } from "@openreturn/engine";
import {
  isAttachmentFactKey,
  isEstimatedTaxPaymentFactKey,
  isForm1099SFactKey,
  isK1FactKey,
  isOidFigure,
  isTaxableOid,
  isTaxableOidKey,
  printedOid,
  type OidBoxes,
} from "@openreturn/engine/facts";
import { z } from "zod";
import type { Scope } from "../../db/appDb";
import {
  listFacts,
  listFactsByKeys,
  listOpenQuestions,
  recordPlannedFacts,
  resolveQuestion,
} from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { factRow } from "../ingest/ingestShared";
import { k1AnswersTakenBack } from "../ingest/recordedK1";
import { paymentConflicts, paymentRefusal } from "./estimatedTaxFacts";
import { requireUserContext } from "./userContext";

export const CATEGORIES = [
  "preferences",
  "identity",
  "filing_status",
  "dependents",
  "wages",
  "self_employment",
  "k1",
  "investment_income",
  "capital_gains",
  "rental",
  "retirement",
  "hsa",
  "household_employment",
  "home_energy",
  "charitable",
  "mortgage",
  "state_local_tax",
  "medical",
  "health_coverage",
  "education",
  "estimated_payments",
  "crypto",
  "foreign",
  "trust_estate",
  "use_tax",
  "prior_year_return",
  "other",
] as const;

/* Few enough facts per call that each call traces back to one user message. */
export const MAX_FACTS_PER_CALL = 5;

const factInput = z.object({
  category: z.enum(CATEGORIES).describe("Fact category bucket"),
  key: z.string().describe("Fact key, e.g. 'identity.occupation' or 'use_tax.owed_amount'"),
  value: z
    .any()
    .describe("The value — number, string, or object. Numbers should be in dollars unless noted."),
  corrects: z
    .boolean()
    .optional()
    .describe(
      "Only for an estimated_tax.payment.<slug> already recorded: true when this is that payment, corrected or with its day added. It then replaces what the key holds.",
    ),
  sourceNote: z.string().describe("Where this came from — document, statement, or conversation"),
});

/*
 * The facts that hold a Social Security number. The engine cannot compute a
 * return from one that is not 9 digits, so the tool refuses it here, where
 * Cade sees the error and can ask again.
 */
const SSN_KEYS = new Set([
  "identity.ssn",
  "identity.spouse.ssn",
  "adjustments.alimony_recipient_ssn",
]);

const isBadSsnFact = (fact: z.infer<typeof factInput>) =>
  SSN_KEYS.has(fact.key) && ssnOf(String(fact.value)) === undefined;

function throwIfRefused(refusals: readonly string[]): void {
  if (refusals.length > 0) throw new Error(`Nothing was recorded. ${refusals.join(" ")}`);
}

/* A bond's right OID in another shape would stay pending with no reason that Cade can see. */
const oidRefusal = ({ key, value }: z.infer<typeof factInput>): string | undefined =>
  isTaxableOidKey(key) && !isTaxableOid(value)
    ? `${key} takes "as_printed", or { oid, printedOid }: the bond's right OID for the year and the OID its form prints, both numbers.`
    : undefined;

/* The same for a figure given for another OID than the form on file prints (makeTaxableOidKey). */
async function otherPrintedOid(
  scope: Scope,
  year: number,
  { key, value }: z.infer<typeof factInput>,
): Promise<string[]> {
  if (!isTaxableOidKey(key) || !isOidFigure(value)) return [];
  const [form] = await listFactsByKeys(scope, year, [key.slice(0, key.lastIndexOf("."))]);
  const printed = form && printedOid(form.value as OidBoxes);
  if (printed === undefined || printed === value.printedOid) return [];
  return [
    `${key}: the form on file prints an OID of ${printed}, not ${value.printedOid}. printedOid is box 1 or box 8 as printed, with no premium taken off. If the user gave the figure for another printed amount, ask for the new figure.`,
  ];
}

/* What the facts already recorded refuse. */
async function refusalsOnFile(
  scope: Scope,
  year: number,
  facts: z.infer<typeof factInput>[],
): Promise<string[]> {
  const oid = await Promise.all(facts.map((fact) => otherPrintedOid(scope, year, fact)));
  const payments = facts.filter((fact) => isEstimatedTaxPaymentFactKey(fact.key));
  if (payments.length === 0) return oid.flat();
  const recorded = await listFacts(scope, { taxYear: year, limit: null });
  return [...oid.flat(), ...paymentConflicts(payments, recorded)];
}

/*
 * A Form 1099-S or a sale of real estate. Its own tool checks the form, the
 * property and the answers against each other; a fact written here would skip
 * that, and under a wrong key or category the return never reads it.
 */
const realEstateRefusal = ({ key, value }: z.infer<typeof factInput>): string | undefined => {
  const { kind } = (value ?? {}) as { kind?: unknown };
  const isSale =
    isForm1099SFactKey(key) ||
    key.startsWith("real_estate_sale.") ||
    (key.startsWith("business_property_sale.") && (kind === "section_1250" || kind === "land"));
  return isSale
    ? `${key} is a Form 1099-S or a sale of real estate. Load the real-estate-sale skill and use ingest-1099-s, record-real-estate-sale or take-back-real-estate-sale.`
    : undefined;
};

/* A K-1 written or taken off here would leave the answers that count it as they are. */
const k1Refusal = ({ key }: z.infer<typeof factInput>): string | undefined =>
  isK1FactKey(key)
    ? `${key} is a Schedule K-1. Load the schedule-k1 skill: ingest-schedule-k1 records or corrects it, and record-k1-holding with notOnReturn takes it off the return.`
    : undefined;

/* Why no fact like this one is taken, whatever is on file. */
const refusalOf = (fact: z.infer<typeof factInput>): string | undefined =>
  paymentRefusal(fact) ?? oidRefusal(fact) ?? realEstateRefusal(fact) ?? k1Refusal(fact);

function checkFacts(facts: z.infer<typeof factInput>[]) {
  if (facts.length === 0 || facts.length > MAX_FACTS_PER_CALL) {
    throw new Error(
      `record-tax-facts takes 1 to ${MAX_FACTS_PER_CALL} facts; got ${facts.length}. Nothing was recorded. Split the facts into calls of ${MAX_FACTS_PER_CALL} or fewer.`,
    );
  }
  if (new Set(facts.map((fact) => fact.key)).size < facts.length) {
    throw new Error(
      "Two facts in this call have the same key. Nothing was recorded. A key holds one value: add up two amounts of one total, or give each item a key of its own.",
    );
  }
  const badSsnKeys = facts.filter(isBadSsnFact).map((fact) => fact.key);
  if (badSsnKeys.length > 0) {
    throw new Error(
      `${badSsnKeys.join(", ")} must be a Social Security number of 9 digits. Nothing was recorded. Ask the user for the number; never record a placeholder or an example.`,
    );
  }
  /* An attachment's value is a stored document's id: only attach-document finds it, so none is invented. */
  const attachmentFacts = facts.filter((fact) => isAttachmentFactKey(fact.key));
  if (attachmentFacts.length > 0) {
    throw new Error(
      `${attachmentFacts.map((fact) => fact.key).join(", ")} names a document the return must include. Nothing was recorded. Call attach-document with the key after the taxpayer uploads the document; never record it here.`,
    );
  }
  throwIfRefused(facts.flatMap((fact) => refusalOf(fact) ?? []));
}

export const recordTaxFacts = createTool({
  id: "record-tax-facts",
  requestContextSchema: cadeRequestContextSchema,
  description: `Store 1 to ${MAX_FACTS_PER_CALL} confirmed tax facts for the current user/year in one call. Put every fact from the user's message in the same call; split more than ${MAX_FACTS_PER_CALL} facts into several calls. Only record a value the user has explicitly stated or confirmed — never invent or guess. Give each fact a sourceNote describing where the value came from (e.g. 'W-2 Box 1 from Stripe, 2025', 'verbal confirmation during 2026-04-19 intake'). The user is identified automatically via auth — you don't need to track an id.`,
  inputSchema: z.object({
    year: z.number().int().describe("Tax year (e.g. 2025)"),
    // No .max(): the cap is enforced in execute, with an error that says how to split.
    facts: z.array(factInput).describe(`1 to ${MAX_FACTS_PER_CALL} facts`),
  }),
  outputSchema: z.object({
    recorded: z.array(z.object({ key: z.string(), id: z.string() })),
    askAgain: z.array(z.string()).optional(),
  }),
  execute: async (input, context) => {
    const { facts, year } = input;
    checkFacts(facts);
    const { scope, userId, filingId } = await requireUserContext(context);
    const rows = facts.map((fact) => ({
      id: crypto.randomUUID(),
      userId,
      filingId,
      taxYear: year,
      category: fact.category,
      key: fact.key,
      value: fact.value,
      sourceNote: fact.sourceNote,
    }));
    /* Cade can send two calls in one turn, and the second must see the payments of the first. */
    const { askAgain } = await recordPlannedFacts(scope, async () => {
      throwIfRefused(await refusalsOnFile(scope, year, facts));
      if (!rows.some(changesK1Input)) return { facts: rows, askAgain: [] };
      /*
       * A corrected broker basis or California carry can change a K-1
       * total here, too. A replacement confirmed in this call stands.
       */
      const ctx = { scope, userId, filingId, year, sourceNote: undefined };
      const changed = new Set(rows.map(({ key }) => key));
      const withdrawn = await k1AnswersTakenBack(ctx, rows, "A fact used by a K-1 changed.");
      return {
        facts: [
          ...rows,
          ...withdrawn.facts
            .filter(({ key }) => !changed.has(key))
            .map((fact) => factRow(ctx, fact)),
        ],
        askAgain: withdrawn.askAgain.filter((key) => !changed.has(key)),
      };
    });
    return {
      recorded: rows.map(({ key, id }) => ({ key, id })),
      ...(askAgain.length ? { askAgain } : {}),
    };
  },
});

export const listTaxFacts = createTool({
  id: "list-tax-facts",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "List previously recorded tax facts for the current user. Use before asking a question to avoid re-asking something already confirmed, and when preparing a summary.",
  inputSchema: z.object({
    year: z.number().int().optional(),
    category: z.enum(CATEGORIES).optional(),
    limit: z.number().int().min(1).max(500).optional(),
  }),
  outputSchema: z.object({
    facts: z.array(
      z.object({
        id: z.string(),
        userId: z.string(),
        taxYear: z.number(),
        category: z.string(),
        key: z.string(),
        value: z.any(),
        sourceNote: z.string().nullable(),
        createdAt: z.string(),
      }),
    ),
  }),
  execute: async (input, context) => {
    const { scope } = await requireUserContext(context);
    const facts = await listFacts(scope, {
      taxYear: input.year,
      category: input.category,
      limit: input.limit,
    });
    return { facts };
  },
});

export const listOpenQuestionsTool = createTool({
  id: "list-open-questions",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "List unresolved questions/gaps for the current user. Use at the start of a session to pick up where the last one left off, and before generating a summary.",
  inputSchema: z.object({
    status: z.enum(["open", "resolved", "all"]).optional(),
  }),
  outputSchema: z.object({
    questions: z.array(
      z.object({
        id: z.string(),
        userId: z.string(),
        status: z.string(),
        question: z.string(),
        context: z.string().nullable(),
        createdAt: z.string(),
        resolvedAt: z.string().nullable(),
      }),
    ),
  }),
  execute: async (input, ctx) => {
    const { scope } = await requireUserContext(ctx);
    const questions = await listOpenQuestions(scope, input.status ?? "open");
    return { questions };
  },
});

export const resolveOpenQuestion = createTool({
  id: "resolve-open-question",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Mark an open question as resolved once the user has answered it and the fact has been recorded.",
  inputSchema: z.object({
    id: z.string(),
  }),
  outputSchema: z.object({
    resolved: z.boolean(),
  }),
  execute: async (input, ctx) => {
    const { scope } = await requireUserContext(ctx);
    await resolveQuestion(scope, input.id);
    return { resolved: true };
  },
});
