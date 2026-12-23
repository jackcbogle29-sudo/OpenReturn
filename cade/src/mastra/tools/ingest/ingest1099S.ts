import { createTool } from "@mastra/core/tools";
import {
  getForm1099SFacts,
  makeForm1099SFactKey,
  type Form1099SFactValue,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listFacts, newestFacts } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import {
  SPOUSES_FORM,
  saleIdOfForm,
  salesOnReturn,
  streetOf,
  takenBack,
} from "../entities/realEstateSaleIdentity";
import { recordIngestRows, slugify } from "./ingestShared";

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
  correctedCopyOf: z
    .string()
    .optional()
    .describe(
      "The factKey of a recorded form that this one takes the place of: its CORRECTED box is checked, or the first reading was wrong. That form is then off the return",
    ),
  accountNumber: z
    .string()
    .optional()
    .describe(
      "Only after the tool said that a form is already recorded, and this is the form of another property (a second unit or lot): its account or escrow number, or '2' when it prints none",
    ),
  sourceNote: z.string().default("Form 1099-S ingested via structured payload"),
});

export type Form1099SInput = z.input<typeof form1099SInput>;

/*
 * The filer, the closing date and the property's address name the form, so a
 * second reading lands on the same key and the forms of two units do not.
 */
export function form1099SFact(input: Form1099SInput): { key: string; value: Form1099SFactValue } {
  const formId = [
    input.box1,
    streetOf(input.box3 ?? ""),
    ...(input.transferor === "spouse" ? [SPOUSES_FORM] : []),
    slugify(input.accountNumber ?? ""),
  ];
  const filerSlug = slugify(input.filerSlug ?? "") || slugify(input.filer.name) || "filer";
  const { box1, box2, box3, box4, box5, box6 } = input;
  return {
    key: makeForm1099SFactKey(filerSlug, formId.filter((part) => part !== "").join("-")),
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

/*
 * The form's fact and, for a corrected copy, the facts that take the first copy
 * and the sale recorded on it off the return: a rental's sale holds the first
 * copy's price. A form never takes the place of another in silence: a couple's
 * two forms, or two lots with no street, can have one filer, date and address.
 */
export function form1099SRows(input: Form1099SInput, rows: readonly TaxFactRow[]) {
  const { key, value } = form1099SFact(input);
  const { correctedCopyOf } = input;
  const facts = newestFacts(rows);
  const recordedForms = getForm1099SFacts(facts);
  if (correctedCopyOf !== undefined && !recordedForms.has(correctedCopyOf)) {
    throw new Error(
      `No Form 1099-S is recorded as ${correctedCopyOf}: pass the factKey that ingest-1099-s returned for the first copy. Nothing was recorded.`,
    );
  }
  const salesOfFirstCopy =
    correctedCopyOf === undefined
      ? []
      : salesOnReturn(facts).filter(({ forms }) => forms.includes(correctedCopyOf));
  const salesTakenBack = [...new Set(salesOfFirstCopy.map(({ saleId }) => saleId))];
  if (!input.box1.startsWith(`${input.year}-`)) {
    const firstCopy =
      correctedCopyOf === undefined
        ? ""
        : ` The first copy is still on this return: when the user confirms the date, take back ${[...salesTakenBack, correctedCopyOf].join(", then ")} with take-back-real-estate-sale.`;
    throw new Error(
      `The closing date is ${input.box1}, so this sale goes on that year's return, not on the ${input.year} return.${firstCopy} Nothing was recorded.`,
    );
  }
  const recorded = recordedForms.get(key);
  /* A copy that was first read as one more form can still be named as the correction of the first. */
  const isKnownCopy = correctedCopyOf !== undefined && recorded?.box2 === value.box2;
  if (recorded !== undefined && correctedCopyOf !== key && !isKnownCopy) {
    throw new Error(
      `A form of this filer with this closing date and address is already recorded as ${key} (saleId ${saleIdOfForm(key)}), with gross proceeds of ${recorded.box2}. The same paper read again: use that factKey. A corrected copy: pass correctedCopyOf. The other spouse's form: pass transferor "spouse". The form of another property: pass accountNumber. Nothing was recorded.`,
    );
  }
  const category = "other";
  return {
    key,
    salesTakenBack,
    rows: [
      { category, key, value },
      ...(correctedCopyOf !== undefined && correctedCopyOf !== key
        ? [{ category, key: correctedCopyOf, value: { replacedBy: key } }]
        : []),
      ...salesOfFirstCopy.map(takenBack),
    ],
  };
}

export const ingest1099S = createTool({
  id: "ingest-1099-s",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Ingest one Form 1099-S (Proceeds From Real Estate Transactions), from the title or escrow company, attorney or lender that closed a sale. Call ONCE per form. Writes one fact under category 'other'. Copy the boxes as printed, by their titles: the box numbers differ between revisions of the form. The form does not say what the property was, what it cost or whether the gain is taxed: record-real-estate-sale records that, with the factKey this call returns, and the saleId of the sale only when it is already recorded.",
  inputSchema: form1099SInput,
  outputSchema: z.object({
    factKey: z.string(),
    saleId: z.string(),
    salesTakenBack: z
      .array(z.string())
      .describe(
        "A corrected copy: the sales that were recorded on the first copy, now off the return. Record each one again with this factKey",
      ),
  }),
  execute: async (input, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const { year, sourceNote } = input;
    const facts = await listFacts(scope, { taxYear: year, limit: 2000 });
    const { key, salesTakenBack, rows } = form1099SRows(input, facts);
    await recordIngestRows({ scope, userId, filingId, year, sourceNote }, rows);
    return { factKey: key, saleId: saleIdOfForm(key), salesTakenBack };
  },
});
