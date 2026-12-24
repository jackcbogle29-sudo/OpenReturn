/*
 * A K-1's canceled debt (Schedule 1 line 8c), its ordinary gain or loss on Form
 * 4797 line 10 and its casualty gain on Form 4684 line 34, for Form 8960.
 *
 * Income of a passive or a trading business is net investment income: "other
 * gross income derived from a trade or business"
 * (usc-26-2025::sec::s1411::c-1, (A)(ii); ::c-2). Line 7 adds the canceled debt
 * of one, as "additional NII ... not otherwise specified on lines 1–6"
 * (irs-8960-inst-2025::sec::line-7-other-modifications-to-investment-income::b01);
 * the gains are on line 5a through Schedule 1 line 4 or Form 1040 line 7a.
 * Income of a business the owner works in is not: line 5b takes its gains out.
 * With a rental next to such a business the K-1 does not say which of the two
 * the item is from: a gap. Line 5b also takes out the part of the K-1's capital gains
 * that is from property of such a business, as the owner states it
 * (passThrough/otherFormIncome.ts).
 */

import { businessIsPassive } from "../../facts/kinds/k1Holding.js";
import { roundDollars, sum } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import { describeItem, entityTitle, type PassThroughItem } from "../passThrough/items.js";
import { businessPropertyGain, hasRental } from "../passThrough/otherFormIncome.js";
import { routedOnReturn } from "../passThrough/receipts.js";
import { allowedWithRoute } from "../passThrough/routing.js";

/* What line 7 adds and what line 5b takes out (a gain above 0), whole dollars; the holdings that wait; the gaps. */
export interface K1OtherFormIncome {
  line7: number;
  /* Form 4797 line 10, and Form 4684 line 34. */
  ordinaryGains: number;
  conversionGains: number;
  /* Boxes 8 and 9a, or 7 and 8a, as far as the business's own property. */
  capitalGains: number;
  waitsOn: string[];
  gaps: string[];
}

/* An owner has not said who works in the business, so lines 5b and 7 are not known: line 8 waits. */
export const k1OtherFormIncomeWaits = (income: K1OtherFormIncome | undefined): boolean =>
  (income?.waitsOn ?? []).length > 0;

const totalOf = (items: PassThroughItem[]): number =>
  sum(roundDollars(sum(...items.map((item) => item.amount))));

export function k1OtherFormIncome(inputs: ResolverInputs): K1OtherFormIncome {
  const out: K1OtherFormIncome = {
    line7: 0,
    ordinaryGains: 0,
    conversionGains: 0,
    capitalGains: 0,
    waitsOn: [],
    gaps: [],
  };
  for (const routed of routedOnReturn(inputs)) {
    const { entity } = routed;
    const canceledDebt = allowedWithRoute(routed, "schedule_1_line_8c");
    const conversions = allowedWithRoute(routed, "form_4684_line_34");
    const ordinary = allowedWithRoute(routed, "form_4797_line_10");
    const items = [...canceledDebt, ...ordinary, ...conversions].filter(
      (item) => (item.amount ?? 0) !== 0,
    );
    const trading = entity.holding?.tradesFinancialInstruments === true;
    const inNii = trading || businessIsPassive(entity.holding);
    if (inNii === false && routed.kind !== "waiting") {
      out.capitalGains += roundDollars(businessPropertyGain(entity, routed.allowed));
    }
    if (items.length === 0) continue;
    if (inNii === undefined) {
      out.waitsOn.push(entity.holdingKey);
    } else if (inNii) {
      out.line7 += totalOf(canceledDebt);
    } else if (hasRental(entity)) {
      const names = items.map(describeItem).join(", ");
      out.gaps.push(
        `${entityTitle(entity)}: the K-1 does not say whether ${names} is from its business or its rental, and only the rental's is net investment income, so the net investment income tax cannot be figured.`,
      );
    } else {
      out.ordinaryGains += totalOf(ordinary);
      out.conversionGains += totalOf(conversions);
    }
  }
  return out;
}
