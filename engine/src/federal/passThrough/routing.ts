/*
 * Layer 5 (README.md): where each allowed item goes. ROUTES (routes.ts) is the
 * whole list of items that have a line today; every other item makes the
 * return visibly incomplete: the entity is unsupported, with a reason that
 * names the entity and the item type, and Schedule E line 41 reports it
 * (schedule-e/partII.ts). A form reads what one route receives with receivedAt
 * (receipts.ts).
 */

import {
  describeItem,
  entityTitle,
  type PassThroughEntity,
  type PassThroughItem,
} from "./items.js";
import { applyLossLimits, type LimitContext } from "./limits.js";
import { routeOf, type Route } from "./routes.js";
import { treatedAsPaidReason } from "./section163j.js";

/*
 * One entity after the limits and the routes:
 * - routed: every item has a line; allowed holds them;
 * - waiting: an answer is missing; the lines wait on factKeys;
 * - unsupported: a case the engine does not handle; reasons name each one.
 *   allowed holds the items the limits let through (none when a limit
 *   stopped the entity), so an item with a route still reaches its line.
 */
export type RoutedEntity =
  | { entity: PassThroughEntity; kind: "routed"; allowed: PassThroughItem[] }
  | { entity: PassThroughEntity; kind: "waiting"; factKeys: string[] }
  | {
      entity: PassThroughEntity;
      kind: "unsupported";
      reasons: string[];
      allowed: PassThroughItem[];
    };

/* This year's items and the losses carried from earlier years. */
const everyItem = (entity: PassThroughEntity) => [...entity.items, ...entity.priorYearItems];

/*
 * Box 20 code AR gives "an IRA partner's unique EIN"
 * (irs-1065k1-inst-2025::sec::part-xiii::b09): the partner is an IRA, and the
 * K-1's income is not its owner's.
 */
const namesAnIra = (item: PassThroughItem) => item.detail === "ira_disclosure";

function iraPartnerReason(entity: PassThroughEntity): string | undefined {
  const named = entity.items.find(namesAnIra);
  return named === undefined
    ? undefined
    : `${entityTitle(entity)}: ${describeItem(named)} says that the partner is an IRA. An IRA's K-1 does not go on its owner's return: take this K-1 off the return.`;
}

/* The entity's items with no route, each named by its type and box; whatever the limits did. */
function unroutedReason(entity: PassThroughEntity): string | undefined {
  const unrouted = everyItem(entity).filter(
    (item) => routeOf(entity.form, item.type) === undefined && !namesAnIra(item),
  );
  if (unrouted.length === 0) return undefined;
  return `${entityTitle(entity)}: ${unrouted.map(describeItem).join(", ")} has no route in the engine yet.`;
}

/* Header answers that bring items the boxes do not hold. */
function headerReason(entity: PassThroughEntity): string | undefined {
  const k3 = entity.k1.form !== "1041" && entity.k1.scheduleK3Attached === true;
  return k3
    ? `${entityTitle(entity)}: Schedule K-3 (international items) is not modeled.`
    : undefined;
}

/*
 * Schedule E Part III takes a beneficiary's income in columns (d) and (f);
 * a loss there (column (e)) is not modeled. Boxes 6 to 8 losses stop at the
 * passive limit first (limits.ts); this names a box 5 loss.
 */
function partIIILossReason(entity: PassThroughEntity): string | undefined {
  const losses = entity.items.filter(
    (item) => routeOf(entity.form, item.type) === "schedule_e_part_iii" && (item.amount ?? 0) < 0,
  );
  if (losses.length === 0) return undefined;
  return `${entityTitle(entity)}: ${losses.map(describeItem).join(", ")}: a loss on Schedule E Part III is not modeled.`;
}

/*
 * A Form 8082 notice reports items of this K-1 differently from the K-1 as
 * received. The return must use the owner's amounts and treatment
 * (irs-8082-inst-2025::sec::part-ii-inconsistent-or-administrative::b01:
 * "prepare your return using the treatment or amounts you determine are
 * correct"). An item that changes only a box's amount is in the items at the
 * owner's amount (items.ts, k1AsReported); a change of treatment, or an item
 * with no single K-1 box, is not, so the K-1 stops here rather than reach its
 * lines as printed (federal/8082/QUESTIONS.md).
 */
function reportedDifferentlyReason(entity: PassThroughEntity): string | undefined {
  const count = entity.reportedDifferently;
  if (count === undefined) return undefined;
  return `${entityTitle(entity)}: Form 8082 reports ${count} item(s) differently from the K-1 in a way the engine cannot apply to the return (a change of treatment, or an item with no single K-1 box and amount).`;
}

/* A statement box listed without its statement: the K-1 fact is asked again. */
function statementMissing(entity: PassThroughEntity, items: PassThroughItem[]): boolean {
  return (
    items.some((item) => item.type === "section_199a_information") &&
    entity.k1.section199A === undefined
  );
}

/* The limits, then the routes, for each entity in order. */
export function routeEntities(
  entities: ReadonlyArray<PassThroughEntity>,
  context: LimitContext,
): RoutedEntity[] {
  return applyLossLimits(entities, context).map((limited): RoutedEntity => {
    const { entity } = limited;
    const allowed = limited.kind === "allowed" ? limited.allowed : [];
    const reasons = defined([
      limited.kind === "unsupported" ? limited.reason : undefined,
      iraPartnerReason(entity),
      unroutedReason(entity),
      headerReason(entity),
      partIIILossReason(entity),
      treatedAsPaidReason(entity),
      reportedDifferentlyReason(entity),
    ]);
    if (limited.kind === "unsupported" || reasons.length > 0) {
      // A K-1 reported differently on Form 8082 sends no printed amount to a line.
      const kept = entity.reportedDifferently === undefined ? allowed : [];
      return { entity, kind: "unsupported", reasons, allowed: kept };
    }
    if (limited.kind === "waiting") {
      return { entity, kind: "waiting", factKeys: limited.factKeys };
    }
    if (statementMissing(entity, limited.allowed)) {
      return { entity, kind: "waiting", factKeys: [entity.key] };
    }
    return { entity, kind: "routed", allowed: limited.allowed };
  });
}

const defined = (values: Array<string | undefined>): string[] =>
  values.filter((value): value is string => value !== undefined);

/*
 * The entity's items that go to one route, whether or not the limits allow
 * them, the losses carried from earlier years included.
 */
export function itemsWithRoute(entity: PassThroughEntity, route: Route): PassThroughItem[] {
  return everyItem(entity).filter((item) => routeOf(entity.form, item.type) === route);
}

/* The allowed items that go to one route (the limits may have changed their amounts). */
export function allowedWithRoute(routed: RoutedEntity, route: Route): PassThroughItem[] {
  if (routed.kind === "waiting") return [];
  return routed.allowed.filter((item) => routeOf(routed.entity.form, item.type) === route);
}
