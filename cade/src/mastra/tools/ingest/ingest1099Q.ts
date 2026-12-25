import { createTool } from "@mastra/core/tools";
import {
  form1099Q,
  isForm1099QFactKey,
  makeForm1099QFactKey,
  qtpAnswers,
  qtpRecipient,
  qtpStudentKey,
  saved1099Q,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listFactsByKeys } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import { recordIngestFact, slugify } from "./ingestShared";
import { correctsField, noteField, recordDocument, withoutAnswers } from "./recordDocument";

const year = z.number().int();

export const ingest1099Q = createTool({
  id: "ingest-1099-q",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Record one Form 1099-Q as printed. A Form 1099-QA is a separate ABLE review. Use record-qtp-expenses for the beneficiary's answers.",
  inputSchema: form1099Q.extend({
    year,
    ...correctsField,
    sourceNote: z.string().default("Form 1099-Q"),
  }),
  outputSchema: z.object({ factKey: z.string(), ...noteField }),
  execute: async (input, context) => {
    const { scope, filingId, userId, taxYear } = await requireUserContext(context);
    if (input.year !== taxYear) throw new Error("Use the filing for this form's year.");
    const { year, sourceNote, ...value } = withoutAnswers(input);
    const key = makeForm1099QFactKey(slugify(input.payerName) || "plan");
    const name =
      (input.box5 === "able" ? "Form 1099-QA" : "Form 1099-Q") + " from " + input.payerName;
    const { factKey, note } = await recordDocument(
      { scope, userId, filingId, year, sourceNote: sourceNote + " (" + name + ")" },
      input,
      {
        name,
        facts: [{ category: "education", key, value: { ...value, record: crypto.randomUUID() } }],
        keyOf: makeForm1099QFactKey,
        isForm: isForm1099QFactKey,
      },
    );
    return { factKey, note };
  },
});

export const recordQtpExpenses = createTool({
  id: "record-qtp-expenses",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Record one beneficiary's 2025 costs and assistance once for ALL their 1099-Q forms. Replaces their previous answers. Use only confirmed figures and explicit zeros.",
  inputSchema: qtpAnswers.extend({
    year,
    studentSlug: z
      .string()
      .regex(/^[a-z0-9-]+$/)
      .describe("Use the same student slug as education.credit_student.<slug> for Form 8863."),
    forms: z.array(qtpRecipient).min(1),
    sourceNote: z.string().trim().min(1),
  }),
  outputSchema: z.object({ factKey: z.string() }),
  execute: async (input, context) => {
    const { scope, filingId, userId, taxYear } = await requireUserContext(context);
    const { year, sourceNote, studentSlug, forms, ...expenses } = input;
    if (year !== taxYear) throw new Error("Use the filing for this student's year.");
    const keys = forms.map((form) => form.key);
    if (!keys.every(isForm1099QFactKey) || new Set(keys).size !== keys.length)
      throw new Error("List each 1099-Q once, using its recorded fact key.");
    const rows = await listFactsByKeys(scope, year, keys);
    const linked = forms.map((form) => {
      const saved = saved1099Q.safeParse(rows.find((row) => row.key === form.key)?.value);
      if (!saved.success) throw new Error("Use a current Form 1099-Q on this filing.");
      return { ...form, record: saved.data.record };
    });
    const factKey = qtpStudentKey(studentSlug);
    await recordIngestFact({ scope, filingId, userId, year, sourceNote }, "education", factKey, {
      ...expenses,
      forms: linked,
    });
    return { factKey };
  },
});
