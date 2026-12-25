import { createTool } from "@mastra/core/tools";
import {
  canceledDebtKeyFor1099C,
  DEBT_RELIEF_KEYS,
  getForm1099CFacts,
  isForm1099CFactKey,
  type CanceledDebtFactValue,
  type Form1099CFactValue,
  type TaxAttributesFactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { inTurn } from "../../db/inTurn";
import { listFactsByKeys, recordFacts } from "../../db/taxFacts";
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

async function save(ctx: IngestCtx, input: Answers) {
  const source = input.form1099CKey;
  const key = canceledDebtKeyFor1099C(source);
  const rows = await listFactsByKeys(ctx.scope, ctx.year, [source, key]);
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
  await recordFacts(
    ctx.scope,
    factsFor(input, key).map((fact) => factRow(ctx, fact)),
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
