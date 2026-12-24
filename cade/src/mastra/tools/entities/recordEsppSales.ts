import { createTool } from "@mastra/core/tools";
import {
  ESPP_SALES_CATEGORY,
  makeEsppSalesFactKey,
  type EsppSalesFactValue,
} from "@openreturn/engine/facts";
import { z } from "zod";
import { listFactsByKeys } from "../../db/taxFacts";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { requireUserContext } from "../core/userContext";
import { recordIngestFact } from "../ingest/ingestShared";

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
  outputSchema: z.object({ factKey: z.string() }),
  execute: async (input, context) => {
    const { scope, userId, filingId } = await requireUserContext(context);
    const { year, purchaseKey, sales, otherDisposition, sourceNote } = input;
    const keys = [purchaseKey, ...sales.map((sale) => sale.tradeKey)];
    /* A null is a form taken back. */
    const facts = (await listFactsByKeys(scope, year, keys)).filter((fact) => fact.value !== null);
    const onFile = new Set(facts.map((fact) => fact.key));
    const unknown = keys.filter((key) => !onFile.has(key));
    if (unknown.length > 0) {
      throw new Error(
        `Nothing recorded: no fact on file for ${unknown.join(", ")}. Ingest the Form 3922 and the 1099-B first, and pass the keys they returned.`,
      );
    }
    const value: EsppSalesFactValue = { sales, otherDisposition };
    const factKey = makeEsppSalesFactKey(purchaseKey);
    const ctx = { scope, userId, filingId, year, sourceNote };
    await recordIngestFact(ctx, ESPP_SALES_CATEGORY, factKey, value);
    return { factKey };
  },
});
