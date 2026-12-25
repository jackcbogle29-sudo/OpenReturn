/*
 * A reading belongs to a document. Only when the person uses it do we know
 * which sales are already on this return, including sales Cade added in chat.
 */
import { z } from "zod";
import type { Scope } from "../../../cade/src/mastra/db/appDb";
import {
  accountSlugFor,
  slugify,
  statementFields,
} from "../../../cade/src/mastra/tools/ingest/ingestShared";
import {
  TradeInputSchema,
  type TradeInput,
} from "../../../cade/src/mastra/tools/ingest/ingestTrades";
import {
  baseTradeId,
  matchSales,
  recordedSales,
  salesOnReturn,
  throwIfInOtherAccount,
  type Sale,
} from "../../../cade/src/mastra/tools/ingest/recordedSales";
import {
  adjustmentWithWashSale,
  washSaleRefusal,
} from "../../../cade/src/mastra/tools/ingest/washSale";
import type { ShelfReading } from "./documentShelf";

const accountSchema = z.object({ ...statementFields, trades: z.array(TradeInputSchema) });

/* A 1099-B row as Cade compares it, before the tool gives new sales their final ids. */
function forComparison(input: TradeInput): Sale {
  const {
    term,
    basisReported,
    notStock,
    contingentPaymentDebt,
    washSaleLossDisallowed,
    correctsTradeId,
    ...row
  } = input;
  const box =
    term === "long_term"
      ? basisReported
        ? "partII.boxD"
        : "partII.boxE"
      : basisReported
        ? "partI.boxA"
        : "partI.boxB";
  const refusal = washSaleRefusal(input, box);
  if (refusal) throw new Error(refusal);
  return {
    box,
    trade: {
      ...row,
      tradeId: baseTradeId(input),
      ...adjustmentWithWashSale(input, box),
      ...(notStock && { noShareCount: true }),
      ...(contingentPaymentDebt && { contingentPaymentDebt: true }),
    },
    correctsTradeId,
  };
}

/*
 * Check every account against the sales from before this file, before writing
 * any of them. Cade's normal cross-account check would otherwise see identical
 * rows of the preceding account in this same file as possible duplicates.
 */
async function checkedAccounts(accounts: ShelfReading[], scope: Scope) {
  const before = await salesOnReturn(scope);
  const checked: ShelfReading[] = [];
  const seen = new Set<string>();
  for (const reading of accounts) {
    const account = accountSchema.parse(reading.input);
    const slug = accountSlugFor(account);
    if (seen.has(slugify(slug))) throw new Error("The accounts could not be told apart.");
    seen.add(slugify(slug));
    const rows = account.trades.map(forComparison);
    const recorded = await recordedSales(scope, before, slug, rows);
    const matches = matchSales(rows, recorded, false);
    const added = rows.filter((_, i) => !matches[i]);
    throwIfInOtherAccount(added, before, slug);
    const additionalLots = checked.length > 0 && added.length > 0;
    checked.push({ ...reading, input: { ...reading.input, additionalLots } });
  }
  return checked;
}

const brokerSales = (reading: ShelfReading) =>
  reading.toolName === "ingest-1099-b" && reading.input?.form === "1099-B";

/* Take one file at a time: another document in this batch can also repeat a sale. */
export async function* readingsWithSalesChecked(
  readings: ShelfReading[],
  scope: Scope,
  failed: Array<{ reading: ShelfReading; problem: string }>,
) {
  const seen = new Set<string>();
  for (const reading of readings) {
    if (!brokerSales(reading)) {
      yield reading;
      continue;
    }
    if (seen.has(reading.documentId)) continue;
    seen.add(reading.documentId);
    const accounts = readings.filter(
      (item) => item.documentId === reading.documentId && brokerSales(item),
    );
    // A prior reader could save additionalLots on the shelf. It cannot speak for this return.
    if (accounts.length === 1) {
      yield { ...reading, input: { ...reading.input, additionalLots: false } };
      continue;
    }
    try {
      yield* await checkedAccounts(accounts, scope);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      failed.push({ reading, problem: "No 1099-B sales from this file were added. " + reason });
    }
  }
}
