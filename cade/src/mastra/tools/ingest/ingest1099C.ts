import { createTool } from "@mastra/core/tools";
import {
  canceledDebtKeyFor1099C,
  isForm1099CFactKey,
  makeForm1099CFactKey,
  type Form1099CFactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listFactsByKeys } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import { isSame } from "./compareForms";
import { slugify, type FactInput, type IngestCtx } from "./ingestShared";
import { correctsField, noteField, recordDocument } from "./recordDocument";

const dollars = z.number().finite().nonnegative();
const form = z.object({
  year: z.number().int(),
  creditorName: z.string().trim().min(1),
  creditorTin: z.string().optional(),
  accountNumber: z
    .string()
    .optional()
    .describe("As printed. It tells two debts at one bank apart."),
  box1: z.string().date().optional().describe("Date of the event, YYYY-MM-DD"),
  box2: dollars.describe("Amount of debt discharged, including any interest in box 3"),
  box3: dollars.optional(),
  box4: z.string().optional().describe("Debt description"),
  box5: z.boolean().optional().describe("Personal liability checkbox. False if unchecked."),
  box6: z.enum(["A", "B", "C", "D", "E", "F", "G", "H"]).optional(),
  box7: dollars.optional().describe("Fair market value of property"),
  ...correctsField,
  sourceNote: z.string().default("Form 1099-C"),
});

/*
 * A changed or newly restored form needs fresh answers. The old share or
 * exclusion may be wrong even when the creditor and account are the same.
 * A repeat keeps the answers. recordDocument chooses the key before this runs.
 */
async function reopen(ctx: IngestCtx, { key, value }: FactInput): Promise<FactInput[]> {
  const answer = canceledDebtKeyFor1099C(key);
  const rows = await listFactsByKeys(ctx.scope, ctx.year, [key, answer]);
  if (!rows.find((row) => row.key === answer)?.value) return [];
  const previous = rows.find((row) => row.key === key)?.value;
  return previous && isSame(previous, value)
    ? []
    : [{ key: answer, category: "other", value: null }];
}

export const ingest1099C = createTool({
  id: "ingest-1099-c",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Read one Form 1099-C as printed. Give the returned factKey to record-canceled-debt for the taxpayer’s answers.",
  inputSchema: form,
  outputSchema: z.object({ factKey: z.string(), ...noteField }),
  execute: async (input, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const { year, sourceNote, accountNumber, corrected, corrects, anotherForm, ...boxes } = input;
    const value: Form1099CFactValue = boxes;
    if ((value.box3 ?? 0) > value.box2)
      throw new Error("Box 3 is part of box 2. Check both amounts.");
    const ctx = { scope, userId, filingId, year, sourceNote };
    const lender = slugify(value.creditorName) || "creditor";
    const keyOf = (id: string) => makeForm1099CFactKey(lender, id);
    const printed = {
      payerName: value.creditorName,
      accountNumber,
      corrected,
      corrects,
      anotherForm,
    };
    const { factKey, note } = await recordDocument(ctx, printed, {
      name: "Form 1099-C from " + value.creditorName,
      facts: [{ key: keyOf("debt"), category: "other", value }],
      keyOf,
      isForm: isForm1099CFactKey,
      alongside: (row) => reopen(ctx, row),
    });
    return { factKey, note };
  },
});
