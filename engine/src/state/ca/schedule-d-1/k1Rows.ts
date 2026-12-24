/*
 * Schedule D-1 line 2 from the partnership and S corporation K-1s: the rows of
 * federal Form 4797 (federal/4797/k1Section1231.ts) at the amount of the California
 * Schedule K-1, column (d) of lines 10a and 10b (565 or 568) or of line 9 (100S)
 * (ca-565-sched-k1-inst-2025::sec::line-10a-and-line-10b-total-gain-and-total-loss-under-irc-section-1231-other-than-due-to-casualty-or-theft::b01,
 * ca-100s-sched-k1-inst-2025::sec::line-9-net-irc-section-1231-gain-loss::b01), which
 * the holding states. It is the amount before any loss limit, so with the federal
 * K-1's amount California takes what the federal limits allow, as a K-1's capital
 * gain does (state/ca/k1CapitalGain.ts).
 */

import { carriedText, k1Row } from "../../../federal/4797/k1Section1231.js";
import type { PlacedProperty } from "../../../federal/4797/properties.js";
import {
  entityTitle,
  type PassThroughEntity,
  type PassThroughItem,
} from "../../../federal/passThrough/items.js";
import { isPassiveItem } from "../../../federal/passThrough/passiveGroups.js";
import { limitContextOf, routedOnReturn } from "../../../federal/passThrough/receipts.js";
import type { Route } from "../../../federal/passThrough/routes.js";
import {
  allowedWithRoute,
  itemsWithRoute,
  type RoutedEntity,
} from "../../../federal/passThrough/routing.js";
import { roundDollars, sum } from "../../../money.js";
import type { ResolverInputs } from "../../../resolverInputs.js";
import { californiaLimitsOf } from "../3801/californiaView.js";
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

const LIMITED =
  "the basis or at-risk limit changes this K-1's section 1231 loss on one of the returns, and the California Schedule K-1 has another amount than the federal one. California's own limit on that loss is not figured.";

const PASSIVE_LOSS =
  "a passive section 1231 loss on the California Schedule K-1 goes through form FTB 3801 before Schedule D-1 (ca-540-sched-d1-inst-2025::sec::b-special-rules::b07), and FTB 3801 takes no section 1231 loss of a K-1.";

const totalOf = (items: PassThroughItem[]) =>
  roundDollars(sum(...items.map((item) => item.amount)));
const isThisYear = (item: PassThroughItem) => item.fromPriorYear !== true;

function describe(entity: PassThroughEntity, item?: PassThroughItem) {
  const form = entity.form === "1120-S" ? "100S" : "565 or 568";
  const carried = item === undefined ? "" : carriedText(item);
  return `From Schedule K-1 (${form}), ${entity.name}${carried}`;
}

/* The owner's loss is not passive: they work in the business, and the K-1's amount is the business's. */
const isNonpassive = (entity: PassThroughEntity, items: PassThroughItem[]) =>
  entity.holding?.materiallyParticipated === true &&
  !items.some((item) => isPassiveItem(entity, item));

/* One K-1's rows: the allowed federal ones, or this year's at the California amount. */
function rowsOf(inputs: ResolverInputs, routed: RoutedEntity): CaliforniaK1Rows {
  const { entity } = routed;
  const california = roundDollars(entity.holding?.californiaSection1231Gain);
  if (california === undefined) return { ...NONE, waitingKeys: [entity.holdingKey] };
  if (routed.kind === "waiting") return { ...NONE, waitingKeys: routed.factKeys };
  const printed = itemsWithRoute(entity, ROUTE).filter(isThisYear);
  const allowed = allowedWithRoute(routed, ROUTE);
  const asFederal = (items: PassThroughItem[]) =>
    items.map((item) => k1Row(describe(entity, item), roundDollars(item.amount ?? 0)));
  if (california === totalOf(printed)) return { ...NONE, rows: asFederal(allowed) };
  const differs = { ...NONE, differingKeys: [entity.holdingKey] };
  const gapOf = (reason: string) => ({ ...differs, gaps: [`${entityTitle(entity)}: ${reason}`] });
  if (totalOf(allowed.filter(isThisYear)) !== totalOf(printed)) return gapOf(LIMITED);
  if (california < 0) {
    if (!isNonpassive(entity, printed)) return gapOf(PASSIVE_LOSS);
    const { cut, waitsOn } = californiaLimitsOf(inputs.facts, entity, limitContextOf(inputs));
    if (cut) return gapOf(LIMITED);
    if (waitsOn.length > 0) return { ...differs, waitingKeys: waitsOn };
  }
  const carried = allowed.filter((item) => !isThisYear(item));
  const own = california === 0 ? [] : [k1Row(describe(entity), california)];
  return { ...differs, rows: [...own, ...asFederal(carried)] };
}

/* The rows of every K-1 with a section 1231 amount on either return. */
export function californiaK1Rows(inputs: ResolverInputs): CaliforniaK1Rows {
  const asked = k1sForCalifornia(inputs, [ROUTE], "californiaSection1231Gain");
  if (asked.length === 0) return NONE;
  const keys = new Set(asked.map((entity) => entity.key));
  const each = routedOnReturn(inputs)
    .filter(({ entity }) => keys.has(entity.key))
    .map((routed) => rowsOf(inputs, routed));
  return {
    rows: each.flatMap(({ rows }) => rows),
    waitingKeys: [...new Set(each.flatMap(({ waitingKeys }) => waitingKeys))],
    differingKeys: each.flatMap(({ differingKeys }) => differingKeys),
    gaps: each.flatMap(({ gaps }) => gaps),
  };
}
