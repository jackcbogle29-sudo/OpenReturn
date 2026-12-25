import { createTool } from "@mastra/core/tools";
import {
  isSocialSecurityFactKey,
  makeSocialSecurityFactKey,
  SPOUSE_KEYS,
  type SocialSecurityFactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listDecisions } from "../../db/aiDecisions";
import { listFactsByKeys } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import { IngestQuestion, type IngestCtx } from "./ingestShared";
import { correctsField, noteField, recordDocument } from "./recordDocument";

type Owner = "taxpayer" | "spouse";

const normalized = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();

function matchesName(printed: string, forename: unknown, surname: unknown): boolean {
  if (typeof forename !== "string" || typeof surname !== "string") return false;
  const first = normalized(forename);
  const last = normalized(surname);
  if (first.replace(/\./g, "").length < 2 || !last) return false;
  const full = normalized(printed);
  if (full === first + " " + last) return true;
  if (!full.startsWith(first + " ") || !full.endsWith(" " + last)) return false;
  const middle = full.slice(first.length + 1, -last.length - 1);
  return /^[\p{L}\p{M}'’.-]+$/u.test(middle);
}

/*
 * Pub. 915 (2025), Form SSA-1099 box 1 names the beneficiary. Compare whole
 * names on this return only. An initial or a family name cannot settle it.
 */
async function beneficiary(
  ctx: IngestCtx,
  printed?: string,
  owner?: Owner,
): Promise<Owner | undefined> {
  const [status] = await listDecisions(ctx.scope, {
    taxYear: ctx.year,
    decisionKey: "decisions.scope.filing_status",
    limit: 1,
  });
  if (status?.decision !== "married_filing_jointly") return owner;

  if (printed) {
    const first = "identity.name.first";
    const last = "identity.name.last";
    const rows = await listFactsByKeys(ctx.scope, ctx.year, [
      first,
      last,
      SPOUSE_KEYS.firstName,
      SPOUSE_KEYS.lastName,
    ]);
    const names = new Map(rows.map(({ key, value }) => [key, value]));
    const taxpayer = matchesName(printed, names.get(first), names.get(last));
    const spouse = matchesName(
      printed,
      names.get(SPOUSE_KEYS.firstName),
      names.get(SPOUSE_KEYS.lastName),
    );
    if (taxpayer !== spouse) {
      const found = taxpayer ? "taxpayer" : "spouse";
      if (owner && owner !== found) {
        throw new Error(
          "SSA-1099 box 1 matches the " +
            found +
            ", not the selected owner. Check the name and owner before recording it.",
        );
      }
      return found;
    }
  }

  if (owner) return owner;
  throw new IngestQuestion(
    "SSA-1099 box 1 does not identify exactly one spouse. Ask whose benefits these are and pass owner.",
    "Whose benefits are on this SSA-1099?",
    [
      { label: "The taxpayer's", input: { owner: "taxpayer" } },
      { label: "The spouse's", input: { owner: "spouse" } },
    ],
  );
}

/* One fact per beneficiary: the spouse's SSA-1099 must not replace the taxpayer's. */
export const ssaSlug = (owner?: Owner): string => (owner === "spouse" ? "ssa-spouse" : "ssa");

export const ingestSsa1099 = createTool({
  id: "ingest-ssa-1099",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Ingest one Form SSA-1099. Not for Form RRB-1099 (railroad retirement), which is not supported. Call ONCE per form. Writes one fact under category 'retirement'. Copy box 1 into beneficiaryName, including any middle name or initial. Pass owner only if the taxpayer confirms it. On a joint return, ask whose benefits they are if the name is unclear. If the filing status is married filing separately, also ask whether the user lived apart from their spouse for all of 2025.",
  inputSchema: z.object({
    year: z.number().int(),
    beneficiaryName: z.string().optional().describe("Box 1: the beneficiary’s name as printed."),
    owner: z
      .enum(["taxpayer", "spouse"])
      .optional()
      .describe("Whose benefits, if confirmed by the taxpayer. Do not guess from initials."),
    box3: z.number().optional().describe("Benefits paid in the year"),
    box4: z.number().optional().describe("Benefits repaid to SSA in the year"),
    box5: z.number().describe("Net benefits (box 3 minus box 4)"),
    box6: z.number().optional().describe("Voluntary federal income tax withheld"),
    ...correctsField,
    sourceNote: z.string().default("Form SSA-1099 ingested via structured payload"),
  }),
  outputSchema: z.object({ factKey: z.string(), ...noteField }),
  execute: async (input, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const ctx: IngestCtx = {
      scope,
      userId,
      filingId,
      year: input.year,
      sourceNote: input.sourceNote,
    };
    const owner = await beneficiary(ctx, input.beneficiaryName, input.owner);
    /*
     * A statement can arrive before the filing status. The shared form
     * comparison uses firstName to distinguish people and the full box
     * to ask about close spellings. Neither assigns an owner.
     */
    const box1 = input.beneficiaryName?.trim();
    const firstName = box1?.match(/^([^\s,]+)\s+/)?.[1];
    const value: SocialSecurityFactValue & { box1?: string; firstName?: string } = {
      box1,
      firstName,
      payerName: "Social Security Administration",
      box3: input.box3,
      box4: input.box4,
      box5: input.box5,
      box6: input.box6,
    };
    const { factKey, note } = await recordDocument(
      ctx,
      { ...input, owner },
      {
        name: "Form SSA-1099",
        facts: [{ category: "retirement", key: makeSocialSecurityFactKey(ssaSlug(owner)), value }],
        keyOf: makeSocialSecurityFactKey,
        isForm: isSocialSecurityFactKey,
      },
    );
    return { factKey, note };
  },
});
