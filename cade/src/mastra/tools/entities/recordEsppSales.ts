import { createTool } from "@mastra/core/tools";
import {
  ESPP_SALES_CATEGORY,
  getEsppPurchases,
  makeEsppIncomeInW2FactKey,
  makeEsppSalesFactKey,
  readEsppSales,
  type EsppPurchase,
  type EsppSalesFactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { inTurn } from "../../db/inTurn";
import { listFactsByKeys, recordFacts } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import { isSame } from "../ingest/compareForms";
import { factRow, type IngestCtx } from "../ingest/ingestShared";

const saleInput = z.object({
  tradeKey: z
    .string()
    .describe(
      "The sale's fact key, account.<accountSlug>.trades.<tradeId>, from the accountSlug and tradeIds ingest-1099-b returned",
    ),
  shares: z
    .number()
    .positive()
    .describe("How many shares of this purchase the sale holds, as the broker counts them"),
  splitRatio: z
    .number()
    .positive()
    .optional()
    .describe(
      "Only when the stock split between the purchase and this sale: new shares for one old share (10 for a 10-for-1 split). Omit otherwise.",
    ),
});

/*
 * The answer says how much of the W-2 is income from the sales that were on file
 * when it was given. A sale that comes in or goes after it makes other income, so
 * a null takes the answer back, a 0 too, and the engine asks for it again.
 */
async function answersBefore(ctx: IngestCtx, purchases: EsppPurchase[]) {
  const keys = purchases.map((purchase) => makeEsppIncomeInW2FactKey(purchase.employerSlug));
  const given = await listFactsByKeys(ctx.scope, ctx.year, keys);
  return given
    .filter((fact) => fact.value !== null)
    .map(({ category, key }) => ({
      category,
      key,
      value: null,
      sourceNote: "Taken back: the sales of plan shares changed after it",
    }));
}

export const recordEsppSales = createTool({
  id: "record-espp-sales",
  requestContextSchema: cadeRequestContextSchema,
  description:
    "Record what happened in the tax year to the shares of one Form 3922 (one purchase through an employee stock purchase plan). Pass every sale of those shares, or an empty list when none were sold. A new call for the same form replaces the earlier answer, so pass all of its sales each time. Ingest the Form 3922 and the 1099-B first.",
  inputSchema: z.object({
    year: z.number().int(),
    purchaseKey: z
      .string()
      .describe(
        "The factKey ingest-3922 returned: the pending key without its leading 'espp.sales.'",
      ),
    sales: z.array(saleInput).describe("Empty when the user sold none of these shares this year"),
    otherDisposition: z
      .boolean()
      .describe(
        "True when any of these shares left the user another way this year: a gift, a donation to a charity, or a transfer to someone other than their spouse; or the user died owning some. Ask; do not assume.",
      ),
    sourceNote: z.string().describe("Where this came from: the user's words, the 1099-B"),
  }),
  outputSchema: z.object({
    factKey: z.string(),
    askAgain: z
      .array(z.string())
      .optional()
      .describe(
        "The answer about the W-2 did not count this change, so it is taken back. When `pendingFacts` lists the key, ask again, about all the sales of this employer's plan shares.",
      ),
  }),
  execute: async (input, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const { year, purchaseKey, sales, otherDisposition, sourceNote } = input;
    const ctx = { scope, userId, filingId, year, sourceNote };
    const factKey = makeEsppSalesFactKey(purchaseKey);
    const keys = [purchaseKey, ...sales.map((sale) => sale.tradeKey)];
    return inTurn(async () => {
      /* A null is a form taken back. */
      const facts = (await listFactsByKeys(scope, year, [...keys, factKey])).filter(
        (fact) => fact.value !== null,
      );
      const valueOf = (key: string) => facts.find((fact) => fact.key === key)?.value;
      const unknown = keys.filter((key) => valueOf(key) === undefined);
      if (unknown.length > 0) {
        throw new Error(
          `Nothing recorded: no fact on file for ${unknown.join(", ")}. Ingest the Form 3922 and the 1099-B first, and pass the keys they returned.`,
        );
      }
      const value: EsppSalesFactValue = { sales, otherDisposition };
      const takenBack = isSame(readEsppSales(valueOf(factKey))?.sales, sales)
        ? []
        : await answersBefore(ctx, getEsppPurchases(facts));
      const answer = { category: ESPP_SALES_CATEGORY, key: factKey, value };
      await recordFacts(
        scope,
        [answer, ...takenBack].map((fact) => factRow(ctx, fact)),
      );
      return {
        factKey,
        ...(takenBack.length > 0 && { askAgain: takenBack.map((fact) => fact.key) }),
      };
    });
  },
});
