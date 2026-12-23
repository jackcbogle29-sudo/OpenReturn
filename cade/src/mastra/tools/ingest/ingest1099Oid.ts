import { createTool } from "@mastra/core/tools";
import {
  makeOidFactKey,
  oidKindOf,
  printedOid,
  type OidBoxes,
  type OidFactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listFactsByKeys } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import {
  boxesNotOnChildFactField,
  childFormFactKey,
  dependentSlugField,
  recordChildForms,
} from "../entities/ingestChild1099";
import { recordIngestFact, slugify, statementContext, statementFields } from "./ingestShared";
import { uniqueTradeId } from "./ingestTrades";

const CATEGORY = "investment_income";
/* As for the sales of a Form 1099-B: a longer list breaks the call's nesting on local models. */
const MAX_BONDS_PER_CALL = 20;

const amount = (label: string) => z.number().min(0).optional().describe(label);

/* A missing or extra box (against the engine's fact value) fails to compile. */
const BOXES: { [Box in keyof OidBoxes]-?: z.ZodType<OidBoxes[Box]> } = {
  box1: amount("Original issue discount for the year (taxable)"),
  box2: amount(
    "Other periodic interest. Leave it out when the statement puts this bond's interest on its 1099-INT.",
  ),
  box3: amount("Early withdrawal penalty"),
  box4: amount("Federal income tax withheld"),
  box5: amount("Market discount"),
  box6: amount("Acquisition premium"),
  box8: z
    .number()
    .optional()
    .describe("Original issue discount on U.S. Treasury obligations; it can be negative"),
  box9: amount("Investment expenses"),
  box10: amount("Bond premium"),
  box11: amount("Tax-exempt OID"),
  box12: z.string().optional().describe("State"),
  box13: z.string().optional().describe("State identification number"),
  box14: amount("State tax withheld"),
};

const BondSchema = z.object({
  description: z.string().describe("Box 7 or the detail row: the issuer, rate and maturity"),
  cusip: z.string().optional().describe("The CUSIP number, whenever the form prints one"),
  ...BOXES,
  privateActivityOid: amount(
    "Only with dependentSlug, for a bond with a box 11: ask how much of box 11, less box 6, is from private activity bonds. 0 when none.",
  ),
});
type Bond = z.infer<typeof BondSchema>;

/* Why a row is not one bond's form (it is then a total, or a number is misread), or what a child's lacks. */
function problemOf(bond: Bond, child: boolean): string | undefined {
  if (oidKindOf(bond) === undefined) {
    return "it needs its OID in exactly one of box 1, box 8 and box 11. Record each bond from the detail pages, not the statement's totals, and pass 0 in the OID box when the bond has other interest only";
  }
  // A true form can have a deflation adjustment and a box 6: the engine says why it cannot figure it.
  const deflation = printedOid(bond) < 0 && !child;
  if ((bond.box6 ?? 0) > Math.max(0, printedOid(bond)) && !deflation) {
    return "its box 6 (acquisition premium) is more than its OID. Read the row again";
  }
  return child && bond.box11 && bond.privateActivityOid === undefined
    ? "ask how much of its box 11, less box 6, is from private activity bonds, and pass it as privateActivityOid, 0 when none"
    : undefined;
}

export const ingest1099Oid = createTool({
  id: "ingest-1099-oid",
  requestContextSchema: cadeRequestContextSchema,
  description: `Ingest the bonds on a 1099-OID: a standalone form, or the OID detail pages of a consolidated statement. One entry for each bond, copied as printed, at most ${MAX_BONDS_PER_CALL} per call. Pass every lot of one bond in the same call: a bond passed again in a later call replaces the earlier one. Pass only the boxes that have non-zero values, and always the bond's OID box.`,
  inputSchema: z.object({
    ...statementFields,
    dependentSlug: dependentSlugField,
    bonds: z
      .array(BondSchema)
      .describe(`One entry per bond, at most ${MAX_BONDS_PER_CALL} per call.`),
  }),
  outputSchema: z.object({
    accountSlug: z.string(),
    factKeys: z.array(z.string()),
    replaced: z
      .array(z.string())
      .describe(
        "Bonds an earlier call recorded with other amounts, now replaced. That is right for a corrected form. For a second lot, call again with all of the bond's lots.",
      ),
    boxesNotOnChildFact: boxesNotOnChildFactField,
  }),
  execute: async (input, context) => {
    const { dependentSlug } = input;
    for (const bond of input.bonds) {
      const problem = problemOf(bond, Boolean(dependentSlug));
      if (problem) throw new Error(`Nothing was recorded. ${bond.description}: ${problem}.`);
    }
    const { ctx, slug } = await statementContext(input, context, "1099-OID");
    const ids: string[] = [];
    for (const bond of input.bonds) {
      ids.push(uniqueTradeId(slugify(bond.cusip || bond.description) || "bond", new Set(ids)));
    }
    const forms = input.bonds.map(({ privateActivityOid, ...bond }, index) => {
      const id = ids[index]!;
      const value: OidFactValue = {
        payerName: input.payer.name,
        payerTin: input.payer.tin,
        ...bond,
      };
      if (!dependentSlug) return { formKey: makeOidFactKey(slug, id), value };
      const formKey = childFormFactKey(dependentSlug, "1099-OID", `${slug}--${id}`);
      return { formKey, value: { ...value, privateActivityOid } };
    });
    const formKeys = forms.map((form) => form.formKey);
    const earlier = new Map(
      (await listFactsByKeys(ctx.scope, ctx.year, formKeys)).map((row) => [row.key, row.value]),
    );
    const replaced = forms
      .filter(({ formKey, value }) => {
        const before = earlier.get(formKey) as OidFactValue | undefined;
        return before !== undefined && boxesOf(before) !== boxesOf(value);
      })
      .map((form) => form.formKey);
    if (dependentSlug) {
      const childForms = forms.map((form) => ({ ...form, form: "1099-OID" as const }));
      const { factKey, ...child } = await recordChildForms(ctx, dependentSlug, childForms);
      return { accountSlug: slug, factKeys: [factKey], replaced, ...child };
    }
    for (const { formKey, value } of forms) await recordIngestFact(ctx, CATEGORY, formKey, value);
    return { accountSlug: slug, factKeys: formKeys, replaced };
  },
});

/* The form's boxes in one order, to compare two readings. */
const boxesOf = (form: OidFactValue) =>
  JSON.stringify((Object.keys(BOXES) as Array<keyof OidBoxes>).map((box) => form[box] ?? null));
