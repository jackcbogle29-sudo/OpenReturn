/*
 * Schedule D-1 line 2 from the partnership and S corporation K-1s: the rows of
 * federal Form 4797 (federal/4797/k1Section1231.ts) at the amount of the California
 * Schedule K-1, column (d) of lines 10a and 10b (565 or 568) or of line 9 (100S)
 * (ca-565-sched-k1-inst-2025::sec::line-10a-and-line-10b-total-gain-and-total-loss-under-irc-section-1231-other-than-due-to-casualty-or-theft::b01,
 * ca-100s-sched-k1-inst-2025::sec::line-9-net-irc-section-1231-gain-loss::b01), which
 * the holding states. It is the amount before any loss limit: California's own limits
 * come first (3801/californiaLimits.ts), as for a K-1's capital gain
 * (state/ca/k1CapitalGain.ts).
 */

import { carriedText, k1Row } from "../../../federal/4797/k1Section1231.js";
import type { PlacedProperty } from "../../../federal/4797/properties.js";
import {
  entityTitle,
  type PassThroughEntity,
  type PassThroughItem,
} from "../../../federal/passThrough/items.js";
import { isSection1231 } from "../../../federal/passThrough/activityType.js";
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
import { californiaItems } from "../3801/californiaLimits.js";
import { californiaAmountsOf } from "../3801/californiaView.js";
import { k1sForCalifornia } from "../k1California.js";

const ROUTE: Route = "form_4797_line_2";

export interface CaliforniaK1Rows {
  rows: PlacedProperty[];
  /* The answers the rows wait on: lines 7 to 21 wait too. */
  waitingKeys: string[];
  /* The holdings whose California amount is not the federal one, before the limits or after them. */
  differingKeys: string[];
  gaps: string[];
}

const NONE: CaliforniaK1Rows = { rows: [], waitingKeys: [], differingKeys: [], gaps: [] };

const PASSIVE_LOSS =
  "a passive section 1231 loss on the California Schedule K-1 goes through form FTB 3801 before Schedule D-1 (ca-540-sched-d1-inst-2025::sec::b-special-rules::b07), and FTB 3801 takes no section 1231 loss of a K-1.";

const totalOf = (items: PassThroughItem[]) =>
  roundDollars(sum(...items.map((item) => item.amount)));
const isThisYear = (item: PassThroughItem) => item.fromPriorYear !== true;

function describe(entity: PassThroughEntity, item: PassThroughItem) {
  const form = entity.form === "1120-S" ? "100S" : "565 or 568";
  return `From Schedule K-1 (${form}), ${entity.name}${carriedText(item)}`;
}

/* The owner's loss is not passive: they work in the business, and the K-1's amount is the business's. */
const isNonpassive = (entity: PassThroughEntity, items: PassThroughItem[]) =>
  entity.holding?.materiallyParticipated === true &&
  !items.some((item) => isPassiveItem(entity, item));

/* One K-1's rows, of the amounts that California's limits allow. */
function rowsOf(inputs: ResolverInputs, routed: RoutedEntity): CaliforniaK1Rows {
  const { entity } = routed;
  const california = roundDollars(entity.holding?.californiaSection1231Gain);
  if (california === undefined) return { ...NONE, waitingKeys: [entity.holdingKey] };
  if (routed.kind === "waiting") return { ...NONE, waitingKeys: routed.factKeys };
  const printed = itemsWithRoute(entity, ROUTE).filter(isThisYear);
  const allowed = allowedWithRoute(routed, ROUTE);
  const differing = [entity.holdingKey];
  const sameAsPrinted = california === totalOf(printed);
  const withRows = (items: PassThroughItem[]): CaliforniaK1Rows => ({
    ...NONE,
    rows: items
      .filter((item) => roundDollars(item.amount ?? 0) !== 0)
      .map((item) => k1Row(describe(entity, item), roundDollars(item.amount ?? 0))),
    differingKeys: sameAsPrinted && totalOf(items) === totalOf(allowed) ? [] : differing,
  });
  if (california < 0 && !isNonpassive(entity, printed)) {
    // The federal part of it, or FTB 3801 is a gap (3801/californiaK1s.ts otherPartOf1231Loss).
    if (sameAsPrinted) return withRows(allowed);
    return { ...NONE, differingKeys: differing, gaps: [`${entityTitle(entity)}: ${PASSIVE_LOSS}`] };
  }
  const amounts = californiaAmountsOf(inputs.facts, entity);
  const part = californiaItems(amounts, allowed, isSection1231, limitContextOf(inputs));
  if (part.kind === "waiting") {
    return { ...NONE, waitingKeys: part.factKeys, differingKeys: sameAsPrinted ? [] : differing };
  }
  return part.kind === "allowed"
    ? withRows(part.items)
    : { ...NONE, differingKeys: differing, gaps: [part.reason] };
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
