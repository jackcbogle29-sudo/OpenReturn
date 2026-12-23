/*
 * Which of a partnership K-1's items are one passive activity, and its Form
 * 8582 Part V row (irs-8582-inst-2025::sec::part-v::b01). Passive: a trade or
 * business the partner did not materially participate in, unless it trades
 * securities or commodities for its partners' account (businessIsPassive), and
 * every rental unless a real estate professional materially participated in it
 * (irs-1065k1-inst-2025::sec::passive-activity-limitations::b01, ::b08).
 * The stage that allows the losses is passive.ts; Form 8582 reads the same
 * rows (form8582Rows.ts).
 */

import { businessIsPassive } from "../../facts/kinds/k1Holding.js";
import { isPartnershipK1Form } from "../../facts/kinds/scheduleK1.js";
import { roundDollars, sum } from "../../money.js";
import type { PassiveActivity } from "../8582/activities.js";
import { activityTypeOf, isSection1231 } from "./activityType.js";
import type { PassThroughEntity, PassThroughItem } from "./items.js";
import { labelOf, RENTAL_TYPES } from "./itemTypes.js";
import type { EntityItems, StageOutcome } from "./limits.js";
import { recharacterizationOf } from "./recharacterization.js";
import { passAll, unsupportedFor } from "./stageHelpers.js";

/*
 * The passive items with a place on Form 8582: the ones a Schedule E Part II
 * column takes, and a section 1231 gain, which goes on Form 4797 in full. A
 * passive section 1231 loss is allowed on Form 4797 only as Form 8582 allows it
 * (irs-1065k1-inst-2025::sec::box-10-net-section-1231-gain-loss::b01).
 */
const isRouted = (item: PassThroughItem) =>
  item.type === "ordinary_business_income" ||
  RENTAL_TYPES.includes(item.type) ||
  (isSection1231(item) && (item.amount ?? 0) > 0);

/* The items of a trade or business, and those of a rental. */
const isBusinessItem = (item: PassThroughItem) =>
  activityTypeOf(item) === "ordinary_business_income";
const isRentalItem = (item: PassThroughItem) =>
  RENTAL_TYPES.includes(activityTypeOf(item) ?? item.type);

/* One K-1's passive activity: its Part V row and the items in it. */
export interface PassiveK1Activity {
  entity: PassThroughEntity;
  /* The K-1's other items: they pass the stage untouched. */
  nonpassive: PassThroughItem[];
  /* This year's passive items. */
  passive: PassThroughItem[];
  /* The prior-year unallowed loss (column (c)) as an item, when the holding has one. */
  carried?: PassThroughItem;
  row: PassiveActivity;
}

export type SortedPartnership =
  { kind: "activity"; activity: PassiveK1Activity } | { kind: "outcome"; outcome: StageOutcome };

const hasAmount = (item: PassThroughItem) => (item.amount ?? 0) !== 0;

/* The candidates for the passive activity: the rentals, and the business items of a passive business. */
function candidatesOf(entity: PassThroughEntity, items: PassThroughItem[]): PassThroughItem[] {
  const passiveBusiness = businessIsPassive(entity.holding) === true;
  return items.filter(
    (item) => hasAmount(item) && (isRentalItem(item) || (passiveBusiness && isBusinessItem(item))),
  );
}

/* The K-1's recharacterization (recharacterization.ts), from its own items. */
const recharacterized = (entity: PassThroughEntity) =>
  recharacterizationOf(entity, candidatesOf(entity, entity.items));

/* This year's passive items: the candidates, unless their net income is recharacterized as nonpassive. */
function passiveItemsOf(entity: PassThroughEntity, items: PassThroughItem[]): PassThroughItem[] {
  return recharacterized(entity).kind === "nonpassive" ? [] : candidatesOf(entity, items);
}

const carriedPassiveLoss = (entity: PassThroughEntity) =>
  roundDollars(entity.holding?.carriedLosses?.passive ?? 0);

/* The prior-year unallowed loss as an item of the activity, from the K-1 box of its first item on Schedule E. */
function carriedItem(
  entity: PassThroughEntity,
  passive: PassThroughItem[],
): PassThroughItem | undefined {
  const amount = carriedPassiveLoss(entity);
  if (amount <= 0) return undefined;
  const like = passive.find((item) => !isSection1231(item)) ?? passive[0];
  const type = activityTypeOf(like) ?? like.type;
  return {
    entityKey: entity.key,
    type,
    box: like.box,
    amount: -amount,
    label: `${labelOf(type)}: passive loss carried from an earlier year`,
    fromPriorYear: true,
    passiveCarryover: true,
  };
}

/*
 * Columns (a) and (b) of the row: this year's net on Schedule E, and apart from it
 * the section 1231 gain on Form 4797 ("If an activity has net income on one form
 * or schedule and a net loss on another form or schedule, report the net amounts
 * separately", irs-8582-inst-2025::sec::part-iv-2::b02) and the gain on an entire
 * disposition.
 */
function rowOf(entity: PassThroughEntity, passive: PassThroughItem[]): PassiveActivity {
  const totalOf = (items: PassThroughItem[]) =>
    roundDollars(sum(...items.map((item) => item.amount)));
  const net = totalOf(passive.filter((item) => !isSection1231(item)));
  const section1231 = totalOf(passive.filter(isSection1231));
  const gain = roundDollars(entity.holding?.gainOnDisposition ?? 0);
  return {
    factKey: entity.key,
    part: "part5",
    name: entity.name,
    netIncome: Math.max(0, net) + Math.max(0, section1231) + Math.max(0, gain),
    netLoss: Math.max(0, -net) + Math.max(0, -section1231) + Math.max(0, -gain),
    priorUnallowedLoss: Math.max(0, carriedPassiveLoss(entity)),
  };
}

/* The questions a K-1 with passive candidates waits on, or undefined when answered. */
function missingAnswer(entity: PassThroughEntity, items: PassThroughItem[]): boolean {
  const holding = entity.holding;
  const business = items.some((item) => hasAmount(item) && isBusinessItem(item));
  const rental = items.some((item) => hasAmount(item) && isRentalItem(item));
  const carried = carriedPassiveLoss(entity) > 0;
  if (holding === undefined) return true;
  if ((business || carried) && businessIsPassive(holding) === undefined) return true;
  return rental && holding.realEstateProfessional === undefined;
}

/*
 * Rental real estate goes in Part IV with active participation
 * (irs-8582-inst-2025::sec::part-iv-2::b01); a limited partner cannot actively
 * participate (irs-1065k1-inst-2025::sec::passive-activity-limitations::b16).
 */
function activeParticipation(entity: PassThroughEntity, passive: PassThroughItem[]) {
  const realEstate = passive.some(
    (item) => activityTypeOf(item) === "net_rental_real_estate_income",
  );
  if (!realEstate) return false;
  const k1 = entity.k1;
  if (k1.form === "1065" && k1.partnerType === "limited") return false;
  return entity.holding?.activelyParticipated;
}

/* Why the activity is a case the engine does not handle, or undefined; Part IV is asked apart (partIVNotModeled). */
function caseNotModeled(entity: PassThroughEntity, passive: PassThroughItem[]): string | undefined {
  const k1 = entity.k1;
  if (k1.form === "1065" && k1.publiclyTraded === true) {
    return "a publicly traded partnership's passive items are figured apart from Form 8582 (irs-1065k1-inst-2025::sec::passive-activity-limitations::b10), which is not modeled.";
  }
  if (k1.form === "1065" && k1.moreThanOnePassiveActivity === true) {
    return "more than one passive activity (box 23) needs the partnership's statement of each activity, which is not modeled.";
  }
  if (new Set(passive.map(activityTypeOf)).size > 1) {
    return "a trade or business and a rental, or two kinds of rental, are separate passive activities that the K-1 does not split, which is not modeled.";
  }
  const unrouted = passive.filter((item) => !isRouted(item));
  if (unrouted.some(isSection1231)) {
    return "a passive section 1231 loss goes through Form 8582 before Form 4797 line 2 (irs-4797-inst-2025::sec::passive-loss-limitations::b01), which is not modeled for a K-1.";
  }
  if (unrouted.length > 0) {
    return "a passive item other than ordinary business or rental income (loss) has no Form 8582 row in the engine.";
  }
  return undefined;
}

const PART_IV_NOT_MODELED =
  "rental real estate with active participation goes in Form 8582 Part IV with the special allowance, which is not modeled for a K-1.";

/*
 * An entire disposition with an overall loss (this year's items, the gain on
 * the sale and the carried loss together) is not entered on Form 8582: every
 * loss is allowed in full (irs-8582-inst-2025::sec::reporting-an-entire-disposition-on-form-4797-or::b01).
 */
export function releasedOnDisposition(entity: PassThroughEntity, items = entity.items): boolean {
  if (!isPartnershipK1Form(entity.form) || entity.holding?.disposedOfEntirely !== true)
    return false;
  const passive = passiveItemsOf(entity, items);
  if (passive.length === 0 && carriedPassiveLoss(entity) === 0) return false;
  const row = rowOf(entity, passive);
  return row.netIncome - row.netLoss - row.priorUnallowedLoss < 0;
}

/*
 * An allowed item of a partnership K-1 that Schedule E Part II reports as
 * passive (columns (g) and (h)); a released disposition's losses stay passive.
 */
export function isPassiveItem(entity: PassThroughEntity, item: PassThroughItem): boolean {
  if (!isPartnershipK1Form(entity.form)) return false;
  if (item.passiveCarryover === true) return true;
  return passiveItemsOf(entity, [item]).length > 0;
}

/* A partnership K-1's passive stage before Form 8582: an outcome, or its activity for the form. */
export function sortPartnership({ entity, items }: EntityItems): SortedPartnership {
  const outcome = (value: StageOutcome): SortedPartnership => ({ kind: "outcome", outcome: value });
  const candidates = items.filter((item) => hasAmount(item) && activityTypeOf(item) !== undefined);
  if (candidates.length === 0 && carriedPassiveLoss(entity) === 0) return outcome(passAll(items));
  if (missingAnswer(entity, items)) {
    return outcome({ kind: "waiting", factKeys: [entity.holdingKey] });
  }
  if (candidates.some(isRentalItem) && entity.holding?.realEstateProfessional === true) {
    return outcome(
      unsupportedFor(
        entity,
        [],
        "a real estate professional's rental through a partnership may be nonpassive, which is not modeled.",
      ),
    );
  }
  const passive = candidatesOf(entity, items);
  if (passive.length === 0) {
    return carriedPassiveLoss(entity) > 0
      ? outcome(
          unsupportedFor(
            entity,
            [],
            "a passive loss carried from an earlier year with no passive item this year (a former passive activity, or one whose kind the K-1 does not show) is not modeled.",
          ),
        )
      : outcome(passAll(items));
  }
  const notModeled = caseNotModeled(entity, passive);
  if (notModeled) return outcome(unsupportedFor(entity, passive, notModeled));
  const nonpassive = recharacterized(entity);
  if (nonpassive.kind === "waiting")
    return outcome({ kind: "waiting", factKeys: [entity.holdingKey] });
  if (nonpassive.kind === "unsupported") {
    return outcome(unsupportedFor(entity, passive, nonpassive.reason));
  }
  // Net income recharacterized as nonpassive stays off Form 8582 (irs-pub-925-2025::sec::disclosure-requirement::b05).
  if (nonpassive.kind === "nonpassive") return outcome(passAll(items));
  return withActiveParticipation(entity, items, passive);
}

/* Rental real estate's active participation (Part IV), then the activity. */
function withActiveParticipation(
  entity: PassThroughEntity,
  items: PassThroughItem[],
  passive: PassThroughItem[],
): SortedPartnership {
  const active = activeParticipation(entity, passive);
  if (active === true) {
    return { kind: "outcome", outcome: unsupportedFor(entity, passive, PART_IV_NOT_MODELED) };
  }
  if (active === undefined) {
    return { kind: "outcome", outcome: { kind: "waiting", factKeys: [entity.holdingKey] } };
  }
  return activityOrDisposition(entity, items, passive);
}

/* The activity for Form 8582, or the items an entire disposition releases. */
function activityOrDisposition(
  entity: PassThroughEntity,
  items: PassThroughItem[],
  passive: PassThroughItem[],
): SortedPartnership {
  const disposed = entity.holding?.disposedOfEntirely === true;
  if (disposed && entity.holding?.gainOnDisposition === undefined) {
    return { kind: "outcome", outcome: { kind: "waiting", factKeys: [entity.holdingKey] } };
  }
  const carried = carriedItem(entity, passive);
  const nonpassive = items.filter((item) => !passive.includes(item));
  if (releasedOnDisposition(entity, items)) {
    return {
      kind: "outcome",
      outcome: { kind: "applied", allowed: [...items, ...(carried ? [carried] : [])], carried: [] },
    };
  }
  return {
    kind: "activity",
    activity: { entity, nonpassive, passive, carried, row: rowOf(entity, passive) },
  };
}
