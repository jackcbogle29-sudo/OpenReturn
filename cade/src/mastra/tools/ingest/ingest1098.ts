import { createTool } from "@mastra/core/tools";
import {
  form1098Key,
  form1098s,
  isForm1098Key,
  MORTGAGE_KEYS,
  PRIMARY_1098,
  type Form1098Value,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listFacts, listFactsByKeys } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import { IngestQuestion, slugify, type FactInput, type IngestCtx } from "./ingestShared";
import { correctsField, noteField, recordDocument } from "./recordDocument";

/* Schedule A line 8a for one purchase form, as carried by the existing deduction questions. */
export const form1098Line8a = (box1: number, box6?: number): number => box1 + (box6 ?? 0);

const legacy = MORTGAGE_KEYS.interestForm1098;

/*
 * The three single amounts can still describe a separate older loan. Otherwise
 * a printed box wins over a later amount, so refuse the whole call before any
 * write. A blank box on one statement still takes its ordinary answer.
 */
export async function checkForm1098Answers(
  scope: IngestCtx["scope"],
  year: number,
  facts: readonly { key: string }[],
): Promise<void> {
  const keys = new Set(facts.map((fact) => fact.key));
  const balance = MORTGAGE_KEYS.outstandingPrincipalForm1098;
  const date = MORTGAGE_KEYS.originationDateForm1098;
  if (![legacy, balance, date].some((key) => keys.has(key))) return;
  const rows = await listFacts(scope, { taxYear: year, category: "mortgage", limit: null });
  const stated = new Map(rows.reverse().map((row) => [row.key, row.value]));
  const forms = form1098s(stated);
  if (forms.length === 0 || stated.get(PRIMARY_1098) === legacy) return;
  const [form] = forms;
  const losesBalance =
    keys.has(balance) &&
    (form.box2 !== undefined || typeof stated.get(form.key + ".principal") === "number");
  if (forms.length === 1 && !keys.has(legacy) && !losesBalance && !(keys.has(date) && form.box3))
    return;
  throw new Error(
    `Nothing was recorded. A single amount cannot change a recorded Form 1098. On file: ${forms.map((row) => row.key).join(", ")}. If a box was read incorrectly, call ingest-1098 with corrects set to that form's key. For a missing box use the requested answer key.`,
  );
}

function previousAmount() {
  return new IngestQuestion(
    `A Form 1098 amount is already recorded without a lender. Nothing was recorded. If this is that paper call with corrects: "${legacy}". If another, call with anotherForm: 2.`,
    "You already gave a mortgage interest amount without a separate lender record. Is this its statement, or another one?",
    [
      { label: "It is that statement", input: { corrects: legacy } },
      { label: "It is another form", input: { anotherForm: 2 } },
    ],
  );
}

/*
 * Deductions still checks the first form's numeric answers. Keep them with
 * that paper only. Schedule A reads each paper directly, never a running
 * total. A correction that drops a box clears its old value too.
 */
async function firstFormFacts(
  ctx: IngestCtx,
  form: FactInput,
  answer: { corrects?: string; anotherForm?: number },
): Promise<FactInput[]> {
  const rows = await listFactsByKeys(ctx.scope, ctx.year, [PRIMARY_1098, legacy]);
  const primary = rows.find((row) => row.key === PRIMARY_1098)?.value;
  const prior = rows.find((row) => row.key === legacy)?.value;
  const replacesPrior = answer.corrects === legacy;
  const oldAmount = typeof prior === "number" && prior > 0 && (!primary || primary === legacy);
  if (replacesPrior && !oldAmount)
    throw new Error(
      "No earlier single Form 1098 amount is on file. Use the recorded form's own key.",
    );
  if (oldAmount && !replacesPrior) {
    if (!primary && !answer.anotherForm) throw previousAmount();
    return [{ category: "mortgage", key: PRIMARY_1098, value: legacy }];
  }
  if (primary && primary !== form.key && !replacesPrior) return [];
  const { box1, box2, box3, box6 } = form.value as Form1098Value;
  return [
    { key: PRIMARY_1098, value: form.key },
    { key: legacy, value: form1098Line8a(box1, box6) },
    { key: MORTGAGE_KEYS.outstandingPrincipalForm1098, value: box2 ?? null },
    { key: MORTGAGE_KEYS.originationDateForm1098, value: box3 ?? null },
  ].map((fact) => ({ category: "mortgage", ...fact }));
}

export const ingest1098 = createTool({
  id: "ingest-1098",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Record one Form 1098 per lender statement. Keep interest, points and principal separate. Include the loan account and boxes 3 and 11 as printed. Use the returned fact key for a correction. Follow the form-1098 skill for balances, points and transfers.",
  inputSchema: z.object({
    year: z.number().int(),
    lenderName: z.string().describe("Recipient/lender's name as printed"),
    accountNumber: z.string().optional().describe("Loan account number as printed"),
    box1: z.number().describe("Mortgage interest received from payer(s)/borrower(s)"),
    box2: z.number().optional().describe("Outstanding mortgage principal; blank on some forms"),
    box3: z.string().optional().describe("Original mortgage origination date, MM/DD/YYYY"),
    box6: z.number().optional().describe("Points printed in box 6 only"),
    box11: z.string().optional().describe("Mortgage acquisition date if printed, MM/DD/YYYY"),
    refinancePoints: z
      .number()
      .optional()
      .describe("Refinancing points on the settlement statement, excluding any reported in box 6"),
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
    const { lenderName, box1, box2, box3, box6, box11, refinancePoints } = input;
    const value: Form1098Value = { lenderName, box1, box2, box3, box6, box11, refinancePoints };
    const key = form1098Key(slugify(lenderName) || "lender");
    const answers = input.corrects === legacy ? { ...input, corrects: undefined } : input;
    const { factKey, note } = await recordDocument(ctx, answers, {
      name: `Form 1098 from ${lenderName}`,
      facts: [{ category: "mortgage", key, value }],
      keyOf: form1098Key,
      isForm: isForm1098Key,
      alongside: (form) => firstFormFacts(ctx, form, input),
    });
    return { factKey, note };
  },
});
