import { createTool } from "@mastra/core/tools";
import {
  interestBoxesOf,
  makeChildInvestmentIncomeFactKey,
  makeDependentFactKey,
  oidKindOf,
  printedOid,
  type ChildInvestmentIncomeFactValue,
  type DividendFactValue,
  type InterestFactValue,
  type OidFactValue,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { inTurn } from "../../db/inTurn";
import { listFacts, listFactsByKeys } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import { recordIngestFact, type FactInput, type IngestCtx } from "../ingest/ingestShared";
import {
  idIn,
  recordDocument,
  type FormInput,
  type IngestedDocument,
} from "../ingest/recordDocument";

/*
 * A child's Form 1099-INT, 1099-DIV or 1099-OID (Form 8814, FTB 3803). The
 * engine reads one fact per child that holds the sum of the child's forms and
 * the parents' answers. Each form is also kept as printed, under a key the
 * engine does not read, and the child's fact is added up again from those
 * forms. So a second form adds to the first, and the same form read twice
 * counts once.
 */

export type ChildForm = "1099-INT" | "1099-DIV" | "1099-OID";

const CATEGORY = "dependents";

const FORM_KEY_PART: Record<ChildForm, string> = {
  "1099-INT": "form_1099_int",
  "1099-DIV": "form_1099_div",
  "1099-OID": "form_1099_oid",
};

const childFormsKeyStart = (dependentSlug: string) => `dependent.${dependentSlug}.`;

/* One of the child's forms as printed: dependent.<child>.form_1099_int.<payer>. */
export const childFormFactKey = (dependentSlug: string, form: ChildForm, payerSlug: string) =>
  `${childFormsKeyStart(dependentSlug)}${FORM_KEY_PART[form]}.${payerSlug}`;

/* The form a key of this child's forms names; undefined for any other key. */
function childFormOf(dependentSlug: string, key: string): ChildForm | undefined {
  const start = childFormsKeyStart(dependentSlug);
  if (!key.startsWith(start)) return undefined;
  const [part, payerSlug, ...more] = key.slice(start.length).split(".");
  if (!payerSlug || more.length > 0) return undefined;
  return (Object.keys(FORM_KEY_PART) as ChildForm[]).find((form) => FORM_KEY_PART[form] === part);
}

/* The fields no form gives: the parents' answers. A rebuild keeps them (but see takeBackCaliforniaAnswer). */
const ANSWER_FIELDS = [
  "estimatedTaxPaid",
  "hadOtherIncome",
  "californiaEstimatedTaxPaid",
  "taxExemptInterestTaxedByCalifornia",
  "alaskaPermanentFundDividends",
  "usObligationDividends",
  "nomineeInterest",
  "nomineeOrdinaryDividends",
  "nomineeCapitalGainDistributions",
  "notElectedOnForm8814",
  "notElectedOnFtb3803",
  "filesJointReturn",
  "livedWithOtherParent",
  "higherTaxableIncome",
  "higherCaliforniaTaxableIncome",
  "spouseIsOtherParent",
] as const;

type AnswerField = (typeof ANSWER_FIELDS)[number];
type AmountField = Exclude<keyof ChildInvestmentIncomeFactValue, AnswerField>;
type ChildAmounts = Partial<Record<AmountField, number>>;

const STATE = "CA";

/* State tax withheld counts when the form names California, or no state. */
const californiaWithholding = (form: InterestFactValue) =>
  form.box15 === undefined || form.box15.trim().toUpperCase() === STATE ? form.box17 : undefined;

export function interestAmounts(form: InterestFactValue): ChildAmounts {
  return {
    taxableInterest: addCents(form.box1, form.box3),
    usObligationInterest: form.box3,
    taxExemptInterest: form.box8,
    privateActivityBondInterest: form.box9,
    federalTaxWithheld: form.box4,
    stateTaxWithheld: californiaWithholding(form),
  };
}

/* Box 11 does not say how much is private activity bond interest: ingest-1099-oid asks. */
export interface ChildOidFormValue extends OidFactValue {
  privateActivityOid?: number;
}

/* The OID as printed less box 6: no question asks whether it is right for a child. */
export const oidAmounts = (form: ChildOidFormValue): ChildAmounts =>
  interestAmounts({
    payerName: form.payerName,
    ...interestBoxesOf(form, printedOid(form) - (form.box6 ?? 0)),
    box9: form.privateActivityOid,
  });

export function dividendAmounts(form: DividendFactValue): ChildAmounts {
  return {
    ordinaryDividends: form.box1a,
    qualifiedDividends: form.box1b,
    capitalGainDistributions: form.box2a,
    unrecapturedSection1250Gain: form.box2b,
    collectiblesGain: form.box2d,
    federalTaxWithheld: form.box4,
    taxExemptInterest: form.box12,
    privateActivityBondInterest: form.box13,
  };
}

/* The boxes with an amount that the child's fact has no field for. */
const NOT_CARRIED: Record<ChildForm, string[]> = {
  "1099-INT": ["box2", "box5", "box6", "box10", "box11", "box12", "box13"],
  "1099-DIV": ["box3", "box5", "box6", "box7", "box9", "box10"],
  "1099-OID": ["box3", "box5", "box9", "box10"],
};

export function boxesNotOnChildFact({ form, value }: ChildFormValue): string[] {
  /* The premium of a tax-exempt bond is off its interest already (interestBoxesOf). */
  const taken = form === "1099-OID" && oidKindOf(value as OidFactValue) === "exempt" ? "box10" : "";
  return Object.entries(value)
    .filter(([box, amount]) => NOT_CARRIED[form].includes(box) && box !== taken && amount)
    .map(([box]) => box);
}

/* A sum in cents, so 0.1 + 0.2 stays 0.3; undefined when no amount is a number. */
function addCents(...amounts: Array<number | undefined>): number | undefined {
  const numbers = amounts.filter((amount): amount is number => typeof amount === "number");
  if (numbers.length === 0) return undefined;
  return numbers.reduce((total, amount) => total + Math.round(amount * 100), 0) / 100;
}

function addAmounts(left: ChildAmounts, right: ChildAmounts): ChildAmounts {
  const fields = [...new Set([...Object.keys(left), ...Object.keys(right)])] as AmountField[];
  return Object.fromEntries(
    fields
      .map((field) => [field, addCents(left[field], right[field])] as const)
      .filter(([, amount]) => amount !== undefined),
  );
}

export interface ChildFormValue {
  form: ChildForm;
  value: InterestFactValue | DividendFactValue | ChildOidFormValue;
}

function amountsOf({ form, value }: ChildFormValue): ChildAmounts {
  if (form === "1099-INT") return interestAmounts(value as InterestFactValue);
  if (form === "1099-OID") return oidAmounts(value as ChildOidFormValue);
  return dividendAmounts(value as DividendFactValue);
}

const answersOf = (previous: ChildInvestmentIncomeFactValue | undefined) =>
  Object.fromEntries(
    ANSWER_FIELDS.filter((field) => previous?.[field] !== undefined).map((field) => [
      field,
      previous?.[field],
    ]),
  ) as Pick<ChildInvestmentIncomeFactValue, AnswerField>;

/* The child's fact: the sum of every form, and the answers the last fact held. */
export function childIncomeOf(
  previous: ChildInvestmentIncomeFactValue | undefined,
  forms: ChildFormValue[],
): ChildInvestmentIncomeFactValue {
  return { ...forms.map(amountsOf).reduce(addAmounts, {}), ...answersOf(previous) };
}

/* The latest row of each key, from rows newest first. */
const latestByKey = (rows: TaxFactRow[]): TaxFactRow[] => [
  ...new Map([...rows].reverse().map((row) => [row.key, row])).values(),
];

async function childRows(ctx: IngestCtx, dependentSlug: string) {
  const rows = latestByKey(
    await listFacts(ctx.scope, { taxYear: ctx.year, category: CATEGORY, limit: null }),
  );
  const childKey = makeChildInvestmentIncomeFactKey(dependentSlug);
  const previous = rows.find((row) => row.key === childKey)?.value as
    ChildInvestmentIncomeFactValue | undefined;
  return { rows, previous };
}

async function requireDependent(ctx: IngestCtx, dependentSlug: string): Promise<void> {
  const key = makeDependentFactKey(dependentSlug);
  if ((await listFactsByKeys(ctx.scope, ctx.year, [key])).length > 0) return;
  throw new Error(
    `No dependent ${dependentSlug}: nothing was recorded. Record the child with record-dependent first, then pass the dependentId it returns as dependentSlug.`,
  );
}

/* Form 1099-OID box 8 below zero: it offsets the bond's interest, and Form 8814 has no line for the rest. */
const DEFLATION_OVER_INTEREST =
  "Nothing was recorded: the negative box 8 (a deflation adjustment) is more than the child's U.S. Treasury interest. If a 1099-INT has that interest in box 3, record it first. If there is none, Form 8814 cannot take the rest: tell the user that the child must file a return, and that a CPA must figure the loss.";

const CALIFORNIA_ANSWER = "taxExemptInterestTaxedByCalifornia" satisfies AnswerField;

/*
 * The parents' answer about the child's tax-exempt interest, taken back when a
 * form changes that interest: the answer does not count it, and FTB 3803 waits
 * for a new one.
 */
function takeBackCaliforniaAnswer(
  before: ChildInvestmentIncomeFactValue | undefined,
  income: ChildInvestmentIncomeFactValue,
): { income: ChildInvestmentIncomeFactValue; askAgain?: string[] } {
  const { [CALIFORNIA_ANSWER]: answer, ...unanswered } = income;
  const same = (before?.taxExemptInterest ?? 0) === (income.taxExemptInterest ?? 0);
  return answer === undefined || same
    ? { income }
    : { income: unanswered, askAgain: [CALIFORNIA_ANSWER] };
}

/* The child's fact added up again, with these forms in place of what their keys held. */
async function childIncomeWith(
  ctx: IngestCtx,
  dependentSlug: string,
  form: ChildForm,
  placed: FactInput[],
) {
  const { rows, previous } = await childRows(ctx, dependentSlug);
  const keys = new Set(placed.map(({ key }) => key));
  const others = rows
    .filter((row) => !keys.has(row.key))
    .flatMap((row) => {
      const each = childFormOf(dependentSlug, row.key);
      return each ? [{ form: each, value: row.value as ChildFormValue["value"] }] : [];
    });
  const given = placed.map(({ value }) => ({ form, value: value as ChildFormValue["value"] }));
  const all = [...others, ...given];
  const income = childIncomeOf(previous, all);
  const hasOid = all.some((entry) => entry.form === "1099-OID");
  const taken = hasOid ? takeBackCaliforniaAnswer(previous, income) : { income };
  if (hasOid && (taken.income.usObligationInterest ?? 0) < 0)
    throw new Error(DEFLATION_OVER_INTEREST);
  return taken;
}

interface ChildForms extends Pick<IngestedDocument, "name" | "eachIsAForm"> {
  form: ChildForm;
  /* Each form's id, from the account's slug, and its boxes. */
  forms: { id: string; value: ChildFormValue["value"] }[];
}

/* Records the forms as printed and the child's fact added up again, in one transaction. */
export async function recordChildForms(
  ctx: IngestCtx,
  input: FormInput,
  dependentSlug: string,
  { form, forms, name, eachIsAForm }: ChildForms,
): Promise<{
  factKey: string;
  /* The id of each form, as recorded. */
  ids: string[];
  boxesNotOnChildFact: string[];
  askAgain?: string[];
  note?: string;
}> {
  await requireDependent(ctx, dependentSlug);
  const factKey = makeChildInvestmentIncomeFactKey(dependentSlug);
  const keyOf = (id: string) => childFormFactKey(dependentSlug, form, id);
  let askAgain: string[] | undefined;
  const { factKeys, note } = await recordDocument(ctx, input, {
    name: `The child's ${name}`,
    facts: forms.map(({ id, value }) => ({ category: CATEGORY, key: keyOf(id), value })),
    eachIsAForm,
    keyOf,
    isForm: (key) => childFormOf(dependentSlug, key) === form,
    alongside: async (_, placed) => {
      const child = await childIncomeWith(ctx, dependentSlug, form, placed);
      askAgain = child.askAgain;
      return [{ category: CATEGORY, key: factKey, value: child.income }];
    },
  });
  const notTaken = forms.flatMap(({ value }) => boxesNotOnChildFact({ form, value }));
  return {
    factKey,
    ids: factKeys.map((key) => idIn(key, keyOf)),
    boxesNotOnChildFact: [...new Set(notTaken)],
    askAgain,
    note,
  };
}

export const dependentSlugField = z
  .string()
  .optional()
  .describe(
    "Only for a form whose recipient is the user's dependent child (Form 8814): the dependentId record-dependent returned for the child. The form then goes on the child's investment income, not the user's. Leave it out for the user's or spouse's own form.",
  );

export const boxesNotOnChildFactField = z
  .array(z.string())
  .optional()
  .describe("A child's form only: boxes with an amount that Form 8814 does not take");

export const recordChildInvestmentAnswers = createTool({
  id: "record-child-investment-answers",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Record the parents' answers for a child's interest and dividends (Form 8814, FTB 3803). Pass only the answers the user gave; the child's amounts from the 1099s stay.",
  inputSchema: z.object({
    year: z.number().int(),
    dependentSlug: z.string().describe("The dependentId record-dependent returned for the child"),
    hadOtherIncome: z
      .boolean()
      .optional()
      .describe("The child had income other than interest and dividends (wages, for example)"),
    estimatedTaxPaid: z
      .boolean()
      .optional()
      .describe("Federal estimated tax was paid for 2025 under the child's name and SSN"),
    californiaEstimatedTaxPaid: z
      .boolean()
      .optional()
      .describe("California estimated tax was paid for 2025 under the child's name"),
    taxExemptInterestTaxedByCalifornia: z
      .number()
      .optional()
      .describe(
        "The part of the child's tax-exempt interest that California taxes: interest on another state's bonds, and a fund's exempt-interest dividends (box 12) whole, unless its statement says that at least 50% of its assets are in California and tax-exempt U.S. obligations: then only the part from other states' bonds",
      ),
    notElectedOnForm8814: z
      .boolean()
      .optional()
      .describe(
        "True when the parents do not report this child's income on Form 8814 (the child files a return), though they report another child's",
      ),
    usObligationDividends: z
      .number()
      .optional()
      .describe(
        "The part of the child's ordinary dividends (1099-DIV box 1a) that a fund paid from U.S. government obligations and California exempts, from the fund's year-end statement",
      ),
    nomineeInterest: z
      .number()
      .optional()
      .describe(
        "The part of the child's taxable interest received as a nominee for another person",
      ),
    nomineeOrdinaryDividends: z
      .number()
      .optional()
      .describe(
        "The part of the child's ordinary dividends received as a nominee for another person",
      ),
    nomineeCapitalGainDistributions: z
      .number()
      .optional()
      .describe(
        "The part of the child's capital gain distributions received as a nominee for another person",
      ),
    notElectedOnFtb3803: z
      .boolean()
      .optional()
      .describe(
        "True when the parents report another child's income on FTB 3803 but not this child's",
      ),
    filesJointReturn: z.boolean().optional().describe("The child files a joint return for 2025"),
    livedWithOtherParent: z
      .boolean()
      .optional()
      .describe(
        "An unmarried parent: the child's other parent, not married to the user, lived with the user and the child during the year",
      ),
    higherTaxableIncome: z
      .boolean()
      .optional()
      .describe(
        "Form 8814: the user's federal taxable income is higher than that of the child's other parent (or of the user's spouse on a separate return)",
      ),
    spouseIsOtherParent: z
      .boolean()
      .optional()
      .describe("On a joint return: the user's spouse is the child's other parent"),
    higherCaliforniaTaxableIncome: z
      .boolean()
      .optional()
      .describe(
        "The user's California taxable income is higher than the spouse's or RDP's on a separate return, or than the other parent's when unmarried parents lived together with the child",
      ),
    sourceNote: z.string().default("Answers stated by the user"),
  }),
  outputSchema: z.object({ factKey: z.string() }),
  execute: async (input, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const { year, sourceNote, dependentSlug, ...answers } = input;
    const ctx: IngestCtx = { scope, userId, filingId, year, sourceNote };
    await requireDependent(ctx, dependentSlug);
    const factKey = makeChildInvestmentIncomeFactKey(dependentSlug);
    await inTurn(async () => {
      const { previous } = await childRows(ctx, dependentSlug);
      await recordIngestFact(ctx, CATEGORY, factKey, { ...previous, ...answers });
    });
    return { factKey };
  },
});
