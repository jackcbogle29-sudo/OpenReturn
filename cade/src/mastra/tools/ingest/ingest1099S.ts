import { createTool } from "@mastra/core/tools";
import {
  getForm1099SFacts,
  isForm1099SFactKey,
  makeForm1099SFactKey,
  type Form1099SFactValue,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listFacts, newestFacts } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import {
  refuse,
  saleIdOfForm,
  salesOnReturn,
  SPOUSES_FORM,
  streetOf,
  takenBack,
} from "../entities/realEstateSaleIdentity";
import { slugify } from "./ingestShared";
import { correctsField, formIdField, noteField, recordDocument } from "./recordDocument";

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
  ...correctsField,
  factKey: z
    .string()
    .optional()
    .describe(
      "Only with corrects: true: the factKey that the recorded form's call returned. That form is then off the return, also when this one has another filer, closing date or address",
    ),
  ...formIdField,
  sourceNote: z.string().default("Form 1099-S ingested via structured payload"),
});

const CATEGORY = "other";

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
    slugify(input.formId ?? ""),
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
 * The key of the recorded form that this one corrects; undefined when it
 * corrects none, or is the first Form 1099-S on file. A copy that was first read
 * as one more form can still be named as the correction of the first.
 */
function correctedForm(
  { corrects, factKey, box2 }: Form1099SInput,
  key: string,
  facts: readonly TaxFactRow[],
): string | undefined {
  if (!corrects) {
    if (factKey === undefined) return undefined;
    return refuse(
      "factKey names the recorded form that this one corrects: pass corrects: true too.",
    );
  }
  const onFile = getForm1099SFacts(facts);
  const first = factKey ?? key;
  const isRecorded = facts.some((fact) => fact.key === first);
  if (factKey === undefined && !isRecorded && onFile.size === 0) return undefined;
  if (!isForm1099SFactKey(first) || !isRecorded) {
    refuse(
      `No Form 1099-S is recorded as ${first}: pass the factKey that ingest-1099-s returned for the form that this one corrects, or leave out corrects when it was never recorded.`,
    );
  }
  const other = first === key ? undefined : onFile.get(key);
  if (other !== undefined && other.box2 !== box2) {
    refuse(
      `${key} holds another form with this filer, closing date and address, and gross proceeds of ${other.box2}: it is not a copy of ${first}. Pass a formId when this is the form of another property.`,
    );
  }
  return first;
}

/* The sales recorded on a form: a rental's holds its price, so a corrected form takes them off the return. */
const salesOn = (formKey: string | undefined, facts: readonly TaxFactRow[]) =>
  salesOnReturn(facts).filter(({ forms }) => formKey !== undefined && forms.includes(formKey));

const saleIdsOf = (sales: ReadonlyArray<{ saleId: string }>): string[] => [
  ...new Set(sales.map(({ saleId }) => saleId)),
];

function refuseAnotherYear(
  { box1, year }: Form1099SInput,
  first: string | undefined,
  facts: readonly TaxFactRow[],
): void {
  if (box1.startsWith(`${year}-`)) return;
  const firstCopy =
    first === undefined
      ? ""
      : ` The first copy is still on this return: when the user confirms the date, take back ${[...saleIdsOf(salesOn(first, facts)), first].join(", then ")} with take-back-real-estate-sale.`;
  refuse(
    `The closing date is ${box1}, so this sale goes on that year's return, not on the ${year} return.${firstCopy}`,
  );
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
    ...noteField,
  }),
  execute: async (input, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const { year, sourceNote, corrects, anotherForm } = input;
    const onFile = async () => newestFacts(await listFacts(scope, { taxYear: year, limit: null }));
    const facts = await onFile();
    const { key, value } = form1099SFact(input);
    const first = correctedForm(input, key, facts);
    refuseAnotherYear(input, first, facts);
    const movesTo = first !== undefined && first !== key;
    let salesTakenBack: string[] = [];
    const { note } = await recordDocument(
      { scope, userId, filingId, year, sourceNote },
      {
        name: `Form 1099-S from ${input.filer.name}`,
        facts: [
          { category: CATEGORY, key, value },
          ...(movesTo ? [{ category: CATEGORY, key: first, value: { replacedBy: key } }] : []),
        ],
        ifAnother:
          'pass transferor "spouse" for the other spouse\'s form, or a formId for the form of another property',
        corrects,
        anotherForm,
        alongside: async () => {
          const sales = salesOn(first, await onFile());
          salesTakenBack = saleIdsOf(sales);
          return sales.map(takenBack);
        },
      },
    );
    return {
      factKey: key,
      saleId: saleIdOfForm(key),
      salesTakenBack,
      note: movesTo
        ? `This form takes the place of ${first}. If that was another form, record it again with corrects: true.`
        : note,
    };
  },
});
