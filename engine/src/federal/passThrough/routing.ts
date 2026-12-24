/*
 * Layer 5 (README.md): where each allowed item goes. ROUTES (routes.ts) is the
 * whole list of items that have a line today; every other item makes the
 * return visibly incomplete: the entity is unsupported, with a reason that
 * names the entity and the item type, and Schedule E line 41 reports it
 * (schedule-e/partII.ts). A form reads what one route receives with receivedAt
 * (receipts.ts).
 */

import { section199AStatementsOf } from "../../facts/index.js";
import { scheduleK3Of } from "../../facts/kinds/scheduleK1.js";
import { section1231WithoutActivity } from "./activityType.js";
import { carriedAtRiskItems } from "./atRisk.js";
import { depletionReason, isOilAndGasDepletion } from "./depletion.js";
import {
  describeItem,
  entityTitle,
  type PassThroughEntity,
  type PassThroughItem,
} from "./items.js";
import { isPortfolio, roleOf } from "./itemTypes.js";
import { applyLossLimits, type LimitContext } from "./limits.js";
import { carriedInterestInformation } from "./openFacts.js";
import { form8582MayReadIt } from "./otherFormIncome.js";
import { routeOf, type Route } from "./routes.js";
import { treatedAsPaidReason } from "./section163j.js";
import { kindMissing } from "./statementItems.js";

/*
 * One entity after the limits and the routes:
 * - routed: every item has a line; allowed holds them;
 * - waiting: an answer is missing; the lines wait on factKeys;
 * - unsupported: a case the engine does not handle; reasons name each one.
 *   allowed holds the items the limits let through, or, when a limit stopped
 *   the entity, the ones that no limit can change (untouchedByLimits), so an item
 *   with a route still reaches its line.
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
 * (irs-1065k1-inst-2025::sec::part-xiii::b09), next to an amount in code V, and Part
 * II has a box for a partner that is a retirement plan: the K-1's income is not its
 * owner's.
 */
const namesAnIra = (item: PassThroughItem) => item.detail === "ira_disclosure";

function iraPartnerReason(entity: PassThroughEntity): string | undefined {
  const named = entity.items.find(namesAnIra);
  const checked = entity.k1.form === "1065" && entity.k1.retirementPlan === true;
  if (named === undefined && !checked) return undefined;
  const says = named
    ? `${describeItem(named)} says that the partner is an IRA. An IRA's K-1`
    : "Part II says that the partner is a retirement plan, such as an IRA. Its K-1";
  return `${entityTitle(entity)}: ${says} does not go on its owner's return: take this K-1 off the return.`;
}

/*
 * Section 1061 information (box 20 code AM), for an owner who got the interest for
 * services: a long-term gain held three years or less "shall be treated as short-term
 * capital gain" (usc-26-2025::sec::s1061::a). It changes nothing for an owner who only
 * put money in, nor with no long-term gain from the interest. The K-1 waits until
 * the owner has said which it is (openFacts.ts).
 */
function carriedInterestReason(entity: PassThroughEntity): string | undefined {
  const information = carriedInterestInformation(entity);
  if (information === undefined || entity.holding?.receivedForServices !== true) return undefined;
  return `${entityTitle(entity)}: ${describeItem(information)}: you got this interest for work in an investment business, so a part of its long-term gain is taxed as short-term gain, which the engine does not figure.`;
}

/* An item with no route that a reason of its own names. */
const hasOwnReason = (item: PassThroughItem) => namesAnIra(item) || isOilAndGasDepletion(item);

/*
 * The entity's items with no route, each named by its type and box; whatever the
 * limits did. A box that waits for its statement's kind has none yet.
 */
function unroutedReason(entity: PassThroughEntity): string | undefined {
  const unrouted = everyItem(entity).filter(
    (item) =>
      routeOf(entity.form, item.type) === undefined &&
      !hasOwnReason(item) &&
      !kindMissing(entity.form, item),
  );
  if (unrouted.length === 0) return undefined;
  return `${entityTitle(entity)}: ${unrouted.map(describeItem).join(", ")} has no route in the engine yet.`;
}

/*
 * Schedule K-3 has an amount that its fact does not hold (K1ScheduleK3
 * otherParts): it can change income or the foreign tax credit, so the K-1 stops
 * here. A schedule read without one only feeds Form 1116 (1116/k3Sources.ts).
 */
function scheduleK3Reason(entity: PassThroughEntity): string | undefined {
  if (scheduleK3Of(entity.k1)?.otherParts !== true) return undefined;
  return `${entityTitle(entity)}: its Schedule K-3 reports an item the engine does not take (foreign income other than interest and dividends, a loss or expense the owner must source, a reduction or redetermination of foreign taxes, a foreign corporation's distribution or inclusion, or a passive foreign investment company).`;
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
 * A net loss from involuntary conversions: Form 4684 line 34 takes it in column
 * (b)(i) or (b)(ii), business or income-producing property, "amounts to be
 * reported" that only the entity's statement gives
 * (irs-1065k1-inst-2025::sec::box-11-other-income-loss::b01,
 * irs-1120sk1-inst-2025::sec::box-10-other-income-loss::b01). A gain has one column.
 */
function conversionLossReason(entity: PassThroughEntity): string | undefined {
  const losses = everyItem(entity).filter(
    (item) => item.type === "involuntary_conversion_gain" && (item.amount ?? 0) < 0,
  );
  if (losses.length === 0) return undefined;
  return `${entityTitle(entity)}: ${losses.map(describeItem).join(", ")} is a loss, and the K-1 fact does not say how much of it goes in column (b)(i) and how much in column (b)(ii) of Form 4684 line 34.`;
}

/*
 * A royalty below 0 (one paid back): Schedule E line 4 takes royalties "from oil,
 * gas, or mineral properties ... copyrights, and patents"
 * (irs-1040se-inst-2025::sec::line-4::b01), and no text places a loss there.
 */
export function negativeRoyaltyReason(entity: PassThroughEntity): string | undefined {
  const losses = entity.items.filter((item) => item.type === "royalties" && (item.amount ?? 0) < 0);
  if (losses.length === 0) return undefined;
  return `${entityTitle(entity)}: ${losses.map(describeItem).join(", ")} is below 0; Schedule E line 4 takes no negative royalty, and the engine does not place it.`;
}

/*
 * A capital loss in box 3 or 4a of a trust's or an estate's K-1: only an ended one
 * passes a capital loss on, in box 11 codes C and D ("Upon termination of the trust
 * or decedent’s estate, the beneficiary succeeding to the property is allowed to
 * deduct any unused capital loss carryover under section 1212",
 * irs-1041k1-inst-2025::sec::box-11-codes-c-and-d-unused-capital-loss::b01). So the
 * amount is a misread sign or the trustee's error.
 */
const isTrustCapitalLoss = (entity: PassThroughEntity, item: PassThroughItem): boolean =>
  entity.form === "1041" &&
  (item.type === "net_short_term_capital_gain" || item.type === "net_long_term_capital_gain") &&
  (item.amount ?? 0) < 0;

function trustCapitalLossReason(entity: PassThroughEntity): string | undefined {
  const losses = entity.items.filter((item) => isTrustCapitalLoss(entity, item));
  if (losses.length === 0) return undefined;
  return `${entityTitle(entity)}: ${losses.map(describeItem).join(", ")} is below 0. A trust or an estate passes on a capital loss only in its last year, in box 11 codes C and D: check the K-1, or ask the trustee.`;
}

/* A section 1231 amount whose activity nobody can tell: passive or not decides its lines (activityType.ts). */
function section1231Reason(entity: PassThroughEntity): string | undefined {
  const carried = [...entity.priorYearItems, ...carriedAtRiskItems(entity)];
  const open = section1231WithoutActivity(entity, carried);
  if (open.length === 0) return undefined;
  return `${entityTitle(entity)}: ${open.map(describeItem).join(", ")}: whether it is from the entity's trade or business, its rental real estate or another rental is not known, so the passive rules cannot place it.`;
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

/*
 * A trust's itemized deduction (box 11 code B) that nobody has sorted yet: "The
 * fiduciary will provide you with a statement of allowable deductions"
 * (irs-1041k1-inst-2025::sec::box-11-code-b-excess-deductions-on::b01), and the
 * Schedule A line depends on it.
 */
const unsortedDeduction = (item: PassThroughItem) =>
  item.type === "termination_deduction" && (item.kind === undefined || item.amount === undefined);

/* A statement box listed without its statement: the K-1 fact is asked again. */
function statementMissing(entity: PassThroughEntity, items: PassThroughItem[]): boolean {
  const statement199A =
    items.some((item) => item.type === "section_199a_information") &&
    section199AStatementsOf(entity.k1).length === 0;
  return statement199A || items.some(unsortedDeduction);
}

/*
 * Schedule K-3 is attached ("see the attached Schedule K-3 with respect to items
 * of international tax relevance",
 * irs-1065k1-inst-2025::sec::box-16-international-transactions::b01) and nobody
 * has read it: the K-1 fact is asked again.
 */
const scheduleK3Unread = ({ k1 }: PassThroughEntity): boolean =>
  k1.form !== "1041" && k1.scheduleK3Attached === true && k1.scheduleK3 === undefined;

/*
 * What a K-1 stopped at a limit still sends to its lines: portfolio income, such as
 * interest, dividends and a net capital gain. No limit holds income back, and no
 * passive rule reads portfolio income. A line that would also take a loss or a
 * deduction of the K-1 gets nothing, so it stays a gap.
 */
function untouchedByLimits(entity: PassThroughEntity): PassThroughItem[] {
  const isPlainIncome = ({ type, amount }: PassThroughItem) =>
    isPortfolio(type) &&
    ["income", "subset"].includes(roleOf(type)) &&
    amount !== undefined &&
    amount >= 0;
  const limitedRoutes = new Set(
    [...everyItem(entity), ...carriedAtRiskItems(entity)]
      .filter((item) => !isPlainIncome(item))
      .map((item) => routeOf(entity.form, item.type)),
  );
  return entity.items.filter(
    (item) => isPlainIncome(item) && !limitedRoutes.has(routeOf(entity.form, item.type)),
  );
}

/* The limits, then the routes, for each entity in order. */
export function routeEntities(
  entities: ReadonlyArray<PassThroughEntity>,
  context: LimitContext,
): RoutedEntity[] {
  return applyLossLimits(entities, context).map((limited): RoutedEntity => {
    const { entity } = limited;
    const allowed = limited.kind === "allowed" ? limited.allowed : untouchedByLimits(entity);
    const passiveIncome = form8582MayReadIt(entity, entities, context);
    const reasons = defined([
      limited.kind === "unsupported" ? limited.reason : undefined,
      iraPartnerReason(entity),
      carriedInterestReason(entity),
      unroutedReason(entity),
      depletionReason(entity),
      scheduleK3Reason(entity),
      partIIILossReason(entity),
      trustCapitalLossReason(entity),
      conversionLossReason(entity),
      negativeRoyaltyReason(entity),
      section1231Reason(entity),
      treatedAsPaidReason(entity),
      reportedDifferentlyReason(entity),
      passiveIncome === "asks" ? undefined : passiveIncome?.reason,
    ]);
    if (limited.kind === "unsupported" || reasons.length > 0) {
      // A K-1 reported differently on Form 8082 sends no printed amount to a line.
      const kept = entity.reportedDifferently === undefined ? allowed : [];
      const sent = kept.filter((item) => !isTrustCapitalLoss(entity, item));
      return { entity, kind: "unsupported", reasons, allowed: sent };
    }
    if (limited.kind === "waiting") {
      const k3Keys = scheduleK3Unread(entity) ? [entity.key] : [];
      return { entity, kind: "waiting", factKeys: [...limited.factKeys, ...k3Keys] };
    }
    if (scheduleK3Unread(entity) || statementMissing(entity, limited.allowed)) {
      return { entity, kind: "waiting", factKeys: [entity.key] };
    }
    if (passiveIncome === "asks") {
      return { entity, kind: "waiting", factKeys: [entity.holdingKey] };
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
