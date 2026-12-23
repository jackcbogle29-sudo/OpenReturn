/*
 * The investment income a K-1 states for Form 4952 line 4a: code A of box 20
 * (Form 1065) or box 17 (Form 1120-S), "Report this amount on Form 4952, line
 * 4a" (irs-1065k1-inst-2025::sec::box-20-other-information::b01,
 * irs-1120sk1-inst-2025::sec::box-17-other-information::b01), and a trust's
 * box 14 code E (Schedule K-1 (Form 1041) 2025, page 2): "Also include net
 * investment income from an estate or a trust"
 * (irs-4952-form-2025::sec::part-ii-net-investment-income::b01). FTB 3526 line
 * 4a names the same income (ca-3526-inst-2025::sec::line-4a::b01).
 *
 * DECISION (2026-12-23, by the author, passThrough-6): line 4a already holds the
 * K-1's own interest and ordinary dividends (Form 1040 lines 2b and 3b), its
 * royalties (Schedule E Part I) and a trust's box 5, and the stated amount
 * repeats them.
 * - Text A: "Report this amount on Form 4952, line 4a"
 *   (irs-1065k1-inst-2025::sec::box-20-other-information::b01).
 * - Text B: line 4a is "Gross income from property held for investment ... from
 *   interest, ordinary dividends ..., annuities, and royalties. Include
 *   investment income reported to you on Schedule K-1"
 *   (irs-4952-form-2025::sec::part-ii-net-investment-income::b01).
 * The engine adds only the part of the stated amount above them, so each dollar
 * counts once. The same goes for a publicly traded partnership's net gain, which
 * line 4a has by itself (ptpInvestmentIncome.ts; QUESTIONS.md item 58). A smaller
 * stated amount takes nothing off: expenses are line 5's, not line 4a's
 * (QUESTIONS.md, "Box 14 code E").
 */

import { atLeast, sum } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import type { PassThroughEntity, PassThroughItem } from "./items.js";
import type { ItemType } from "./itemTypes.js";
import { ptpNetIncome } from "./ptpInvestmentIncome.js";
import { receivedAmounts, receivedOnReturn, type Receipt } from "./receipts.js";
import { tradingItemsOf } from "./tradingResults.js";

/* The items line 4a takes by themselves; only a trust's other portfolio income is one (Schedule E Part III). */
const ON_LINE_4A: ReadonlyArray<ItemType> = ["interest", "ordinary_dividends", "royalties"];
const ON_LINE_4A_OF_A_TRUST: ReadonlyArray<ItemType> = [...ON_LINE_4A, "other_portfolio_income"];

const totalOf = (items: ReadonlyArray<PassThroughItem>) => sum(...items.map((item) => item.amount));

function onLine4a({ form, items }: PassThroughEntity): number {
  const types = form === "1041" ? ON_LINE_4A_OF_A_TRUST : ON_LINE_4A;
  return totalOf(items.filter((item) => types.includes(item.type)));
}

const gainsOf = (items: ReadonlyArray<PassThroughItem>) =>
  sum(...items.map((item) => atLeast(0, item.amount)));

/* The gains that line 4d takes by themselves, each above 0: a trading fund's (tradingResults.ts). */
const onLine4d = (entity: PassThroughEntity) => gainsOf(tradingItemsOf(entity));

/*
 * One amount for each K-1 that states its investment income: the part above the
 * boxes on line 4a. One printed "STMT" waits: only a form that reads this asks for it.
 */
export function investmentIncomeAboveBoxes(inputs: ResolverInputs): Receipt {
  const receipt = receivedOnReturn(inputs, "form_4952_line_4a");
  if (receipt.kind !== "received") return receipt;
  const unread = receipt.items.filter(({ item }) => item.amount === undefined);
  if (unread.length > 0) {
    return { kind: "waiting", factKeys: [...new Set(unread.map(({ entity }) => entity.key))] };
  }
  const entities = [...new Set(receipt.items.map(({ entity }) => entity))];
  const netGains = receivedAmounts(ptpNetIncome(inputs));
  const items = entities.map((entity) => {
    const stated = receipt.items.filter((each) => each.entity === entity).map(({ item }) => item);
    const netGain = netGains.filter((each) => each.entity.key === entity.key);
    const onLine = sum(
      onLine4a(entity),
      onLine4d(entity),
      totalOf(netGain.map(({ item }) => item)),
    );
    const amount = atLeast(0, sum(totalOf(stated), -onLine));
    return { entity, item: { ...stated[0], amount } };
  });
  return { kind: "received", items };
}
