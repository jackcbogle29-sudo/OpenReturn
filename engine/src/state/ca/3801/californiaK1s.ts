/*
 * FTB 3801's part of the K-1s on federal Schedule E, in California amounts,
 * figured from the facts (resolver side).
 *
 * The owner of a passive interest skips Step 1 and uses "the California amount
 * from your Schedule K-1 (565, 568, or 100S), column (d), to complete Part IV and
 * Part V" (ca-3801-inst-2025::sec::step-1-figuring-your-california-passive-activity-income-loss::b01).
 * Column (d) is the federal amount with column (c); column (c) of Parts IV and V is
 * California's own prior year unallowed loss. So a K-1 is made again in California's
 * amounts (californiaView.ts) and goes through the federal rules, passive or not:
 * - basis and at-risk first (californiaLimits.ts;
 *   ca-3801-inst-2025::sec::c-coordination-with-other-limitations::b01), then the
 *   rows of Parts IV and V (passThrough/passiveActivity.ts);
 * - a publicly traded partnership (PTP) stays off Side 1 and is limited alone, on
 *   "California amounts" (ca-3801-inst-2025::sec::passive-activity-loss-rules-for-partners-in-ptps::b01,
 *   ::b03), by the federal limit for its pool (passThrough/passive.ts).
 * The adjustment worksheet for Schedule E lists every K-1 on that schedule, passive
 * or not (ca-3801-inst-2025::sec::step-4-figuring-the-california-adjustment::b02).
 *
 * So each K-1 comes to one outcome: its amounts, a gap or a wait. When the form files, its
 * parts and that worksheet read it; when it does not, Schedule CA line 5 reads the same one
 * (withoutForm). Both read every K-1 of the list.
 */

import type { PassiveActivity } from "../../../federal/8582/activities.js";
import { isSection1231 } from "../../../federal/passThrough/activityType.js";
import { carriedAtRiskItems } from "../../../federal/passThrough/atRisk.js";
import { mayBePassive, withPassiveDeductions } from "../../../federal/passThrough/form8582Rows.js";
import {
  entityTitle,
  type PassThroughEntity,
  type PassThroughItem,
} from "../../../federal/passThrough/items.js";
import {
  applyLossLimits,
  type LimitContext,
  type StageOutcome,
  type StoppedOutcome,
} from "../../../federal/passThrough/limits.js";
import { passiveLimit } from "../../../federal/passThrough/passive.js";
import {
  isUnplacedOnForm8582,
  sortPassiveK1,
} from "../../../federal/passThrough/passiveActivity.js";
import { activityWithAmount, isPassiveItem } from "../../../federal/passThrough/passiveGroups.js";
import { isPubliclyTraded } from "../../../federal/passThrough/publiclyTraded.js";
import { routeEntities, type RoutedEntity } from "../../../federal/passThrough/routing.js";
import { unsupportedFor } from "../../../federal/passThrough/stageHelpers.js";
import { sum } from "../../../money.js";
import { californiaBasesMissing } from "../k1SaleBasis.js";
import { BEFORE_PASSIVE, californiaItems, type CaliforniaItems } from "./californiaLimits.js";
import type { CaActivity } from "./californiaRentals.js";
import {
  adjustmentOf,
  californiaAmountsOf,
  isOnScheduleE,
  netOf,
  onScheduleE,
  SECTION_1231,
  type CaliforniaAmounts,
  type Facts,
} from "./californiaView.js";

/* A K-1's passive activity, or what else the K-1 has on Schedule E. */
export interface CaK1Activity extends CaActivity {
  /* What Schedule E takes from it after the federal limits: the worksheet's column (d). */
  federalNet: number;
  /* The net gain portion of a PTP, which FTB 3526 line 4a takes too. */
  ptpNetGain?: true;
}

/* When the form files, its parts and its worksheet read everything here but withoutForm. */
export interface CaliforniaK1s {
  activities: CaK1Activity[];
  /* Why the form cannot take a passive K-1: every field of it shows the reason. */
  gap?: string;
  /* Why the Schedule E worksheet cannot list a K-1 that is not passive. */
  worksheetGap?: string;
  /* The answers the K-1s wait on. */
  waitingKeys: string[];
  /* Those of a K-1 that is or may be passive: a missing answer could file the form. */
  openKeys: string[];
  /* The K-1s with a passive loss, this year's or an earlier year's, on either return. */
  triggers: string[];
  withoutForm: K1sWithoutForm;
}

/*
 * What Schedule CA line 5 needs besides column (c) when the form does not file. No K-1 then
 * has a passive loss, so every activity's amount counts as the basis and at-risk limits
 * leave it, and nobody needs to know which activity an amount belongs to.
 */
export interface K1sWithoutForm {
  /* California's net less the federal one, above or below column (c). */
  beyondColumnC: number;
  gap?: string;
  /* The answers it waits on: line 5 asks for the open ones too, since a form that is not decided asks for nothing. */
  waitingKeys: string[];
  /* A passive K-1 has a California amount of its own: with a loss on the return, its place is the form. */
  passiveDiffers: boolean;
}

/* What one K-1 comes to: its amounts, or why they are not known. */
type Outcome = { kind: "ready"; activities: CaK1Activity[] } | StoppedOutcome;

const BENEFICIARY_LOSS =
  "its California Schedule K-1 (541) has a loss where the federal K-1 has income, and the loss rules for a beneficiary are not issued (irs-1041k1-inst-2025::sec::box-5-other-portfolio-and-nonbusiness-income::b01) or modeled.";

const gapOnForm = (entity: PassThroughEntity, reason: string) =>
  `${entityTitle(entity)} on FTB 3801: ${reason}`;

const restOf = (
  { key, name }: PassThroughEntity,
  california: number,
  federal: PassThroughItem[],
  passive = false,
): CaK1Activity => ({
  factKey: key,
  worksheetName: name,
  passive,
  rows: [],
  californiaNet: california,
  federalNet: netOf(federal),
});

const oneLine = (line: CaK1Activity): Outcome => ({ kind: "ready", activities: [line] });

/* A section 1231 gain is in the row's column (a), and Schedule D-1 reports it (b-special-rules::b07). */
const withScheduleD1Gain = (row: PassiveActivity, gain: number): PassiveActivity =>
  gain === 0 ? row : { ...row, otherForms: [{ form: "form4797_part_i", net: gain }] };

/*
 * The activities of a passive K-1 on Parts IV and V, and what passes the passive
 * limit as it is: nonpassive items, net income treated as nonpassive, and the
 * losses that a sale of the interest releases (judged by California's gain on it).
 */
function onPartsIVAndV(
  view: PassThroughEntity,
  items: PassThroughItem[],
  federal: PassThroughItem[],
  context: LimitContext,
): Outcome {
  const sorted = sortPassiveK1({ entity: view, items }, context);
  if (sorted.kind === "stopped") return sorted.outcome;
  const activities = sorted.activities.map(({ rows: [current, ...prior], passive }) => ({
    factKey: current.factKey,
    worksheetName: current.name,
    passive: true,
    rows: [withScheduleD1Gain(current, netOf(passive.filter(isSection1231))), ...prior],
    californiaNet: netOf(onScheduleE(view, passive)),
    federalNet: netOf(federal.filter((item) => activityWithAmount(item) === current.k1?.type)),
  }));
  const types = sorted.activities.map(({ rows }) => rows[0].k1?.type);
  const rest = onScheduleE(view, sorted.passed);
  const federalRest = federal.filter((item) => !types.includes(activityWithAmount(item)));
  if (rest.length + federalRest.length === 0) return { kind: "ready", activities };
  const released = rest.some((item) => item.releasedByDisposition === true);
  return {
    kind: "ready",
    activities: [...activities, restOf(view, netOf(rest), federalRest, released)],
  };
}

/*
 * A PTP's lines, "From PTP": its net gain portion is nonpassive, and the rest of its
 * passive income and losses is passive
 * (ca-3801-inst-2025::sec::passive-activity-loss-rules-for-partners-in-ptps::b05).
 */
function fromPtp(
  view: PassThroughEntity,
  california: PassThroughItem[],
  federal: PassThroughItem[],
): Outcome {
  const parts: Array<[(item: PassThroughItem) => boolean, Partial<CaK1Activity>]> = [
    [(item) => item.ptpNetGain === true, { ptpNetGain: true }],
    [(item) => isPassiveItem(view, item), { passive: true }],
    [(item) => item.ptpNetGain !== true && !isPassiveItem(view, item), {}],
  ];
  const activities = parts.flatMap(([isIn, marks]) => {
    const [ours, theirs] = [california.filter(isIn), federal.filter(isIn)];
    if (ours.length + theirs.length === 0) return [];
    const line = restOf(view, netOf(ours), theirs);
    return [{ ...line, ...marks, worksheetName: `From PTP: ${view.name}` }];
  });
  return { kind: "ready", activities };
}

/*
 * What a PTP's pool allows of a section 1231 loss is on Schedule D-1, which takes the
 * federal part (schedule-d-1/k1Rows.ts): another part has no line.
 */
const otherPartOf1231Loss = (
  view: PassThroughEntity,
  california: PassThroughItem[],
  federal: PassThroughItem[],
) => {
  const total = (items: PassThroughItem[]) => netOf(items.filter(isSection1231));
  return total(view.items) < 0 && total(california) !== total(federal);
};

/* A K-1 on the list. */
interface Listed {
  entity: PassThroughEntity;
  amounts: CaliforniaAmounts;
  passive: boolean;
  /* What the federal limits allow of it. */
  federal: PassThroughItem[];
  /* What California's basis and at-risk limits allow of its part of Schedule E, or why it stops before the passive limit. */
  left: CaliforniaItems;
}

/* A beneficiary has no basis limit, and its column (c) goes with its federal amount. */
function beneficiaryOutcome({ entity, federal }: Listed): Outcome {
  const items = onScheduleE(entity, federal);
  const rest = restOf(entity, netOf(items) + adjustmentOf(entity), items);
  return rest.californiaNet < 0 ? unsupportedFor(entity, [], BENEFICIARY_LOSS) : oneLine(rest);
}

/* A K-1 after the passive limit; `pooled` is what its pool allows of a PTP. */
function outcomeOf(each: Listed, pooled: StageOutcome | undefined, context: LimitContext): Outcome {
  const { entity, amounts, left } = each;
  if (left.kind !== "allowed") return left;
  if (entity.form === "1041") return beneficiaryOutcome(each);
  const { view, passive, rowsGap } = amounts;
  const federal = onScheduleE(entity, each.federal);
  if (pooled !== undefined) {
    if (pooled.kind !== "applied") return pooled;
    return otherPartOf1231Loss(view, pooled.allowed, each.federal)
      ? { kind: "unsupported", reason: gapOnForm(entity, SECTION_1231) }
      : fromPtp(view, onScheduleE(view, pooled.allowed), federal);
  }
  return passive && rowsGap === undefined
    ? onPartsIVAndV(view, left.items, federal, context)
    : oneLine(restOf(view, netOf(onScheduleE(view, left.items)), federal));
}

/* What the pools of the publicly traded partnerships allow, by K-1: the K-1s of one share its pool. */
const pooledOf = (listed: ReadonlyArray<Listed>, context: LimitContext) =>
  passiveLimit(
    listed.flatMap(({ entity, amounts, left }) =>
      left.kind === "allowed" && amounts.passive && isPubliclyTraded(entity)
        ? [{ entity: amounts.view, items: left.items }]
        : [],
    ),
    context,
  );

/*
 * Every K-1 with something for Schedule E, of this year or held back in an earlier one.
 * `rentalLoss`: a rental has a passive loss for California.
 */
export function californiaK1s(
  facts: Facts,
  entities: ReadonlyArray<PassThroughEntity>,
  federal: LimitContext,
  rentalLoss = false,
): CaliforniaK1s {
  const amounts = new Map(
    entities.map((entity) => [entity.key, californiaAmountsOf(facts, entity)]),
  );
  const amountsOf = ({ key }: PassThroughEntity) => amounts.get(key)!;
  const hasLoss = (entity: PassThroughEntity) =>
    withPassiveDeductions(entity) || amountsOf(entity).passiveLoss;
  // California can have a passive loss where the federal return has none.
  const passiveLosses = federal.passiveLosses === true || rentalLoss || entities.some(hasLoss);
  const context = { ...federal, passiveLosses };
  // Its gain could free that loss, and nobody has said what the entity did.
  const saleUnplaced = (entity: PassThroughEntity) =>
    passiveLosses &&
    isUnplacedOnForm8582(entity, entity.items) &&
    entity.holding?.soldActivity === undefined;
  const beforePassive = new Map(
    applyLossLimits(entities, federal, BEFORE_PASSIVE).map((limited) => [
      limited.entity.key,
      limited.kind === "allowed" ? limited.allowed : [],
    ]),
  );
  const leftOf = (routed: RoutedEntity): CaliforniaItems => {
    const { entity } = routed;
    if (routed.kind === "waiting") return routed;
    if (routed.kind === "unsupported") {
      return { kind: "unsupported", reason: routed.reasons.join(" ") };
    }
    const own = amountsOf(entity);
    if (saleUnplaced(entity)) return { kind: "waiting", factKeys: [entity.holdingKey] };
    if (own.waitsOn.length > 0) return { kind: "waiting", factKeys: own.waitsOn };
    const goesOnE = isOnScheduleE(entity);
    const isPart = (item: PassThroughItem) =>
      goesOnE(item) || (own.passive && isSection1231(item));
    return californiaItems(own, beforePassive.get(entity.key) ?? [], isPart, context);
  };

  const listed = routeEntities(entities, federal)
    .map((routed): Listed => {
      const { entity } = routed;
      // A beneficiary's rental or business income is not on the form (decision passThrough-8).
      const passive =
        entity.form === "1041"
          ? mayBePassive(entity) && routed.kind !== "routed"
          : amountsOf(entity).passive || saleUnplaced(entity);
      const allowed = routed.kind === "waiting" ? [] : routed.allowed;
      const left = leftOf(routed);
      return { entity, amounts: amountsOf(entity), passive, federal: allowed, left };
    })
    .filter(({ entity, passive }) => {
      const items = [...entity.items, ...entity.priorYearItems, ...carriedAtRiskItems(entity)];
      return passive || onScheduleE(entity, items).length > 0 || adjustmentOf(entity) !== 0;
    });
  const pooled = pooledOf(listed, context);
  const known = listed.map((each) => ({
    ...each,
    outcome: outcomeOf(each, pooled.get(each.entity.key), context),
  }));

  type Known = (typeof known)[number];
  const keysOf = ({ outcome }: Known) => (outcome.kind === "waiting" ? outcome.factKeys : []);
  // California's basis of a sale moves its gain, and files nothing.
  const filing = (each: Known) => {
    const ofSale = californiaBasesMissing(facts, each.entity.holding);
    return keysOf(each).filter((key) => !ofSale.includes(key));
  };
  const activitiesOf = ({ outcome }: Known) => (outcome.kind === "ready" ? outcome.activities : []);
  const reasonOf = ({ outcome }: Known) =>
    outcome.kind === "unsupported" ? outcome.reason : undefined;
  const reasonOnForm = (each: Known) => {
    const { entity, amounts: own } = each;
    return reasonOf(each) ?? (own.rowsGap && gapOnForm(entity, own.rowsGap));
  };
  const firstOf = (some: Known[], reason: (each: Known) => string | undefined) =>
    some.map(reason).find((each) => each !== undefined);
  // With no difference California takes the federal amount: what the passive limit made of it, too.
  const beyondOf = (each: Known) => {
    const activities = activitiesOf(each);
    if (!each.amounts.differs || activities.length === 0) return 0;
    const net = sum(...activities.map((one) => one.californiaNet - one.federalNet));
    return net - adjustmentOf(each.entity);
  };
  const passives = known.filter(({ passive }) => passive);
  const openKeys = passives.flatMap(filing);
  return {
    activities: known.flatMap(activitiesOf),
    gap: firstOf(passives, reasonOnForm),
    worksheetGap: firstOf(
      known.filter(({ passive }) => !passive),
      reasonOnForm,
    ),
    waitingKeys: known.flatMap(keysOf),
    openKeys,
    triggers: passives.filter(({ entity }) => hasLoss(entity)).map(({ entity }) => entity.key),
    withoutForm: {
      beyondColumnC: sum(...known.map(beyondOf)),
      gap: firstOf(known, reasonOf),
      waitingKeys: known.flatMap(filing),
      passiveDiffers: passives.some(
        ({ amounts: own }) => own.differs && own.waitsOn.length === 0,
      ),
    },
  };
}
