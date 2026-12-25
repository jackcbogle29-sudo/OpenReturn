/*
 * One partnership or S corporation K-1 at the passive stage: the Form 8582 Part
 * IV and V rows of its passive activities (passiveGroups.ts;
 * irs-8582-inst-2025::sec::part-iv-2::b01, ::part-v::b01), the items that pass
 * the stage as they are, or why it stops. The stage that allows the losses is
 * passive.ts; Form 8582 reads the same rows (form8582Rows.ts). A publicly traded
 * partnership's rows are for its own pool, never the form (publiclyTraded.ts).
 */

import { SPOUSE_KEYS } from "../../facts/index.js";
import { businessIsPassive } from "../../facts/kinds/k1Holding.js";
import { roundDollars, sum } from "../../money.js";
import type { ActivityPart, PassiveActivity } from "../8582/activities.js";
import { allowanceThreshold } from "../8582/specialAllowance.js";
import { activityKey, isSection1231 } from "./activityType.js";
import { disposedOfAllStock, saleGainOf } from "./disposal.js";
import type { PassThroughEntity, PassThroughItem } from "./items.js";
import { labelOf, RENTAL_DESCRIPTION, RENTAL_TYPES, type ItemType } from "./itemTypes.js";
import type { EntityItems, LimitContext, StoppedOutcome } from "./limits.js";
import {
  activityWithAmount,
  carriedPassiveLoss,
  isPassiveType,
  K1_ACTIVITIES,
  needsBusinessForCarry,
  passiveGroupsOf,
  passiveItemsOf,
  recharacterizationsIn,
  type PassiveGroup,
} from "./passiveGroups.js";
import { isPubliclyTraded } from "./publiclyTraded.js";
import { unsupportedFor } from "./stageHelpers.js";

/*
 * The passive items with a place on Form 8582: the ones a Schedule E Part II
 * column takes, and a section 1231 gain, which goes on Form 4797 in full. A
 * passive section 1231 loss is allowed on Form 4797 only as Form 8582 allows it
 * (irs-1065k1-inst-2025::sec::box-10-net-section-1231-gain-loss::b01). A publicly
 * traded partnership's is in its own pool, which splits what it holds back "on a
 * pro rata basis to figure the amount allowed from each activity or on each form"
 * (irs-1065k1-inst-2025::sec::passive-activity-limitations::b13).
 */
const isRouted = (entity: PassThroughEntity, item: PassThroughItem) =>
  item.type === "ordinary_business_income" ||
  RENTAL_TYPES.includes(item.type) ||
  (isSection1231(item) && ((item.amount ?? 0) > 0 || isPubliclyTraded(entity)));

/* One passive activity of one K-1: its Form 8582 rows and the items in it. */
export interface PassiveK1Activity {
  entity: PassThroughEntity;
  /* This year's passive items. */
  passive: PassThroughItem[];
  /* The prior-year unallowed loss (column (c)) as an item, when it has one. */
  carried?: PassThroughItem;
  /* One row, or two when this year's amounts are in Part IV and the carried loss in Part V. */
  rows: PassiveActivity[];
}

/*
 * - sorted: the items that pass the stage as they are (the nonpassive ones, and
 *   those an entire disposition releases), and the activities on Form 8582;
 * - stopped: an answer is missing, or a case the engine does not handle.
 */
export type SortedPassiveK1 =
  | { kind: "sorted"; passed: PassThroughItem[]; activities: PassiveK1Activity[] }
  | { kind: "stopped"; outcome: StoppedOutcome };

const waitingFor = (factKey: string): StoppedOutcome => ({ kind: "waiting", factKeys: [factKey] });

const isRentalType = (type: ItemType | undefined) =>
  type !== undefined && RENTAL_TYPES.includes(type);

/*
 * An interest, or a part of the stock, sold at a gain or a loss while the K-1 has nothing
 * in boxes 1 to 3 and no passive loss is carried: the gain is from the entity's
 * activities (cfr-26-2025::sec::s1.469-2t::e-3-ii-A), and the K-1 does not say what the
 * entity did. A publicly traded partnership's is in its own pool.
 */
export const isSaleOfUnknownActivity = (
  entity: PassThroughEntity,
  items: ReadonlyArray<PassThroughItem>,
): boolean =>
  entity.form !== "1041" &&
  !isPubliclyTraded(entity) &&
  saleGainOf(entity.holding) !== 0 &&
  carriedPassiveLoss(entity) === 0 &&
  !items.some((item) => activityWithAmount(item));

/* A sale of all of the interest at a loss counts in full, whatever the entity did (isReleased). */
const soldEntirelyAtALoss = ({ holding }: PassThroughEntity) =>
  holding?.disposedOfEntirely === true && saleGainOf(holding) < 0;

/* Such a sale that Form 8582 takes when the activity is passive: income, or a loss on a part of the stock. */
export const isUnplacedOnForm8582 = (
  entity: PassThroughEntity,
  items: ReadonlyArray<PassThroughItem>,
): boolean => isSaleOfUnknownActivity(entity, items) && !soldEntirelyAtALoss(entity);

const SOLD_ACTIVITY_TYPES: Partial<Record<string, ItemType>> = {
  business: "ordinary_business_income",
  rental_real_estate: "net_rental_real_estate_income",
  other_rental: "other_net_rental_income",
};

/* The activity that the owner gives the gain; undefined for investments, and while there is no answer. */
export const soldActivityType = ({ holding }: PassThroughEntity): ItemType | undefined =>
  SOLD_ACTIVITY_TYPES[holding?.soldActivity ?? ""];

/* The answers that say which of the K-1's activities are passive; waiting while one is missing. */
function participationStop(
  entity: PassThroughEntity,
  items: ReadonlyArray<PassThroughItem>,
  sold: ItemType | undefined,
): StoppedOutcome | undefined {
  const { holding } = entity;
  const types = [...items.map(activityWithAmount), sold];
  const asksBusiness = types.includes("ordinary_business_income") || needsBusinessForCarry(entity);
  const missing =
    holding === undefined ||
    (asksBusiness && businessIsPassive(holding) === undefined) ||
    (types.some(isRentalType) && holding.realEstateProfessional === undefined);
  return missing ? waitingFor(entity.holdingKey) : undefined;
}

/*
 * A checked box 23 (Form 1065) or 19 (Form 1120-S): the entity "will attach a
 * statement ... that identifies each activity"
 * (irs-1065k1-inst-2025::sec::passive-activity-limitations::b04,
 * irs-1120sk1-inst-2025::sec::passive-activity-limitations::b03), and the
 * holding has one answer. A shareholder's stops even with a nonpassive business.
 * A publicly traded partnership's activities are one pool however many they are
 * (irs-1065k1-inst-2025::sec::passive-activity-limitations::b11), so its box changes
 * no amount of this year.
 */
function severalActivitiesOf(entity: PassThroughEntity, passive: boolean): string | undefined {
  const { k1 } = entity;
  if ((k1.form !== "1065" && k1.form !== "1120-S") || isPubliclyTraded(entity)) return undefined;
  if (k1.moreThanOnePassiveActivity !== true) return undefined;
  if (!passive && k1.form === "1065") return undefined;
  return `more than one passive activity (box ${k1.form === "1065" ? 23 : 19}) needs the entity's statement of each activity, which is not modeled.`;
}

const SECTION_1231_LOSS_GAP =
  "a passive section 1231 loss goes through Form 8582 before Form 4797 line 2 (irs-4797-inst-2025::sec::passive-loss-limitations::b01), which is not modeled for a K-1.";

/* A case the engine does not handle, whatever the K-1's amounts add up to. */
function caseStop(
  entity: PassThroughEntity,
  items: ReadonlyArray<PassThroughItem>,
  sold: ItemType | undefined,
): StoppedOutcome | undefined {
  const { k1, holding } = entity;
  const rents = [...items.map(activityWithAmount), sold].some(isRentalType);
  if (rents && holding?.realEstateProfessional === true) {
    return unsupportedFor(
      entity,
      [],
      "a real estate professional's rental through a partnership or an S corporation may be nonpassive, which is not modeled.",
    );
  }
  const passive = passiveItemsOf(entity, items);
  const several = severalActivitiesOf(entity, passive.length > 0);
  if (several !== undefined) return unsupportedFor(entity, passive, several);
  const unrouted = passive.filter((item) => !isRouted(entity, item));
  if (unrouted.length === 0) return undefined;
  if (unrouted.some(isSection1231)) return unsupportedFor(entity, unrouted, SECTION_1231_LOSS_GAP);
  return unsupportedFor(
    entity,
    unrouted,
    "a passive item other than ordinary business or rental income (loss) has no Form 8582 row in the engine.",
  );
}

/* Net income whose source is not answered, or is one the engine does not handle (recharacterization.ts). */
function recharacterizationStop(
  entity: PassThroughEntity,
  groups: ReadonlyArray<PassiveGroup>,
): StoppedOutcome | undefined {
  const decisions = recharacterizationsIn(entity, groups);
  if (decisions.some((decision) => decision.kind === "waiting")) {
    return waitingFor(entity.holdingKey);
  }
  for (const [index, decision] of decisions.entries()) {
    if (decision.kind === "unsupported") {
      return unsupportedFor(entity, groups[index].items, decision.reason);
    }
  }
  return undefined;
}

const totalOf = (items: ReadonlyArray<PassThroughItem>) =>
  roundDollars(sum(...items.map((item) => item.amount)));

const netOf = (group: PassiveGroup) => totalOf(group.items);

/*
 * An entire disposition with an overall loss (this year's items, the gain on
 * the sale and the carried loss together) is not entered on Form 8582: every
 * loss is allowed in full (irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b01).
 * A publicly traded partnership's pool decides it for all of its activities (passive.ts).
 */
function isReleased(entity: PassThroughEntity, group: PassiveGroup): boolean {
  if (entity.holding?.disposedOfEntirely !== true || isPubliclyTraded(entity)) return false;
  return netOf(group) - group.carried + saleGainOf(entity.holding) < 0;
}

/* The losses that an entire disposition allows in full. */
export const released = (items: ReadonlyArray<PassThroughItem>): PassThroughItem[] =>
  items.map((item) => ({ ...item, releasedByDisposition: true }));

const SHARED_GAIN_GAP =
  "a gain or loss on the sale of the interest belongs in part to each of its activities (cfr-26-2025::sec::s1.469-2t::e-3-ii-A), and the K-1 does not say how much to each.";

const NOT_TAXABLE_GAP =
  "all of the stock is gone with no gain or loss (a gift, or a transfer to a spouse): only a sale that is fully taxed releases its passive losses (usc-26-2025::sec::s469::g-1), and after a gift they go to the basis of the stock (usc-26-2025::sec::s469::j-6), which is not modeled.";

/* The gain on a sale is in part each activity's, and the K-1 does not say how much. */
function gainIsShared(entity: PassThroughEntity, groups: ReadonlyArray<PassiveGroup>): boolean {
  const activities = new Set(
    [...entity.items.map(activityWithAmount), ...groups.map((group) => group.type)].filter(
      (type) => type !== undefined,
    ),
  );
  return saleGainOf(entity.holding) !== 0 && activities.size > 1 && !isPubliclyTraded(entity);
}

/* An interest that ended or got smaller: the answer that is missing, or a disposition the engine cannot place. */
function dispositionStop(
  entity: PassThroughEntity,
  groups: ReadonlyArray<PassiveGroup>,
  context: LimitContext,
): StoppedOutcome | undefined {
  const { holding, form, k1 } = entity;
  const sCorporation = form === "1120-S";
  const shared = gainIsShared(entity, groups)
    ? unsupportedFor(entity, [], SHARED_GAIN_GAP)
    : undefined;
  if (holding?.disposedOfEntirely !== true) {
    const ended = sCorporation && (disposedOfAllStock(entity) || k1.finalK1 === true);
    const losses = groups.some((group) => netOf(group) < 0 || group.carried > 0);
    const unexplained = ended && losses && holding?.disposedOfEntirely === undefined;
    if (unexplained) return waitingFor(entity.holdingKey);
    // With no passive loss on the return a gain on a part of the stock frees nothing, whosever it is.
    return context.passiveLosses === true ? shared : undefined;
  }
  const toSpouse = sCorporation && holding.disposedToSpouse === true;
  if (holding.gainOnDisposition === undefined && !toSpouse) return waitingFor(entity.holdingKey);
  if (shared) return shared;
  const noGain = saleGainOf(holding) === 0;
  return sCorporation && noGain && groups.some((group) => isReleased(entity, group))
    ? unsupportedFor(entity, [], NOT_TAXABLE_GAP)
    : undefined;
}

/*
 * "When MAGI is $150,000 or more ($75,000 or more if married filing
 * separately), there is no special allowance"
 * (irs-1065k1-inst-2025::sec::passive-activity-limitations::b17). The stage runs
 * from the facts, so it reads the least that Form 8582 line 6 can be
 * (8582/magiFloor.ts), not the line.
 */
export const noSpecialAllowance = (context: LimitContext) =>
  (context.modifiedAgiFloor ?? -Infinity) >= allowanceThreshold(context);

const isNotManager = ({ k1 }: PassThroughEntity) =>
  k1.form === "1065" && k1.partnerType === "limited";

/*
 * Whether a partner who is not a general partner or a managing member is asked
 * about active participation: "no interest as a limited partner in a limited
 * partnership shall be treated as an interest with respect to which the taxpayer
 * actively participates" (usc-26-2025::sec::s469::i-6 (C)), and the K-1's item G
 * does not tell such a partner from an LLC member. Only a loss with a special
 * allowance left makes the answer count.
 */
export function activeParticipationAsked(
  entity: PassThroughEntity,
  context: LimitContext,
): boolean {
  if (!isNotManager(entity) || isPubliclyTraded(entity) || noSpecialAllowance(context))
    return false;
  const groups = passiveGroupsOf(entity, entity.items);
  return (
    Array.isArray(groups) &&
    groups.some(
      (group) => group.type === "net_rental_real_estate_income" && netOf(group) - group.carried < 0,
    )
  );
}

/* Where this year's amounts (columns (a) and (b)) and the carried loss (column (c)) go. */
interface Placement {
  current: ActivityPart;
  prior: ActivityPart;
}

const PART_V: Placement = { current: "part5", prior: "part5" };

/*
 * Rental real estate goes in Part IV with active participation
 * (irs-8582-inst-2025::sec::part-iv-2::b01); a limited partner cannot actively
 * participate (irs-1065k1-inst-2025::sec::passive-activity-limitations::b16),
 * but item G has one box for a limited partner and an LLC member who is not a
 * manager, so that owner is asked where the answer counts (activeParticipationAsked).
 * "Married individuals who file separate returns and lived with their spouses
 * at any time during the tax year ... must use Part V", and a carried loss is
 * in Part IV only with active participation in the year it arose too (the
 * block of Part IV). No special allowance for a publicly traded partnership
 * (usc-26-2025::sec::s469::k-1). Or the fact that has the missing answer.
 */
function placementOf(
  entity: PassThroughEntity,
  group: PassiveGroup,
  context: LimitContext,
): Placement | string {
  const { holding } = entity;
  if (group.type !== "net_rental_real_estate_income" || isPubliclyTraded(entity)) return PART_V;
  if (holding?.activelyParticipated === undefined) {
    return isNotManager(entity) && !activeParticipationAsked(entity, context)
      ? PART_V
      : entity.holdingKey;
  }
  if (!holding.activelyParticipated) return PART_V;
  if (context.filingStatus === "married_filing_separately") {
    if (context.livedApartFromSpouseAllYear === undefined) return SPOUSE_KEYS.livedApartAllYear;
    if (!context.livedApartFromSpouseAllYear) return PART_V;
  }
  if (group.carried === 0) return { current: "part4", prior: "part4" };
  const then = holding.activelyParticipatedWhenLossArose;
  if (then === undefined) return entity.holdingKey;
  return { current: "part4", prior: then ? "part4" : "part5" };
}

/*
 * The activity's rows, columns (a) to (c). Apart from this year's net on Schedule
 * E are the section 1231 gain on Form 4797 ("If an activity has net income on one
 * form or schedule and a net loss on another form or schedule, report the net
 * amounts separately", irs-8582-inst-2025::sec::part-iv-2::b02) and the gain or loss on
 * the sale of the interest or a part of it. A publicly traded partnership's gain on its sale belongs
 * to all of its activities, so its pool adds it once (passive.ts).
 */
function rowsOf(
  entity: PassThroughEntity,
  group: PassiveGroup,
  name: string,
  { current, prior }: Placement,
): PassiveActivity[] {
  const net = totalOf(group.items.filter((item) => !isSection1231(item)));
  const section1231 = totalOf(group.items.filter(isSection1231));
  const gain = isPubliclyTraded(entity) ? 0 : saleGainOf(entity.holding);
  const amounts = [net, section1231, gain];
  const base = {
    factKey: activityKey(entity, group.type),
    k1: { key: entity.key, type: group.type },
    name,
  };
  const thisYear = {
    ...base,
    part: current,
    netIncome: sum(...amounts.map((amount) => Math.max(0, amount))),
    netLoss: sum(...amounts.map((amount) => Math.max(0, -amount))),
    ...(gain === 0 ? {} : { saleGain: gain }),
  };
  if (prior === current) return [{ ...thisYear, priorUnallowedLoss: group.carried }];
  return [
    { ...thisYear, priorUnallowedLoss: 0 },
    { ...base, part: prior, netIncome: 0, netLoss: 0, priorUnallowedLoss: group.carried },
  ];
}

/* The prior-year unallowed loss as an item of its activity, in the activity's box. */
function carriedItem(entity: PassThroughEntity, group: PassiveGroup): PassThroughItem | undefined {
  if (group.carried === 0) return undefined;
  return {
    entityKey: entity.key,
    type: group.type,
    box: K1_ACTIVITIES.find(({ type }) => type === group.type)!.box,
    amount: -group.carried,
    label: `${labelOf(group.type)}: passive loss carried from an earlier year`,
    fromPriorYear: true,
    passiveCarryover: true,
  };
}

/* The activity of a gain with no amount beside it, when it is passive. */
const soldGroup = (entity: PassThroughEntity, type: ItemType): PassiveGroup[] =>
  isPassiveType(entity, type) ? [{ type, items: [], own: [], carried: 0 }] : [];

/* A K-1's passive stage before Form 8582: its activities for the form, or why it stops. */
export function sortPassiveK1(
  { entity, items }: EntityItems,
  context: LimitContext,
): SortedPassiveK1 {
  const stopped = (outcome: StoppedOutcome): SortedPassiveK1 => ({ kind: "stopped", outcome });
  // The gain frees a passive loss, or changes nothing; a loss on a part is itself one.
  const asks = context.passiveLosses === true && isUnplacedOnForm8582(entity, items);
  if (asks && entity.holding?.soldActivity === undefined) {
    return stopped(waitingFor(entity.holdingKey));
  }
  const sold = asks ? soldActivityType(entity) : undefined;
  const hasActivity = sold !== undefined || items.some((item) => activityWithAmount(item));
  if (!hasActivity && carriedPassiveLoss(entity) === 0) {
    return { kind: "sorted", passed: items, activities: [] };
  }
  const early = participationStop(entity, items, sold) ?? caseStop(entity, items, sold);
  if (early) return stopped(early);
  const groups = sold === undefined ? passiveGroupsOf(entity, items) : soldGroup(entity, sold);
  if (!Array.isArray(groups)) return stopped(groups);
  const stop = recharacterizationStop(entity, groups) ?? dispositionStop(entity, groups, context);
  if (stop) return stopped(stop);
  // Net income recharacterized as nonpassive stays off Form 8582 (irs-pub-925-2025::sec::disclosure-requirement::b05).
  const decisions = recharacterizationsIn(entity, groups);
  const passive = groups.filter((_, index) => decisions[index].kind === "passive");
  const inActivity = new Set(passive.flatMap((group) => group.items));
  const passed = items.filter((item) => !inActivity.has(item));
  const activities: PassiveK1Activity[] = [];
  for (const group of passive) {
    const carried = carriedItem(entity, group);
    if (isReleased(entity, group)) {
      passed.push(...released([...group.items, ...(carried ? [carried] : [])]));
      continue;
    }
    // An earlier limit held back all of the activity's loss.
    if (group.items.length === 0 && carried === undefined && sold === undefined) continue;
    const placement = placementOf(entity, group, context);
    if (typeof placement === "string") return stopped(waitingFor(placement));
    const described = passive.length > 1 ? RENTAL_DESCRIPTION[group.type] : undefined;
    const name = described === undefined ? entity.name : `${entity.name}, ${described}`;
    activities.push({
      entity,
      passive: group.items,
      carried,
      rows: rowsOf(entity, group, name, placement),
    });
  }
  return { kind: "sorted", passed, activities };
}
