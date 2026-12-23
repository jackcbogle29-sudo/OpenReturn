/*
 * What the partnership and S corporation K-1s add to Schedule 1 lines 8c and 8z.
 *
 * Line 8c: a partnership's canceled debt (box 11 code E), "included in your
 * gross income (Schedule 1 (Form 1040), line 8c)"
 * (irs-1065k1-inst-2025::sec::box-11-other-income-loss::b02). The exclusions of
 * section 108 are the partner's own (Form 982), and no fact claims one for a
 * K-1: with an exclusion on the return for another debt the line is a gap, else
 * the whole amount is income (passThrough/QUESTIONS.md item 53).
 *
 * Line 8z: portfolio income that the entity's statement names and no other line
 * takes ("Use line 8z to report any taxable income not reported elsewhere on
 * your return or other schedules", irs-1040-inst-2025::sec::line-8z::b01).
 */

import type { OtherIncomeItem } from "../../facts/index.js";
import type { LineAmount } from "../../lineAmount.js";
import { roundDollars, sum } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import { unsupported, type Unsupported } from "../../types.js";
import { figuredPart, type Figured } from "../4952/otherIncome.js";
import { resolve982Info } from "../982/resolveInfo.js";
import {
  k1EntitiesWithRoute,
  receivedOnReturn,
  type Receipt,
  type ReceivedItem,
} from "../passThrough/receipts.js";

export interface K1ScheduleOneIncome {
  /* Line 8c's part, cents kept. */
  canceledDebt: Figured;
  /* Line 8z's part, and its entries, in whole dollars. */
  portfolio: Figured;
  portfolioItems: OtherIncomeItem[];
}

const WITH_FORM_982 =
  "A Schedule K-1 has cancellation of debt income, and Form 982 excludes another canceled debt on this return. Whether the exclusion covers the partnership's debt too is not known, so Schedule 1 line 8c needs a preparer.";

const NEGATIVE_DEBT =
  "A Schedule K-1 has a negative amount of canceled debt (box 11 code E), which is not income of Schedule 1 line 8c: check the K-1's statement.";

/* An amount as line 8z lists it, so that the line is the sum of its list. */
const inDollars = ({ item }: ReceivedItem): number => sum(roundDollars(item.amount));

/* A receipt's total, or what holds it. */
function figuredFrom(
  receipt: Receipt,
  amountOf: (received: ReceivedItem) => number = ({ item }) => item.amount ?? 0,
): Figured {
  if (receipt.kind === "waiting") return { waitsOn: receipt.factKeys };
  if (receipt.kind === "unsupported") return { waitsOn: [], gap: receipt.reason };
  return { waitsOn: [], amount: sum(...receipt.items.map(amountOf)) };
}

/* Line 8c's part. */
function canceledDebtOf(inputs: ResolverInputs): Figured {
  const debt = figuredFrom(receivedOnReturn(inputs, "schedule_1_line_8c"));
  const amount = debt.amount ?? 0;
  if (amount < 0) return { waitsOn: [], gap: NEGATIVE_DEBT };
  const files982 = amount > 0 && resolve982Info(inputs).mustFile?.["form-982"]?.value === true;
  return files982 ? { waitsOn: [], gap: WITH_FORM_982 } : debt;
}

export function k1ScheduleOneIncome(inputs: ResolverInputs): K1ScheduleOneIncome {
  const portfolio = receivedOnReturn(inputs, "schedule_1_line_8z");
  const items = portfolio.kind === "received" ? portfolio.items : [];
  return {
    canceledDebt: canceledDebtOf(inputs),
    portfolio: figuredFrom(portfolio, inDollars),
    portfolioItems: items.map((received) => ({
      description: received.item.description ?? `Portfolio income, ${received.entity.name}`,
      amount: inDollars(received),
    })),
  };
}

/* Schedule 1 files for such an item, and while one waits or is a gap. */
export function k1ScheduleOneFallback(inputs: ResolverInputs) {
  const received = [
    ...k1EntitiesWithRoute(inputs, "schedule_1_line_8c"),
    ...k1EntitiesWithRoute(inputs, "schedule_1_line_8z"),
  ];
  return {
    rule: "fallback: a Schedule K-1 with canceled debt (line 8c) or other portfolio income (line 8z)",
    value: received.length > 0,
    triggeredByFactKeys: [...new Set(received.map(({ entity }) => entity.key))],
  };
}

/* The part of line 8c from the K-1s: 0 with none, its gap, or blank while it waits. */
export const k1CanceledDebt = (income: K1ScheduleOneIncome | undefined): LineAmount =>
  figuredPart(income?.canceledDebt);

/* Line 8z with the K-1s' portfolio income; a line that is already unsupported stays so. */
export function withK1PortfolioIncome(
  income: K1ScheduleOneIncome | undefined,
  own: number | Unsupported | undefined,
): LineAmount {
  const part = figuredPart(income?.portfolio);
  if (typeof own === "object" || part === 0) return own;
  return typeof part === "number" ? sum(own, part) : part;
}

/* Line 9, and line 10 with it, holds while a K-1's part of line 8c or 8z waits or is a gap. */
export function k1IncomeHold(
  income: K1ScheduleOneIncome | undefined,
): Unsupported | "waiting" | undefined {
  const parts = [income?.canceledDebt, income?.portfolio];
  const gap = parts.find((part) => part?.gap !== undefined)?.gap;
  if (gap !== undefined) return unsupported(gap);
  return parts.some((part) => (part?.waitsOn ?? []).length > 0) ? "waiting" : undefined;
}
