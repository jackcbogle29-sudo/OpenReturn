import { createTool } from "@mastra/core/tools";
import {
  AMT_KEYS,
  caCaliforniaAmountKey,
  caScheduleCaAdditionKey,
  isOidFactKey,
  makeOidFactKey,
  OID_AS_PRINTED_KEY,
  oidKindOf,
  printedOid,
  type OidBoxes,
  type OidFactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listFacts, newestFacts } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import {
  boxesNotOnChildFactField,
  childFormFactKey,
  dependentSlugField,
  recordChildForms,
} from "../entities/ingestChild1099";
import { cusipOf } from "./compareForms";
import { slugify, statementContext, statementFields, type IngestCtx } from "./ingestShared";
import { uniqueTradeId } from "./ingestTrades";
import {
  answersTakenBack,
  askAgainField,
  correctsField,
  noteField,
  recordDocument,
  type FormInput,
} from "./recordDocument";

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

/* A box with 0 is a blank one, but the box of a bond with no OID says whether its interest is taxed. */
const sameBoxes = (form: OidFactValue, other: OidFactValue) =>
  oidKindOf(form) === oidKindOf(other) &&
  (Object.keys(BOXES) as Array<keyof OidBoxes>).every(
    (box) => (form[box] || undefined) === (other[box] || undefined),
  );

/* The user's bonds on file, or one child's (`isTheirs`), in every account: the latest reading of each. */
async function bondsOnFile(
  ctx: IngestCtx,
  isTheirs: (key: string) => boolean,
): Promise<Map<string, OidFactValue>> {
  const rows = newestFacts(await listFacts(ctx.scope, { taxYear: ctx.year, limit: null }));
  return new Map(
    rows.filter((row) => isTheirs(row.key)).map((row) => [row.key, row.value as OidFactValue]),
  );
}

/* The answers for the whole return that count this bond. */
function answersCounting(form: OidFactValue): string[] {
  const oid = printedOid(form);
  if (oidKindOf(form) !== "exempt") return oid === 0 ? [] : [OID_AS_PRINTED_KEY];
  return [
    ...(oid === 0 && !form.box2 ? [] : [caScheduleCaAdditionKey("2b")]),
    ...(oid === 0 ? [] : [AMT_KEYS.privateActivityBondOid]),
  ];
}

/*
 * A federally exempt bond from another state can enter both columns C
 * and E, including its box 2 interest. Treasury interest stays out
 * (ca-540nr-sched-ca-inst-2025::sec::line-2-taxable-interest::b03
 * and ::line-2-taxable-interest-2::b01).
 */
function californiaInterest(form: OidFactValue | undefined): string {
  if (!form || oidKindOf(form) === "treasury" || (!printedOid(form) && !form.box2)) return "";
  return [oidKindOf(form), printedOid(form), form.box2 ?? 0, form.box6 ?? 0, form.box10 ?? 0].join(
    ",",
  );
}

/* The answers that a new bond, or one with other boxes than `before`, makes out of date. */
function answersAbout(form: OidFactValue, before: OidFactValue | undefined): string[] {
  if (before && sameBoxes(form, before)) return [];
  /*
   * Schedule CA (540NR) line 2b, column E includes interest received as
   * a resident and California business interest as a nonresident. The
   * withholding on the bond doesn't change that amount.
   */
  const changed = californiaInterest(form) !== californiaInterest(before);
  // An amount answer also counted what a tax-exempt bond printed before.
  return [
    ...answersCounting(form),
    ...(before && oidKindOf(before) === "exempt" ? answersCounting(before) : []),
    ...(changed ? [caCaliforniaAmountKey("2b")] : []),
  ];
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

/* One CUSIP and one amount: the same form read under two accounts, or two holdings of one bond. */
const looksLike = (form: OidFactValue, other: OidFactValue) =>
  cusipOf({ ...form }) !== "" &&
  cusipOf({ ...form }) === cusipOf({ ...other }) &&
  printedOid(form) === printedOid(other);

/*
 * The bonds on file that this call did not name: the account's others, and one
 * of another account that looks like a bond of this call. One that was taken
 * back has no amount.
 */
function otherBondsOf(
  onFile: Map<string, OidFactValue>,
  accountKeyStart: string,
  keys: string[],
  forms: OidFactValue[],
) {
  return [...onFile]
    .filter(([factKey]) => !keys.includes(factKey))
    .filter(
      ([factKey, form]) =>
        factKey.startsWith(accountKeyStart) || forms.some((value) => looksLike(value, form)),
    )
    .filter(([, form]) => Object.values(form).some((box) => typeof box === "number" && box !== 0))
    .map(([factKey, form]) => ({
      factKey,
      description: form.description,
      cusip: form.cusip,
      oid: printedOid(form),
    }));
}

interface BondForms {
  name: string;
  /* Each bond's id: the account's slug and the bond's own. */
  forms: { id: string; value: OidFactValue }[];
  /* The account's slug in the ids. */
  slug: string;
}

/* The bonds are forms of their own: some of a call can be on file already. */
const eachIsAForm = true;

async function recordBonds(ctx: IngestCtx, input: FormInput, { name, forms, slug }: BondForms) {
  const keyOf = (id: string) => makeOidFactKey(slug, id);
  const { factKeys, note, askAgain } = await recordDocument(ctx, input, {
    name,
    eachIsAForm,
    facts: forms.map(({ id, value }) => ({ category: CATEGORY, key: keyOf(id), value })),
    keyOf,
    isForm: isOidFactKey,
    takesBack: (bonds) =>
      answersTakenBack(ctx, name, bonds, ({ value }, before) =>
        answersAbout(value as OidFactValue, before as OidFactValue | undefined),
      ),
  });
  return { factKeys, bondKeys: factKeys, note, askAgain };
}

async function recordChildBonds(
  ctx: IngestCtx,
  input: FormInput,
  dependentSlug: string,
  { name, forms, slug }: BondForms,
) {
  const { factKey, ids, ...child } = await recordChildForms(ctx, input, dependentSlug, {
    name,
    eachIsAForm,
    form: "1099-OID",
    forms: forms.map(({ id, value }) => ({ id: `${slug}--${id}`, value })),
  });
  const bondKeys = ids.map((id) => childFormFactKey(dependentSlug, "1099-OID", id));
  return { factKeys: [factKey], bondKeys, ...child };
}

export const ingest1099Oid = createTool({
  id: "ingest-1099-oid",
  requestContextSchema: cadeRequestContextSchema,
  description: `Ingest the bonds on a 1099-OID: a standalone form, or the OID detail pages of a consolidated statement. One entry for each bond, copied as printed, at most ${MAX_BONDS_PER_CALL} per call. Pass every lot of one bond in the same call. Pass only the boxes that have non-zero values, and always the bond's OID box.`,
  inputSchema: z.object({
    ...statementFields,
    dependentSlug: dependentSlugField,
    ...correctsField,
    bonds: z
      .array(BondSchema)
      .describe(`One entry per bond, at most ${MAX_BONDS_PER_CALL} per call.`),
  }),
  outputSchema: z.object({
    accountSlug: z.string(),
    factKeys: z.array(z.string()),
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
        "The account's bonds from earlier calls that this call did not name, and any bond of another account with the CUSIP and OID of one in this call: they still count. Take back one that is a bond of this call under another name or `accountSlug`, or is gone from a corrected form: pass it again, alone, with `corrects`: its `factKey`, the same description and CUSIP, and 0 in its OID box.",
      ),
    askAgain: askAgainField,
    boxesNotOnChildFact: boxesNotOnChildFactField,
    ...noteField,
  }),
  execute: async (input, context) => {
    const { dependentSlug } = input;
    refuseBadRows(input.bonds, Boolean(dependentSlug));
    const { ctx, slug } = await statementContext(input, context, "1099-OID");
    const ids: string[] = [];
    for (const bond of input.bonds) {
      ids.push(uniqueTradeId(cusipOf(bond) || slugify(bond.description) || "bond", new Set(ids)));
    }
    const forms = input.bonds.map(({ privateActivityOid, ...bond }, index) => ({
      id: ids[index]!,
      value: {
        payerName: input.payer.name,
        payerTin: input.payer.tin,
        ...bond,
        ...(dependentSlug && { privateActivityOid }),
      },
    }));
    const document = { name: `Form 1099-OID from ${input.payer.name}`, forms, slug };
    const { factKeys, bondKeys, ...recorded } = dependentSlug
      ? await recordChildBonds(ctx, input, dependentSlug, document)
      : await recordBonds(ctx, input, document);
    const keyStart = dependentSlug
      ? childFormFactKey(dependentSlug, "1099-OID", `${slug}--`)
      : makeOidFactKey(slug, "");
    const childKeyStart = dependentSlug && childFormFactKey(dependentSlug, "1099-OID", "");
    const onFile = await bondsOnFile(ctx, (key) =>
      childKeyStart ? key.startsWith(childKeyStart) : isOidFactKey(key),
    );
    return {
      accountSlug: slug,
      factKeys,
      otherBonds: otherBondsOf(
        onFile,
        keyStart,
        bondKeys,
        forms.map(({ value }) => value),
      ),
      ...recorded,
    };
  },
});
