import { createTool } from "@mastra/core/tools";
import {
  getEsppPurchases,
  isEsppPurchaseFact,
  makeEsppPurchaseFactKey,
  makeEsppSalesFactKey,
  type EsppPurchase,
  type EsppPurchaseFactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import type { Scope } from "../../db/appDb";
import { listFacts, newestFacts } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import { keyDateOf } from "./ingest3921";
import { slugify } from "./ingestShared";
import { correctsField, noteField, recordDocument, withoutAnswers } from "./recordDocument";

const CATEGORY = "other";

/* The engine counts holding periods from these dates, so another shape is refused. */
const formDate = z
  .string()
  .regex(/^\d{1,2}\/\d{1,2}\/\d{4}$/, "MM/DD/YYYY")
  .refine((text) => z.iso.date().safeParse(keyDateOf(text)).success, "not a day of the calendar");
const price = z.number().positive();

/*
 * The plan's price at the grant is not less than "85 percent of the fair market
 * value of the stock at the time such option is granted" (usc-26-2025::sec::s423::b-6).
 * Box 8 is that price, and box 5 is when box 8 is blank (::s423::c-cont). A lower
 * one is a box misread, most often a box 8 left out, and it makes too much income.
 * The boxes can round to the cent.
 */
const LOWEST_PRICE_AT_GRANT = 0.85;
const CENT = 0.01;

function refuseImpossiblePrice({
  box3,
  box5,
  box8,
}: {
  box3: number;
  box5: number;
  box8?: number;
}) {
  if ((box8 ?? box5) >= box3 * LOWEST_PRICE_AT_GRANT - CENT) return;
  throw new Error(
    `Nothing recorded: ${box8 === undefined ? "box 8 is blank and box 5" : "box 8"} is under 85% of box 3, and the law allows no such plan. Read boxes 3, 5 and 8 again; a box 8 left out shows up this way. If the form does print these numbers, tell the user that the employer must correct it.`,
  );
}

/* Every Form 3922 of the return; one taken back (null) is none. */
async function formsOnFile(scope: Scope, taxYear: number): Promise<EsppPurchase[]> {
  const rows = await listFacts(scope, { taxYear, category: CATEGORY, limit: null });
  return getEsppPurchases(newestFacts(rows));
}

/*
 * One purchase recorded under two keys (a date or the name read another way)
 * counts its shares twice, and the second copy can pass for other shares bought
 * within 30 days, which takes a loss off the return. Code cannot tell it from
 * another person's purchase of that day, so the result names it.
 */
function maybeSamePurchase(
  forms: readonly EsppPurchase[],
  key: string,
  { box2, box5, box6 }: Pick<EsppPurchaseFactValue, "box2" | "box5" | "box6">,
): string | undefined {
  const alike = forms.filter(
    (each) =>
      each.key !== key &&
      each.form.box5 === box5 &&
      (each.form.box6 === box6 || keyDateOf(each.form.box2) === keyDateOf(box2)),
  );
  if (alike.length === 0) return undefined;
  return `Also on file at this price: ${alike.map((each) => each.key).join(", ")}. When that is this same purchase (a date or the employer's name read another way, or the form uploaded twice), its shares count twice: record null under the wrong one's key with record-tax-facts, category other. When it is another purchase (the other spouse's, for example), leave both.`;
}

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
  ...correctsField,
  corrects: correctsField.corrects.describe(
    "Only when this form corrects a recorded one, or is the other part of one purchase that was moved in two parts (then box 6 is both parts added): the fact key of that one, as its call returned it. This form then replaces it.",
  ),
  sourceNote: z.string().default("Form 3922 ingested via structured payload"),
});

export const ingest3922 = createTool({
  id: "ingest-3922",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Ingest one Form 3922 (Transfer of Stock Acquired Through an Employee Stock Purchase Plan Under Section 423(c)). Call ONCE per form: each purchase has its own form. Copy the boxes as printed; do not work out income or basis. The return then asks what happened to the shares: record it with record-espp-sales.",
  inputSchema: form3922Input,
  outputSchema: z.object({
    factKey: z.string().describe("The purchaseKey that record-espp-sales takes"),
    salesKey: z.string().describe("The answer the return now needs"),
    maybeSamePurchase: z
      .string()
      .optional()
      .describe("Set when a form on file looks like this same purchase: settle it before going on"),
    ...noteField,
  }),
  execute: async (input, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const { year, employer, employerSlug, sourceNote, ...boxes } = withoutAnswers(input);
    refuseImpossiblePrice(boxes);
    const value: EsppPurchaseFactValue = {
      employerName: employer.name,
      employerTin: employer.tin,
      ...boxes,
    };
    const slug = slugify(employerSlug || employer.name) || "employer";
    const keyOf = (id: string) =>
      makeEsppPurchaseFactKey(id, keyDateOf(boxes.box2), keyDateOf(boxes.box1));
    const { factKey, note } = await recordDocument(
      { scope, userId, filingId, year, sourceNote },
      input,
      {
        name: `Form 3922 from ${employer.name}`,
        facts: [{ category: CATEGORY, key: keyOf(slug), value }],
        keyOf,
        isForm: (key) => isEsppPurchaseFact({ key, category: CATEGORY }),
      },
    );
    return {
      factKey,
      salesKey: makeEsppSalesFactKey(factKey),
      maybeSamePurchase: maybeSamePurchase(await formsOnFile(scope, year), factKey, value),
      note,
    };
  },
});
