/*
 * A trust's or estate's net investment income for Form 4952 line 4a: "Also
 * include net investment income from an estate or a trust"
 * (irs-4952-form-2025::sec::part-ii-net-investment-income::b01). The trust
 * states it in box 14 code E of Schedule K-1 (Form 1041) 2025, page 2. Line 4a
 * already holds the K-1's interest (box 1), ordinary dividends (box 2a) and
 * other portfolio income (box 5), so only the part of code E above those is
 * new. A smaller code E takes nothing off: expenses are line 5's, not line
 * 4a's (QUESTIONS.md, "Box 14 code E"). FTB 3526 line 4a names the same income
 * (ca-3526-inst-2025::sec::line-4a::b01).
 */

import { atLeast, sum } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import type { PassThroughEntity, PassThroughItem } from "./items.js";
import type { ItemType } from "./itemTypes.js";
import { receivedOnReturn, type Receipt } from "./receipts.js";

const ON_LINE_4A: ReadonlyArray<ItemType> = [
  "interest",
  "ordinary_dividends",
  "other_portfolio_income",
];

const totalOf = (items: ReadonlyArray<PassThroughItem>) => sum(...items.map((item) => item.amount));

const onLine4a = (entity: PassThroughEntity) =>
  totalOf(entity.items.filter((item) => ON_LINE_4A.includes(item.type)));

/* One amount for each trust K-1 with box 14 code E: the part above its boxes 1, 2a and 5. */
export function trustIncomeAboveBoxes(inputs: ResolverInputs): Receipt {
  const receipt = receivedOnReturn(inputs, "form_4952_line_4a");
  if (receipt.kind !== "received") return receipt;
  const entities = [...new Set(receipt.items.map(({ entity }) => entity))];
  const items = entities.map((entity) => {
    const stated = receipt.items.filter((each) => each.entity === entity).map(({ item }) => item);
    const amount = atLeast(0, sum(totalOf(stated), -onLine4a(entity)));
    return { entity, item: { ...stated[0], amount } };
  });
  return { kind: "received", items };
}
