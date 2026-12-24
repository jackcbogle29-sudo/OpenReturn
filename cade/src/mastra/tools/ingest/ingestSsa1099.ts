import { createTool } from "@mastra/core/tools";
import {
  isSocialSecurityFactKey,
  makeSocialSecurityFactKey,
  type SocialSecurityFactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import type { IngestCtx } from "./ingestShared";
import { correctsField, noteField, recordDocument } from "./recordDocument";

/* One fact per beneficiary: the spouse's SSA-1099 must not replace the taxpayer's. */
export const ssaSlug = (owner?: "taxpayer" | "spouse"): string =>
  owner === "spouse" ? "ssa-spouse" : "ssa";

export const ingestSsa1099 = createTool({
  id: "ingest-ssa-1099",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Ingest one Form SSA-1099. Not for Form RRB-1099 (railroad retirement), which is not supported. Call ONCE per form. Writes one fact under category 'retirement'. On a joint return, set owner from the beneficiary's name: each spouse's form is its own fact. If the filing status is married filing separately, also ask whether the user lived apart from their spouse for all of 2025.",
  inputSchema: z.object({
    year: z.number().int(),
    owner: z
      .enum(["taxpayer", "spouse"])
      .optional()
      .describe("Whose benefits: the beneficiary named on the form. Pass it on a joint return."),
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
    const value: SocialSecurityFactValue = {
      payerName: "Social Security Administration",
      box3: input.box3,
      box4: input.box4,
      box5: input.box5,
      box6: input.box6,
    };
    const { factKey, note } = await recordDocument(ctx, input, {
      name: "Form SSA-1099",
      facts: [
        { category: "retirement", key: makeSocialSecurityFactKey(ssaSlug(input.owner)), value },
      ],
      keyOf: makeSocialSecurityFactKey,
      isForm: isSocialSecurityFactKey,
    });
    return { factKey, note };
  },
});
