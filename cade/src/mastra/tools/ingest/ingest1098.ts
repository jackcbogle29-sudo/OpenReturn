import { createTool } from "@mastra/core/tools";
import { MORTGAGE_KEYS } from "@openreturn/engine/facts";
import { z } from "zod";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import type { FactInput, IngestCtx } from "./ingestShared";
import { correctsField, noteField, recordDocument } from "./recordDocument";

/* Schedule A line 8a: "home mortgage interest and points reported to you on Form 1098" (boxes 1 and 6). */
export const form1098Line8a = (box1: number, box6?: number): number => box1 + (box6 ?? 0);

/* Line 8a, and boxes 2 and 3 when the form prints them. */
function form1098Facts(boxes: {
  box1: number;
  box2?: number;
  box3?: string;
  box6?: number;
}): FactInput[] {
  return [
    { key: MORTGAGE_KEYS.interestForm1098, value: form1098Line8a(boxes.box1, boxes.box6) },
    { key: MORTGAGE_KEYS.outstandingPrincipalForm1098, value: boxes.box2 },
    { key: MORTGAGE_KEYS.originationDateForm1098, value: boxes.box3 },
  ]
    .filter(({ value }) => value !== undefined)
    .map((fact) => ({ category: "mortgage", ...fact }));
}

export const ingest1098 = createTool({
  id: "ingest-1098",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Ingest one Form 1098 (Mortgage Interest Statement) from a lender. Call ONCE per form; a second mortgage is not supported yet (say so). Writes up to three facts under category 'mortgage': box 1 plus box 6 (interest and points, Schedule A line 8a), box 2 (outstanding principal, for the $750,000 acquisition-debt limit) and box 3 (origination date). When box 2 is blank, leave it out and ask the user how much they owed on the loan on January 1, 2025; record the answer as mortgage.outstanding_principal_form_1098. When box 10 shows real estate taxes paid through escrow, ask the user for the real estate taxes they paid and record the answer.",
  inputSchema: z.object({
    year: z.number().int(),
    lenderName: z.string().describe("Recipient/lender's name as printed"),
    box1: z.number().describe("Mortgage interest received from payer(s)/borrower(s)"),
    box2: z.number().optional().describe("Outstanding mortgage principal; blank on some forms"),
    box3: z.string().optional().describe("Mortgage origination date, MM/DD/YYYY"),
    box6: z.number().optional().describe("Points paid on purchase of principal residence"),
    ...correctsField,
    sourceNote: z.string().default("Form 1098 ingested via structured payload"),
  }),
  outputSchema: z.object({ factKey: z.string(), ...noteField }),
  execute: async (input, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const ctx: IngestCtx = {
      scope,
      userId,
      filingId,
      year: input.year,
      sourceNote: `${input.sourceNote} (Form 1098 from ${input.lenderName})`,
    };
    const { note } = await recordDocument(ctx, {
      name: `Form 1098 from ${input.lenderName}`,
      facts: form1098Facts(input),
      ifAnother: "do not record it: tell the user that a second Form 1098 is not supported yet",
      corrects: input.corrects,
      anotherForm: input.anotherForm,
    });
    return { factKey: MORTGAGE_KEYS.interestForm1098, note };
  },
});
