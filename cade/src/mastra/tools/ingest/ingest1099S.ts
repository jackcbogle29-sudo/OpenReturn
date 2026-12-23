import { createTool } from "@mastra/core/tools";
import {
  makeForm1099SFactKey,
  realEstateSaleKeyForForm,
  type Form1099SFactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import { recordIngestFact, slugify } from "./ingestShared";

/*
 * The form for 2026 (Rev. December 2026) numbers its boxes differently: gross
 * proceeds are box 2a, the buyer's real estate tax box 4, property or services
 * box 6 and the foreign person box 7. So each field names its box by the title.
 */
export const form1099SInput = z.object({
  year: z.number().int(),
  filer: z.object({
    name: z.string().describe("The FILER'S name: the company that closed the sale"),
    tin: z.string().optional().describe("The FILER'S TIN"),
  }),
  filerSlug: z
    .string()
    .optional()
    .describe("Stable slug for the filer in the fact key. Defaults to the slugified name."),
  transferor: z
    .enum(["taxpayer", "spouse"])
    .optional()
    .describe(
      "Joint return with a form for each spouse: whose name is in this form's TRANSFEROR'S box. Leave it out when one form came for the couple.",
    ),
  box1: z.iso.date().describe("Date of closing, as YYYY-MM-DD"),
  box2: z
    .number()
    .nonnegative()
    .describe("Gross proceeds (the total). 0 is a value: an exchange can show it"),
  box3: z.string().optional().describe("Address or legal description of the property"),
  box4: z
    .boolean()
    .optional()
    .describe(
      "The box 'Transferor received or will receive property or services as part of the consideration' is checked",
    ),
  box5: z.boolean().optional().describe("The box 'transferor is a foreign person' is checked"),
  box6: z.number().nonnegative().optional().describe("Buyer's part of real estate tax"),
  sourceNote: z.string().default("Form 1099-S ingested via structured payload"),
});

export type Form1099SInput = z.input<typeof form1099SInput>;

/*
 * The closing date and the street name the sale, so a second reading of the
 * form lands on the same key, and the two forms of a couple do not.
 */
export function form1099SFact(input: Form1099SInput): { key: string; value: Form1099SFactValue } {
  const street = slugify(input.box3?.split(",")[0] ?? "") || "property";
  const spousePart = input.transferor === "spouse" ? "-spouse" : "";
  const filerSlug = input.filerSlug || slugify(input.filer.name) || "filer";
  const { box1, box2, box3, box4, box5, box6 } = input;
  return {
    key: makeForm1099SFactKey(filerSlug, `${box1}-${street}${spousePart}`),
    value: {
      filerName: input.filer.name,
      filerTin: input.filer.tin,
      box1,
      box2,
      box3,
      box4,
      box5,
      box6,
    },
  };
}

/* The id of the sale that reports the form: real_estate_sale.<id> (record-real-estate-sale). */
export const saleIdOfForm = (formKey: string): string =>
  realEstateSaleKeyForForm(formKey).split(".")[1] ?? "";

export const ingest1099S = createTool({
  id: "ingest-1099-s",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Ingest one Form 1099-S (Proceeds From Real Estate Transactions), from the title or escrow company, attorney or lender that closed a sale. Call ONCE per form. Writes one fact under category 'other'. Copy the boxes as printed, by their titles: the box numbers differ between revisions of the form. The form does not say what the property was, what it cost or whether the gain is taxed: record-real-estate-sale records that, with the factKey and the saleId this call returns.",
  inputSchema: form1099SInput,
  outputSchema: z.object({ factKey: z.string(), saleId: z.string() }),
  execute: async (input, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const { year, sourceNote } = input;
    if (!input.box1.startsWith(`${year}-`)) {
      throw new Error(
        `The closing date is ${input.box1}, so this sale goes on that year's return, not on the ${year} return. Nothing was recorded.`,
      );
    }
    const { key, value } = form1099SFact(input);
    await recordIngestFact({ scope, userId, filingId, year, sourceNote }, "other", key, value);
    return { factKey: key, saleId: saleIdOfForm(key) };
  },
});
