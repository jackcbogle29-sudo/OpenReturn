import { createTool } from "@mastra/core/tools";
import {
  AMT_KEYS,
  caScheduleCaAdditionKey,
  isTaxableOidKey,
  makeOidFactKey,
  OID_AS_PRINTED_KEY,
  oidKindOf,
  printedOid,
  type OidBoxes,
  type OidFactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listFacts, listFactsByKeys } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import {
  boxesNotOnChildFactField,
  childFormFactKey,
  dependentSlugField,
  recordChildForms,
} from "../entities/ingestChild1099";
import {
  recordIngestFact,
  slugify,
  statementContext,
  statementFields,
  type IngestCtx,
} from "./ingestShared";
import { uniqueTradeId } from "./ingestTrades";

const CATEGORY = "investment_income";
/* As many as a return loads (loadScenario.ts). */
const MAX_FACTS_ON_FILE = 2000;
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

/* The form's boxes in one order, to compare two readings. */
const boxesOf = (form: OidFactValue) =>
  JSON.stringify((Object.keys(BOXES) as Array<keyof OidBoxes>).map((box) => form[box] ?? null));

/* The bonds on file whose fact key starts so, the latest reading of each. */
async function bondsOnFile(ctx: IngestCtx, keyStart: string): Promise<Map<string, OidFactValue>> {
  const newestFirst = await listFacts(ctx.scope, { taxYear: ctx.year, limit: MAX_FACTS_ON_FILE });
  return new Map(
    [...newestFirst]
      .reverse()
      .filter((row) => row.key.startsWith(keyStart) && !isTaxableOidKey(row.key))
      .map((row) => [row.key, row.value as OidFactValue]),
  );
}

/* The answers for the whole return that this bond is a part of. */
function answersAbout(form: OidFactValue): string[] {
  const oid = printedOid(form);
  if (oidKindOf(form) !== "exempt") return oid === 0 ? [] : [OID_AS_PRINTED_KEY];
  const california = caScheduleCaAdditionKey("2b");
  // A bond with a box 2 is no private activity bond (AMT_KEYS.privateActivityBondOid).
  if (form.box2) return [california];
  return oid === 0 ? [] : [california, AMT_KEYS.privateActivityBondOid];
}

/*
 * Each of these answers is one for the whole return, so an answer given before a
 * bond came in, or changed, does not count it. The answer is taken back: its key
 * is pending again, and the return waits for it. A false "as printed" stands,
 * because each bond then has a question of its own.
 */
async function takeBackAnswers(ctx: IngestCtx, keys: string[]): Promise<string[]> {
  const given = (await listFactsByKeys(ctx.scope, ctx.year, [...new Set(keys)])).filter(
    (row) => row.value !== null && row.value !== false,
  );
  const note = { ...ctx, sourceNote: "Taken back: a Form 1099-OID came in or changed after it" };
  for (const row of given) await recordIngestFact(note, row.category, row.key, null);
  return given.map((row) => row.key);
}

function refuseBadRows(bonds: Bond[], child: boolean): void {
  if (bonds.length === 0) {
    throw new Error("Nothing was recorded: pass each bond on the form in `bonds`.");
  }
  for (const bond of bonds) {
    const problem = problemOf(bond, child);
    if (problem) throw new Error(`Nothing was recorded. ${bond.description}: ${problem}.`);
  }
}

/* The bonds on file that this call did not name. One that was taken back has no amount. */
function otherBondsOf(onFile: Map<string, OidFactValue>, named: string[]) {
  return [...onFile]
    .filter(([factKey]) => !named.includes(factKey))
    .filter(([, form]) => Object.values(form).some((box) => typeof box === "number" && box !== 0))
    .map(([factKey, form]) => ({
      factKey,
      description: form.description,
      cusip: form.cusip,
      oid: printedOid(form),
    }));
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
    otherBonds: z
      .array(
        z.object({
          factKey: z.string(),
          description: z.string().optional(),
          cusip: z.string().optional(),
          oid: z.number(),
        }),
      )
      .describe(
        "The account's bonds from earlier calls that this call did not name: they still count. Take back one that is a bond of this call under another name, or is gone from a corrected form: pass it again with the same description and CUSIP and 0 in its OID box.",
      ),
    askAgain: z
      .array(z.string())
      .optional()
      .describe(
        "Answers for the whole return that did not count these bonds. They are taken back, and `pendingFacts` lists them: ask each again, about all the bonds on file.",
      ),
    boxesNotOnChildFact: boxesNotOnChildFactField,
  }),
  execute: async (input, context) => {
    const { dependentSlug } = input;
    refuseBadRows(input.bonds, Boolean(dependentSlug));
    const { ctx, slug } = await statementContext(input, context, "1099-OID");
    const keyStart = dependentSlug
      ? childFormFactKey(dependentSlug, "1099-OID", `${slug}--`)
      : makeOidFactKey(slug, "");
    const onFile = await bondsOnFile(ctx, keyStart);
    const ids: string[] = [];
    for (const bond of input.bonds) {
      ids.push(uniqueTradeId(slugify(bond.cusip || bond.description) || "bond", new Set(ids)));
    }
    const forms = input.bonds.map(({ privateActivityOid, ...bond }, index) => ({
      formKey: `${keyStart}${ids[index]!}`,
      value: {
        payerName: input.payer.name,
        payerTin: input.payer.tin,
        ...bond,
        ...(dependentSlug && { privateActivityOid }),
      },
    }));
    const factKeys = forms.map((form) => form.formKey);
    const changed = forms
      .map((form) => ({ ...form, before: onFile.get(form.formKey) }))
      .filter(({ value, before }) => !before || boxesOf(before) !== boxesOf(value));
    const result = {
      accountSlug: slug,
      replaced: changed.filter(({ before }) => before).map((form) => form.formKey),
      otherBonds: otherBondsOf(onFile, factKeys),
    };
    if (dependentSlug) {
      const childForms = forms.map((form) => ({ ...form, form: "1099-OID" as const }));
      const { factKey, ...child } = await recordChildForms(ctx, dependentSlug, childForms);
      return { ...result, factKeys: [factKey], ...child };
    }
    const askAgain = await takeBackAnswers(
      ctx,
      changed.flatMap(({ value, before }) => [
        ...answersAbout(value),
        // An amount answer also counted what a tax-exempt bond printed before.
        ...(before && oidKindOf(before) === "exempt" ? answersAbout(before) : []),
      ]),
    );
    for (const { formKey, value } of forms) await recordIngestFact(ctx, CATEGORY, formKey, value);
    return { ...result, factKeys, askAgain };
  },
});
