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
  streetOf,
  takenBack,
} from "../entities/realEstateSaleIdentity";
import { isSame } from "./compareForms";
import { slugify, type FactInput } from "./ingestShared";
import { correctsField, noteField, recordDocument } from "./recordDocument";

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
  sourceNote: z.string().default("Form 1099-S ingested via structured payload"),
});

const CATEGORY = "other";

export type Form1099SInput = z.input<typeof form1099SInput>;

const filerSlugOf = (input: Form1099SInput): string =>
  slugify(input.filerSlug ?? "") || slugify(input.filer.name) || "filer";

/*
 * The filer, the closing date and the property's address name the form, so the
 * forms of two units have two keys.
 */
export function form1099SFact(input: Form1099SInput): { key: string; value: Form1099SFactValue } {
  const { box1, box2, box3, box4, box5, box6 } = input;
  return {
    key: makeForm1099SFactKey(filerSlugOf(input), `${input.box1}-${streetOf(input.box3 ?? "")}`),
    value: {
      filerName: input.filer.name,
      filerTin: input.filer.tin,
      owner: input.transferor,
      box1,
      box2,
      box3,
      box4,
      box5,
      box6,
    },
  };
}

/* The sales recorded on a form: a rental's holds its price, so a corrected form takes them off the return. */
const salesOn = (formKey: string, facts: readonly TaxFactRow[]) =>
  salesOnReturn(facts).filter(({ forms }) => forms.includes(formKey));

const saleIdsOf = (sales: ReadonlyArray<{ saleId: string }>): string[] => [
  ...new Set(sales.map(({ saleId }) => saleId)),
];

function refuseAnotherYear(
  { box1, year, corrects }: Form1099SInput,
  facts: readonly TaxFactRow[],
): void {
  if (box1.startsWith(`${year}-`)) return;
  const firstCopy =
    corrects === undefined
      ? ""
      : ` The first copy is still on this return: when the user confirms the date, take back ${[...saleIdsOf(salesOn(corrects, facts)), corrects].join(", then ")} with take-back-real-estate-sale.`;
  refuse(
    `The closing date is ${box1}, so this sale goes on that year's return, not on the ${year} return.${firstCopy}`,
  );
}

/* A form marked CORRECTED can have every box of the first copy: its sale stays. */
const isUnchanged = (first: Form1099SFactValue | undefined, { value }: FactInput) =>
  first !== undefined &&
  isSame({ ...first, corrected: undefined }, { ...(value as object), corrected: undefined });

/* A copy that was first read as one more form of the same seller: the corrected form is it. */
const copiesOf = ({ key, value }: FactInput, facts: readonly TaxFactRow[]) =>
  [...getForm1099SFacts(facts)]
    .filter(([each, form]) => each !== key && isSame(form, value))
    .filter(([, { owner }]) => owner === (value as Form1099SFactValue).owner)
    .map(([each]) => ({ category: CATEGORY, key: each }));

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
        "A corrected copy with another box: the sales that were recorded on the first copy, now off the return. Record each one again, under the same saleId, with this factKey",
      ),
    ...noteField,
  }),
  execute: async (input, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const { year, sourceNote, corrects } = input;
    const onFile = async () => newestFacts(await listFacts(scope, { taxYear: year, limit: null }));
    refuseAnotherYear(input, await onFile());
    const { key, value } = form1099SFact(input);
    let salesTakenBack: string[] = [];
    const { factKey, note } = await recordDocument(
      { scope, userId, filingId, year, sourceNote },
      input,
      {
        name: `Form 1099-S from ${input.filer.name}`,
        facts: [{ category: CATEGORY, key, value }],
        keyOf: (id) => makeForm1099SFactKey(filerSlugOf(input), id),
        isForm: isForm1099SFactKey,
        eachSpouse: true,
        // A correction identifies its seller by the recorded key unless it explicitly changes the seller.
        changes:
          corrects === undefined
            ? undefined
            : { over: (first, copy) => ({ ...copy, owner: copy.owner ?? first.owner }) },
        alongside: async (placed) => {
          if (corrects === undefined) return [];
          const facts = await onFile();
          const copies = copiesOf(placed, facts);
          const changed = isUnchanged(getForm1099SFacts(facts).get(corrects), placed)
            ? []
            : [corrects];
          const sales = [...changed, ...copies.map((copy) => copy.key)].flatMap((form) =>
            salesOn(form, facts),
          );
          salesTakenBack = saleIdsOf(sales);
          return [...sales, ...copies].map(takenBack);
        },
      },
    );
    return { factKey, saleId: saleIdOfForm(factKey), salesTakenBack, note };
  },
});
