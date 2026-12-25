import { createTool } from "@mastra/core/tools";
import {
  canceledDebtKeyFor1099C,
  DEBT_RELIEF_KEYS,
  getCanceledDebtFacts,
  getForm1099CFacts,
  isForm1099CFactKey,
  readInsolvencyFact,
  readTaxAttributesFact,
  type CanceledDebtFactValue,
  type Form1099CFactValue,
  type InsolvencyFactValue,
  type TaxAttributesFactValue,
  type TaxFactRow,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { inTurn } from "../../db/inTurn";
import { listFacts, recordFacts } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import { factRow, type FactInput, type IngestCtx } from "./ingestShared";

const amount = z.number().finite().nonnegative();

/* Form 982 Part II. Omitted amounts mean none only after the person confirms this. */
const attributes = z
  .object({
    netOperatingLoss: amount.optional(),
    generalBusinessCredit: amount.optional(),
    minimumTaxCredit: amount.optional(),
    netCapitalLoss: amount.optional(),
    passiveActivityLoss: amount.optional(),
    passiveActivityCredit: amount.optional(),
    foreignTaxCredit: amount.optional(),
    depreciableBasis: amount.optional(),
    realPropertyForSaleBasis: amount.optional(),
    otherPropertyBasis: amount.optional(),
    farmLandBasis: amount.optional(),
    otherQualifiedPropertyBasis: amount.optional(),
    depreciableRealPropertyBasis: amount.optional(),
    propertyBasisAfterDischarge: amount.optional(),
    exemptPropertyBasis: amount.optional(),
    moneyAfterDischarge: amount.optional(),
    liabilitiesAfterDischarge: amount.optional(),
    electedDepreciableBasisReduction: amount.optional(),
    treatRealPropertyForSaleAsDepreciable: z.boolean().optional(),
  })
  .strict() satisfies z.ZodType<TaxAttributesFactValue>;

const referrals = {
  principal_residence: "a mortgage on the main home",
  other_business: "a business or rental debt",
  real_property_business: "business real estate debt",
  farm: "a farm debt",
  foreclosure: "a foreclosure",
  repossession: "a repossession",
};

const answers = z
  .object({
    year: z.number().int(),
    form1099CKey: z
      .string()
      .refine(isForm1099CFactKey, "Use the factKey of the recorded Form 1099-C."),
    kind: z
      .enum([
        "personal",
        "principal_residence",
        "other_business",
        "real_property_business",
        "farm",
        "foreclosure",
        "repossession",
      ])
      .optional(),
    amount: amount
      .optional()
      .describe("Only the confirmed share for this return, when different from box 2."),
    title11Case: z.boolean().optional(),
    insolventBefore: z.boolean().optional(),
    totalLiabilities: amount.optional().describe("Total owed immediately before the cancellation"),
    totalAssetsValue: amount
      .optional()
      .describe("Fair market value immediately before the cancellation"),
    taxAttributes: attributes
      .optional()
      .describe("Form 982 Part II. Send {} only after confirming none."),
    confirmSharedTotals: z
      .boolean()
      .optional()
      .describe("Only after the person confirms changing the totals for every debt on that date."),
    confirmSharedAttributes: z
      .boolean()
      .optional()
      .describe("Only after the person confirms changing Form 982 Part II for all debts."),
    withdrawn: z
      .boolean()
      .optional()
      .describe("Only to withdraw a linked answer after the person removed this form."),
  })
  .strict();
type Answers = z.infer<typeof answers>;

function nextAttribute(
  data: TaxAttributesFactValue | undefined,
  bankrupt: boolean,
): string | undefined {
  if (!data)
    return "Do you have unused losses or credits to carry forward, or property whose tax cost could be reduced?";
  const basis =
    (data.depreciableBasis ?? 0) +
    (data.realPropertyForSaleBasis ?? 0) +
    (data.otherPropertyBasis ?? 0);
  if (basis === 0) return;
  if (data.propertyBasisAfterDischarge === undefined)
    return "What was your total tax cost in property just after the debt was canceled?";
  if (data.moneyAfterDischarge === undefined)
    return "How much money did you have just after the debt was canceled?";
  if (data.liabilitiesAfterDischarge === undefined)
    return "How much did you owe just after the debt was canceled?";
  if (bankrupt && data.exemptPropertyBasis === undefined)
    return "What was your tax cost in property protected in bankruptcy?";
}

/* Pub. 4681 (2025), pp. 4–8: personal interest is in box 2. Title 11 comes first. */
function review(input: Answers, form: Form1099CFactValue) {
  const { kind, title11Case, insolventBefore, totalLiabilities, totalAssetsValue } = input;
  if (input.amount !== undefined && input.amount > form.box2)
    throw new Error("Your share cannot exceed box 2.");
  if (!kind) return { next: "What was this debt for?" };
  if (kind !== "personal")
    return { stop: "Ask a CPA to review " + referrals[kind] + " before filing." };
  if (form.box5 === false)
    return { stop: "Ask a CPA to review the debt without personal liability and any collateral." };
  if (title11Case === undefined)
    return {
      next: "Was this debt canceled in a bankruptcy case or under a court-approved bankruptcy plan?",
    };
  if (!title11Case && form.box6 === "A")
    throw new Error("Box 6 says bankruptcy. Check this answer against the form.");
  if (!title11Case && insolventBefore === undefined)
    return {
      next: "Just before cancellation, did you owe more than everything you owned was worth?",
    };
  if (
    !title11Case &&
    !insolventBefore &&
    totalLiabilities !== undefined &&
    totalAssetsValue !== undefined &&
    totalLiabilities > totalAssetsValue
  )
    throw new Error("The totals show you owed more. Check the amounts or answer yes.");
  if (!title11Case && insolventBefore) {
    if (totalLiabilities === undefined)
      return { next: "How much did you owe altogether just before cancellation?" };
    if (totalAssetsValue === undefined)
      return { next: "What was everything you owned worth just before cancellation?" };
    if (totalLiabilities <= totalAssetsValue)
      throw new Error("The totals show you did not owe more. Check the amounts or answer no.");
  }
  if (title11Case || insolventBefore) {
    const next = nextAttribute(input.taxAttributes, title11Case);
    if (next) return { next };
  }
  return undefined;
}

function factsFor(input: Answers, key: string): FactInput[] {
  const { form1099CKey, amount, totalLiabilities, totalAssetsValue, taxAttributes } = input;
  const title11Case = input.title11Case === true;
  const insolventBefore = !title11Case && input.insolventBefore === true;
  const value: CanceledDebtFactValue = {
    form1099CKey,
    kind: "personal",
    amount,
    title11Case,
    insolventBefore,
  };
  const facts: FactInput[] = [{ key, category: "other", value }];
  if (insolventBefore)
    facts.push({
      key: DEBT_RELIEF_KEYS.insolvency,
      category: "other",
      value: { totalLiabilities, totalAssetsValue },
    });
  if (title11Case || insolventBefore)
    facts.push({ key: DEBT_RELIEF_KEYS.taxAttributes, category: "other", value: taxAttributes });
  return facts;
}

const show = (value: number | boolean) =>
  typeof value === "boolean"
    ? value
      ? "yes"
      : "no"
    : "$" + value.toLocaleString("en-US", { maximumFractionDigits: 20 });

function worksheetChanges(old: InsolvencyFactValue, input: Answers): string[] {
  const changes: string[] = [];
  const { totalAssetsValue, totalLiabilities } = input;
  if (totalLiabilities !== undefined && totalLiabilities !== old.totalLiabilities)
    changes.push(`amount owed from ${show(old.totalLiabilities)} to ${show(totalLiabilities)}`);
  if (totalAssetsValue !== undefined && totalAssetsValue !== old.totalAssetsValue)
    changes.push(
      `value of what you owned from ${show(old.totalAssetsValue)} to ${show(totalAssetsValue)}`,
    );
  return changes;
}

function attributeChanges(old: TaxAttributesFactValue, proposed: TaxAttributesFactValue): string[] {
  const changes: string[] = [];
  for (const field of attributes.keyof().options) {
    const none = field === "treatRealPropertyForSaleAsDepreciable" ? false : 0;
    const saved = old[field] ?? none;
    const next = proposed[field] ?? none;
    if (saved === next) continue;
    const label = field.replace(/[A-Z]/g, (letter) => " " + letter.toLowerCase());
    changes.push(`${label} from ${show(saved)} to ${show(next)}`);
  }
  return changes;
}

/*
 * Pub. 4681 (2025), Insolvency Worksheet: one balance sheet immediately before
 * cancellation. Form 982 Part II reduces the return's attributes only once.
 * Check both answers before writing any row, including the new debt itself.
 */
function sharedAnswers(input: Answers, key: string, rows: TaxFactRow[], form: Form1099CFactValue) {
  const others = getCanceledDebtFacts(rows).filter((debt) => debt.key !== key);
  const previous = (key: string) => rows.find((row) => row.key === key)?.value;
  const skip = new Set<string>();
  if (!input.title11Case && input.insolventBefore) {
    const forms = getForm1099CFacts(rows);
    const shared = others.filter(({ value }) => value.insolventBefore && !value.title11Case);
    for (const { value } of shared) {
      const date = value.date ?? forms.get(value.form1099CKey ?? "")?.box1;
      if (!date || !form.box1)
        return {
          stop: "Check both cancellation dates with a CPA before using a shared insolvency worksheet.",
        };
      if (date !== form.box1)
        return {
          stop: "Debts canceled on different dates need separate insolvency worksheets. Ask a CPA to review them.",
        };
    }
    const old = readInsolvencyFact(previous(DEBT_RELIEF_KEYS.insolvency));
    if (old) {
      const changes = worksheetChanges(old, input);
      if (!changes.length) skip.add(DEBT_RELIEF_KEYS.insolvency);
      else if (shared.length && !input.confirmSharedTotals)
        return {
          next: `For all debts canceled on ${form.box1}, should I change the ${changes.join(" and the ")}?`,
        };
    }
  }
  const old = readTaxAttributesFact(previous(DEBT_RELIEF_KEYS.taxAttributes));
  if ((input.title11Case || input.insolventBefore) && input.taxAttributes && old) {
    const changes = attributeChanges(old, input.taxAttributes);
    if (!changes.length) skip.add(DEBT_RELIEF_KEYS.taxAttributes);
    else if (
      !input.confirmSharedAttributes &&
      others.some(({ value }) => value.title11Case || value.insolventBefore)
    )
      return {
        next: "For all debts on Form 982 Part II, should I change " + changes.join(" and ") + "?",
      };
  }
  return { skip };
}

async function save(ctx: IngestCtx, input: Answers) {
  const source = input.form1099CKey;
  const key = canceledDebtKeyFor1099C(source);
  /* Newest first. A withdrawal or correction takes the place of an older answer. */
  const history = await listFacts(ctx.scope, { taxYear: ctx.year, category: "other", limit: null });
  const rows = [...new Map(history.reverse().map((row) => [row.key, row])).values()];
  const form = getForm1099CFacts(rows).get(source);
  if (input.withdrawn) {
    const old = rows.find((row) => row.key === key)?.value as CanceledDebtFactValue | undefined;
    if (form || old?.form1099CKey !== source)
      throw new Error("Only an answer for a removed Form 1099-C can be withdrawn.");
    await recordFacts(ctx.scope, [factRow(ctx, { key, category: "other", value: null })]);
    return { factKey: key };
  }
  if (!form)
    throw new Error("That Form 1099-C is not on this return. Check the filing and form first.");
  const pending = review(input, form);
  if (pending) return pending;
  const checked = sharedAnswers(input, key, rows, form);
  if (!checked.skip) return checked;
  // A repeated answer should not change the debt's place in the ledger.
  const saved = rows.find((row) => row.key === key)?.value;
  const facts = factsFor(input, key).filter((fact) =>
    fact.key === key
      ? JSON.stringify(fact.value) !== JSON.stringify(saved)
      : !checked.skip.has(fact.key),
  );
  if (facts.length)
    await recordFacts(
      ctx.scope,
      facts.map((fact) => factRow(ctx, fact)),
    );
  return { factKey: key };
}

export const recordCanceledDebt = createTool({
  id: "record-canceled-debt",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Check confirmed answers about one recorded Form 1099-C. Repeat with the answers so far. Ask only next. No facts change until the answers are complete.",
  inputSchema: answers,
  outputSchema: z.object({
    factKey: z.string().optional(),
    next: z.string().optional(),
    stop: z.string().optional(),
  }),
  execute: async (data, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const input = answers.parse(data);
    const ctx = {
      scope,
      userId,
      filingId,
      year: input.year,
      sourceNote: "Confirmed answers about Form 1099-C",
    };
    return inTurn(() => save(ctx, input));
  },
});
