import { createTool } from "@mastra/core/tools";
import { z } from "zod";
import { cadeRequestContextSchema } from "../../server/requestContext";
import { accountSlugFor, statementContext, statementFields } from "./ingestShared";
import { ingestTrades, TradeInputSchema } from "./ingestTrades";
import { WHERE_IDS_ARE } from "./recordedSales";

/*
 * Past about 20 trades, local models broke the call's nesting about half the time.
 * Trade ids come from each sale's content, so repeated calls add up; what happens to
 * a sale that looks like a recorded one is in recordedSales.ts.
 */

export const MAX_TRADES_PER_CALL = 20;

/*
 * The other ingest tools take the key of a recorded form in corrects. Here a
 * correction names its sale, and a dropped corrects would add the corrected
 * sale: the schema lets it through, so that the call can say so.
 */
function refuseCorrects(
  input: Record<string, unknown> & { trades: Record<string, unknown>[] },
): void {
  if (![input, ...input.trades].some((each) => each.corrects)) return;
  throw new Error(
    `Nothing was recorded. This tool takes no corrects: it corrects sale by sale. Call again without it, with only the sales that changed, and in each the correctsTradeId of the recorded sale it replaces. ${WHERE_IDS_ARE}`,
  );
}

export const ingest1099B = createTool({
  id: "ingest-1099-b",
  requestContextSchema: cadeRequestContextSchema,
  description: `Ingest the sales on a 1099-B (standalone, or the 1099-B section of a consolidated statement) or a 1099-DA. Pass at most ${MAX_TRADES_PER_CALL} sales per call. For more, call again with the next ${MAX_TRADES_PER_CALL} and the same payer and accountSlug; each call adds to the earlier ones. A sale that is already recorded with the same amounts still counts once; one that looks like a recorded sale with other amounts gives an error that says how to call again. To correct recorded sales, send only those sales, each with its correctsTradeId.`,
  inputSchema: z.looseObject({
    ...statementFields,
    form: z
      .enum(["1099-B", "1099-DA"])
      .describe(
        "1099-DA for digital asset sales; the tool then answers the 1040 digital asset question (Yes).",
      ),
    trades: z
      .array(TradeInputSchema.loose())
      .describe(`One entry per sale, at most ${MAX_TRADES_PER_CALL} per call.`),
    additionalLots: z
      .boolean()
      .optional()
      .describe(
        "True when the statement lists sales of this call besides the recorded ones they look like. A statement with several sales of one security on one day needs it on each call after the first, never on the first. Omit otherwise; an error says when a sale looks like a recorded one.",
      ),
  }),
  outputSchema: z.object({
    accountSlug: z.string(),
    factsWritten: z.number(),
    decisionsWritten: z.number(),
    tradeIds: z.array(z.string()),
    note: z
      .string()
      .optional()
      .describe("Sales that the return already had, and that still count once"),
  }),
  execute: async (input, context) => {
    refuseCorrects(input);
    /* No sales: write nothing, so has_reportable_sales stays unrecorded. */
    if (input.trades.length === 0)
      return {
        accountSlug: accountSlugFor(input),
        factsWritten: 0,
        decisionsWritten: 0,
        tradeIds: [],
      };
    const { ctx, slug } = await statementContext(input, context, input.form);
    const ingested = await ingestTrades(ctx, slug, input.trades, input.payer.name, {
      digitalAsset: input.form === "1099-DA",
      additionalLots: input.additionalLots,
    });
    return { accountSlug: slug, ...ingested };
  },
});
