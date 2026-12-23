import { createTool } from "@mastra/core/tools";
import {
  makeEsppPurchaseFactKey,
  makeEsppSalesFactKey,
  type EsppPurchaseFactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import { keyDateOf } from "./ingest3921";
import { recordIngestFact, slugify } from "./ingestShared";

/* The engine counts holding periods from these dates, so another shape is refused. */
const formDate = z.string().regex(/^\d{1,2}\/\d{1,2}\/\d{4}$/, "MM/DD/YYYY");
const price = z.number().nonnegative();

export const form3922Input = z.object({
  year: z.number().int().describe("The return's tax year, also for a form of an earlier year"),
  employer: z.object({
    name: z.string().describe("The CORPORATION'S name"),
    tin: z.string().optional().describe("The CORPORATION'S federal identification number"),
  }),
  employerSlug: z
    .string()
    .optional()
    .describe(
      "Stable slug for this employer in the fact keys. Defaults to the slugified name. On a joint return where both spouses bought through the same employer's plan, pass a different one for each spouse.",
    ),
  box1: formDate.describe("Date option granted, MM/DD/YYYY"),
  box2: formDate.describe("Date option exercised, MM/DD/YYYY"),
  box3: price.describe("Fair market value per share on grant date, every decimal printed"),
  box4: price.describe("Fair market value per share on exercise date, every decimal printed"),
  box5: price.describe("Exercise price paid per share, every decimal printed"),
  box6: z.number().positive().describe("No. of shares transferred"),
  box7: formDate.optional().describe("Date legal title transferred, MM/DD/YYYY"),
  box8: price
    .optional()
    .describe(
      "Exercise price per share determined as if the option was exercised on the box 1 date. Omit when blank; never pass 0 for a blank.",
    ),
  sourceNote: z.string().default("Form 3922 ingested via structured payload"),
});

export const ingest3922 = createTool({
  id: "ingest-3922",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Ingest one Form 3922 (Transfer of Stock Acquired Through an Employee Stock Purchase Plan Under Section 423(c)). Call ONCE per form: each purchase has its own form. Copy the boxes as printed; do not work out income or basis. The return then asks what happened to the shares: record it with record-espp-sales. A corrected form replaces the first one for the same boxes 1 and 2.",
  inputSchema: form3922Input,
  outputSchema: z.object({
    factKey: z.string().describe("The purchaseKey that record-espp-sales takes"),
    salesKey: z.string().describe("The answer the return now needs"),
  }),
  execute: async (input, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const { year, employer, employerSlug, sourceNote, ...boxes } = input;
    const value: EsppPurchaseFactValue = {
      employerName: employer.name,
      employerTin: employer.tin,
      ...boxes,
    };
    const slug = slugify(employerSlug || employer.name) || "employer";
    const factKey = makeEsppPurchaseFactKey(slug, keyDateOf(boxes.box2), keyDateOf(boxes.box1));
    const ctx = { scope, userId, filingId, year, sourceNote };
    await recordIngestFact(ctx, "other", factKey, value);
    return { factKey, salesKey: makeEsppSalesFactKey(factKey) };
  },
});
