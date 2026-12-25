/*
 * Schedule D-1 line 2 from the partnership and S corporation K-1s: the rows of
 * federal Form 4797 (federal/4797/k1Section1231.ts) at the amount of the California
 * Schedule K-1, column (d) of lines 10a and 10b (565 or 568) or of line 9 (100S)
 * (ca-565-sched-k1-inst-2025::sec::line-10a-and-line-10b-total-gain-and-total-loss-under-irc-section-1231-other-than-due-to-casualty-or-theft::b01,
 * ca-100s-sched-k1-inst-2025::sec::line-9-net-irc-section-1231-gain-loss::b01), which
 * the holding states. Both schedules take the amounts left after the
 * California limits (3801/californiaLimits.ts).
 */

import { carriedText, k1Row } from "../../../federal/4797/k1Section1231.js";
import type { PlacedProperty } from "../../../federal/4797/properties.js";
import { isSection1231 } from "../../../federal/passThrough/activityType.js";
import type { PassThroughEntity, PassThroughItem } from "../../../federal/passThrough/items.js";
import type { Route } from "../../../federal/passThrough/routes.js";
import { roundDollars, sum } from "../../../money.js";
import type { ResolverInputs } from "../../../resolverInputs.js";
import { californiaLimitsOnReturn, type CaliforniaK1Result } from "../3801/californiaLimits.js";
import { k1sForCalifornia } from "../k1California.js";

const ROUTE: Route = "form_4797_line_2";

export interface CaliforniaK1Rows {
  rows: PlacedProperty[];
  /* The answers the rows wait on: lines 7 to 21 wait too. */
  waitingKeys: string[];
  /* The holdings whose California amount is not the federal K-1's. */
  differingKeys: string[];
  gaps: string[];
}

const NONE: CaliforniaK1Rows = { rows: [], waitingKeys: [], differingKeys: [], gaps: [] };

const totalOf = (items: PassThroughItem[]) =>
  roundDollars(sum(...items.map((item) => item.amount)));

function describe(entity: PassThroughEntity, item?: PassThroughItem) {
  const form = entity.form === "1120-S" ? "100S" : "565 or 568";
  const carried = item === undefined ? "" : carriedText(item);
  return `From Schedule K-1 (${form}), ${entity.name}${carried}`;
}

/* Even when the printed amount is identical, the deduction may differ. */
function rowsOf({ entity, limit }: CaliforniaK1Result): CaliforniaK1Rows {
  if (entity.holding?.californiaSection1231Gain === undefined) {
    return { ...NONE, waitingKeys: [entity.holdingKey] };
  }
  const differingKeys = [entity.holdingKey];
  if (limit.kind === "waiting") return { ...NONE, differingKeys, waitingKeys: limit.factKeys };
  if (limit.kind === "unsupported") return { ...NONE, differingKeys, gaps: [limit.reason] };
  const california = limit.allowed.filter(isSection1231);
  const federal = limit.federal.filter(isSection1231);
  const rows = california
    .filter((item) => item.amount !== 0)
    .map((item) => k1Row(describe(entity, item), roundDollars(item.amount ?? 0)));
  return {
    ...NONE,
    rows,
    differingKeys: totalOf(california) !== totalOf(federal) ? differingKeys : [],
  };
}

/* The rows of every K-1 with a section 1231 amount on either return. */
export function californiaK1Rows(inputs: ResolverInputs): CaliforniaK1Rows {
  const asked = k1sForCalifornia(inputs, [ROUTE], "californiaSection1231Gain");
  if (asked.length === 0) return NONE;
  const keys = new Set(asked.map((entity) => entity.key));
  const each = californiaLimitsOnReturn(inputs)
    .filter(({ entity }) => keys.has(entity.key))
    .map(rowsOf);
  return {
    rows: each.flatMap(({ rows }) => rows),
    waitingKeys: [...new Set(each.flatMap(({ waitingKeys }) => waitingKeys))],
    differingKeys: each.flatMap(({ differingKeys }) => differingKeys),
    gaps: each.flatMap(({ gaps }) => gaps),
  };
}
