/*
 * The sales of one 1099-B or 1099-DA call against the sales already on the
 * return. A long statement takes several calls, and each adds to the earlier
 * ones. So a sale that looks like a recorded one is one of three things: the
 * same sale sent again, a correction, or another lot sold the same day in the
 * same quantity. Only the statement can tell the last two apart: the tool then
 * records nothing and says how to call again.
 */

import {
  makeForm8949BoxDecisionKey,
  parseTradeFact,
  type Form8949Box,
  type TradeFact,
  type TradeFactValue,
} from "@openreturn/engine/facts";
import { listDecisions } from "../../db/aiDecisions";
import type { Scope } from "../../db/appDb";
import { listFacts } from "../../db/taxFacts";
import { slugify } from "./ingestShared";

/* A sale of the call. Its trade holds the base id until it gets one no other sale has. */
export interface Sale {
  trade: TradeFactValue;
  box: Form8949Box;
  /* The id of the recorded sale it replaces. */
  corrects?: string;
}

/* A sale on the return, with the value of its box decision. */
export interface RecordedSale extends TradeFact {
  box: unknown;
}

/* "06/02/25" and "6/2/2025" are one day: two readings of a statement give one id. */
const dayOf = (date: string): string => {
  const match = /^(\d{1,2})\/(\d{1,2})\/(?:20)?(\d{2})$/.exec(date.trim());
  if (!match) return slugify(date);
  const [, month, day, year] = match;
  return `20${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
};

/* The security, the sale date and the quantity: the id of the first such sale. */
export const baseTradeId = (trade: Partial<TradeFactValue>): string => {
  const security = slugify(trade.symbol || trade.cusip || trade.description || "");
  return `${security}-${dayOf(trade.dateSold ?? "")}-q${trade.quantity ?? "none"}`;
};

/* Every sale on the return, in the latest version of its fact. */
export async function salesOnReturn(scope: Scope): Promise<TradeFact[]> {
  const newestFirst = await listFacts(scope, { category: "investment_income", limit: null });
  const latest = new Map(newestFirst.reverse().map((fact) => [fact.key, fact]));
  return [...latest.values()].flatMap((fact) => parseTradeFact(fact) ?? []);
}

/*
 * The recorded sales of the account that a sale of the call can be: the ones it
 * shares a base id with, and the one it corrects. A slug saved with a dot is
 * the account too: `slug` is the clean form of it.
 */
export function recordedSales(
  scope: Scope,
  onReturn: TradeFact[],
  slug: string,
  sales: Sale[],
): Promise<RecordedSale[]> {
  const ids = new Set(sales.flatMap(({ trade, corrects }) => [trade.tradeId, corrects]));
  const candidates = onReturn.filter(
    ({ accountSlug, tradeId, trade }) =>
      [accountSlug, slugify(accountSlug)].includes(slug) &&
      (ids.has(tradeId) || ids.has(baseTradeId(trade))),
  );
  return Promise.all(
    candidates.map(async (sale) => {
      const decisionKey = makeForm8949BoxDecisionKey(sale.tradeId);
      const [box] = await listDecisions(scope, { decisionKey, limit: 1 });
      return { ...sale, box: box?.decision };
    }),
  );
}

/*
 * What makes two rows one sale. The name, the CUSIP and the format of a date
 * can differ between two readings of one row.
 */
const figuresOf = ({
  trade,
  box,
}: Pick<RecordedSale, "trade" | "box">): Record<string, unknown> => ({
  ...trade,
  box,
  tradeId: baseTradeId(trade),
  dateAcquired: dayOf(trade.dateAcquired ?? ""),
  dateSold: undefined,
  description: undefined,
  cusip: undefined,
  symbol: undefined,
});

/* "proceeds 3000 recorded, 3100 in this call" for each figure that differs; empty for one and the same sale. */
function differences(recorded: RecordedSale, sale: Sale): string {
  const [before, now] = [figuresOf(recorded), figuresOf(sale)];
  const text = (figure: unknown) => (figure === undefined ? "blank" : String(figure));
  return Object.keys({ ...before, ...now })
    .filter((field) => before[field] !== now[field])
    .map((field) => `${field} ${text(before[field])} recorded, ${text(now[field])} in this call`)
    .join("; ");
}

/* The recorded sales that the call corrects, by id. */
function correctedSales(sales: Sale[], recorded: RecordedSale[]): Map<string, RecordedSale> {
  const ids = sales.flatMap((sale) => sale.corrects ?? []);
  const byId = new Map(recorded.map((each) => [each.tradeId, each]));
  const wrong = ids.filter((id, i) => !byId.has(id) || ids.indexOf(id) !== i);
  if (wrong.length > 0) {
    throw new Error(
      `Nothing was recorded. corrects takes the id of a recorded sale of this account, and each id once: check ${wrong.join(", ")}. list-tax-facts, category investment_income, shows the recorded sales: the id is what follows ".trades." in the key.`,
    );
  }
  return new Map(ids.map((id) => [id, byId.get(id)!]));
}

const HOW_TO_CALL_AGAIN = `Read the statement again, then call again. For each sale above:
- It is recorded and right: leave it out.
- It corrects the recorded sale: add corrects with the recorded id to it.
- It is another lot, which the statement lists besides the recorded one: pass additionalLots: true. When the rows have the same amounts, send all of them in that call, the recorded one too.
Any other sale of this call counts as new. If it is a recorded sale whose security, sale date or quantity was wrong, add corrects with that sale's id to it.`;

/*
 * The recorded sale that each sale of the call is or corrects, or undefined for
 * a sale to add. One for one: two identical rows of a call are two sales. A
 * recorded sale is never added again, so a call that comes twice counts once.
 * Throws when a call that adds a sale also has one like a recorded sale, unless
 * the caller says that the statement lists both (additionalLots).
 */
export function matchSales(
  sales: Sale[],
  recorded: RecordedSale[],
  additionalLots: boolean,
): (RecordedSale | undefined)[] {
  const corrected = correctedSales(sales, recorded);
  const others = recorded.filter((each) => !corrected.has(each.tradeId));
  const left = [...others];
  const matches = sales.map((sale) => {
    if (sale.corrects !== undefined) return corrected.get(sale.corrects);
    const index = left.findIndex((each) => differences(each, sale) === "");
    return index < 0 ? undefined : left.splice(index, 1)[0];
  });
  if (additionalLots || !matches.includes(undefined)) return matches;

  const alike = sales.flatMap((sale, i) => {
    if (sale.corrects !== undefined) return [];
    const lots = others.filter((each) => baseTradeId(each.trade) === sale.trade.tradeId);
    const [first] = matches[i] === undefined ? lots : [matches[i]];
    if (first === undefined) return [];
    const { description, dateSold } = sale.trade;
    const more = lots.length > 1 ? `, one of ${lots.length} such sales` : "";
    return `- "${description}" sold ${dateSold}: recorded as ${first.tradeId}${more} (${differences(first, sale) || "the same amounts"}).`;
  });
  if (alike.length === 0) return matches;
  throw new Error(
    ["Nothing was recorded. The return already has:", ...alike, HOW_TO_CALL_AGAIN].join("\n"),
  );
}

export const repeatedSalesNote = (tradeIds: string[]): string =>
  `Already recorded with the same amounts, so not recorded again: ${tradeIds.join(", ")}. If the statement lists one of these sales more than once, send all of its identical rows in one call with additionalLots: true.`;
