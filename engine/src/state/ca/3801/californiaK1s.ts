/*
 * FTB 3801's part of the K-1s on federal Schedule E, in California amounts,
 * figured from the facts (resolver side).
 *
 * The owner of a passive interest skips Step 1 and uses "the California amount
 * from your Schedule K-1 (565, 568, or 100S), column (d), to complete Part IV and
 * Part V" (ca-3801-inst-2025::sec::step-1-figuring-your-california-passive-activity-income-loss::b01).
 * Column (d) is the federal amount with column (c); column (c) of Parts IV and V is
 * California's own prior year unallowed loss. So a K-1 is made again in California's
 * amounts (californiaView.ts) and goes through the federal rules, passive or not: "you
 * must first apply the basis, at-risk, and the passive activity loss limitations"
 * (ca-565-sched-k1-inst-2025::sec::schedule-k-1-565::b01).
 * - Basis and at-risk come first
 *   (ca-3801-inst-2025::sec::c-coordination-with-other-limitations::b01), then the
 *   rows of Parts IV and V (passThrough/passiveActivity.ts);
 * - a publicly traded partnership (PTP) stays off Side 1 and is limited alone, on
 *   "California amounts" (ca-3801-inst-2025::sec::passive-activity-loss-rules-for-partners-in-ptps::b01,
 *   ::b03), by the federal limit for its pool (passThrough/passive.ts).
 * The adjustment worksheet for Schedule E lists every K-1 on that schedule, passive
 * or not (ca-3801-inst-2025::sec::step-4-figuring-the-california-adjustment::b02).
 * Without the form, Schedule CA line 5 takes the same amounts (withoutForm).
 */

import type { PassiveActivity } from "../../../federal/8582/activities.js";
import { isSection1231 } from "../../../federal/passThrough/activityType.js";
import {
  entityTitle,
  type PassThroughEntity,
  type PassThroughItem,
} from "../../../federal/passThrough/items.js";
import type { LimitContext } from "../../../federal/passThrough/limits.js";
import { noSpecialAllowance, sortPassiveK1 } from "../../../federal/passThrough/passiveActivity.js";
import { activityWithAmount, isPassiveItem } from "../../../federal/passThrough/passiveGroups.js";
import { isPubliclyTraded } from "../../../federal/passThrough/publiclyTraded.js";
import { sum } from "../../../money.js";
import { californiaBasesMissing } from "../k1SaleBasis.js";
import { californiaLimits, type CaliforniaK1Result } from "./californiaLimits.js";
import type { CaActivity } from "./californiaRentals.js";
import { adjustmentOf, netOf, onScheduleE, type Facts } from "./californiaView.js";

/* A K-1's passive activity, or what else the K-1 has on Schedule E. */
export interface CaK1Activity extends CaActivity {
  /* What Schedule E takes from it after the federal limits: the worksheet's column (d). */
  federalNet: number;
  /* The net gain portion of a PTP, which FTB 3526 line 4a takes too. */
  ptpNetGain?: true;
}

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
 * What Schedule CA line 5 needs besides column (c) when the form does not file: every
 * passive K-1 then has income alone, unless it has a loss that the basis or the at-risk
 * limit held back earlier, and one that is not passive can have a loss that these limits
 * cut on one of the returns.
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

type Outcome =
  | { kind: "ready"; activities: CaK1Activity[] }
  | { kind: "waiting"; factKeys: string[] }
  | { kind: "unsupported"; reason: string };

const BENEFICIARY_LOSS =
  "its California Schedule K-1 (541) has a loss where the federal K-1 has income, and the loss rules for a beneficiary are not issued (irs-1041k1-inst-2025::sec::box-5-other-portfolio-and-nonbusiness-income::b01) or modeled.";

const gapOf = (entity: PassThroughEntity, reason: string, passive = true): Outcome => ({
  kind: "unsupported",
  reason: `${entityTitle(entity)}${passive ? " on FTB 3801" : ""}: ${reason}`,
});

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
  partVCarry?: number,
): Outcome {
  const sorted = sortPassiveK1({ entity: view, items }, context);
  if (sorted.kind === "stopped") return sorted.outcome;
  const activities = sorted.activities.map(({ rows: [current, ...prior], passive }) => ({
    factKey: current.factKey,
    worksheetName: current.name,
    passive: true,
    rows: [withScheduleD1Gain(current, netOf(passive.filter(isSection1231))), ...prior],
    californiaNet: current.netIncome - current.netLoss,
    federalNet: netOf(federal.filter((item) => activityWithAmount(item) === current.k1?.type)),
  }));
  if (partVCarry) {
    /*
     * Do not assign the prior loss to a box. Part V and the California
     * adjustment both use one Schedule E total. An unresolved rental
     * allowance or a Part IV row still needs a split (2025 Form 8582, p. 10).
     */
    const rows = activities.flatMap((activity) => activity.rows);
    const needsParticipation =
      view.holding?.activelyParticipated === undefined &&
      !noSpecialAllowance(context) &&
      rows.some((row) => row.k1?.type === "net_rental_real_estate_income");
    if (needsParticipation || rows.length < 2 || rows.some((row) => row.part !== "part5")) {
      return gapOf(
        view,
        "the loss carried from more than one activity needs a split between Parts IV and V.",
      );
    }
    const total = sum(...rows.map((row) => row.netIncome));
    const combined = {
      ...rows[0],
      factKey: view.key,
      name: view.name,
      netIncome: total,
      priorUnallowedLoss: partVCarry,
    };
    return {
      kind: "ready",
      activities: [{ ...restOf(view, total, federal, true), rows: [combined] }],
    };
  }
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

/* The worksheet takes the same limited items as Schedules D and D-1. */
function californiaOutcome(
  { entity, limit, passive }: CaliforniaK1Result,
  context: LimitContext,
): Outcome {
  if (limit.kind !== "allowed") return limit;
  const { view, allowed } = limit;
  const federal = onScheduleE(entity, limit.federal);
  if (entity.form === "1041") {
    const rest = restOf(entity, netOf(federal) + adjustmentOf(entity), federal);
    return rest.californiaNet < 0
      ? gapOf(entity, BENEFICIARY_LOSS, passive)
      : { kind: "ready", activities: [rest] };
  }
  const california = onScheduleE(view, allowed);
  if (passive && isPubliclyTraded(view)) return fromPtp(view, california, federal);
  if (passive) return onPartsIVAndV(view, allowed, federal, context, limit.partVCarry);
  return { kind: "ready", activities: [restOf(view, netOf(california), federal)] };
}

/*
 * Every K-1 with something for Schedule E, or with a passive loss carried from an earlier
 * year. `rentalLoss`: a rental has a passive loss for California.
 */
export function californiaK1s(
  facts: Facts,
  entities: ReadonlyArray<PassThroughEntity>,
  federal: LimitContext,
  rentalLoss = false,
): CaliforniaK1s {
  const { context, results } = californiaLimits(facts, entities, federal, rentalLoss);
  /*
   * FTB 3801 Part VII shares unallowed losses by activity. A competing
   * loss can change that allocation even with the same total on line 3.
   */
  const competing =
    rentalLoss ||
    results.filter(
      ({ hasLoss, passive, entity }) => passive && hasLoss && !isPubliclyTraded(entity),
    ).length > 1;
  const listed = results
    .filter(
      ({ entity, passive }) =>
        passive ||
        onScheduleE(entity, entity.items).length > 0 ||
        onScheduleE(entity, entity.priorYearItems).length > 0 ||
        adjustmentOf(entity) !== 0,
    )
    .map((each) => ({
      ...each,
      outcome:
        competing && each.limit.kind === "allowed" && each.limit.partVCarry
          ? gapOf(
              each.entity,
              "a carried loss must be split by activity to allocate unallowed losses in Part VII.",
            )
          : californiaOutcome(each, context),
    }));
  type Listed = (typeof listed)[number];
  const keysOf = ({ outcome }: Listed) => (outcome.kind === "waiting" ? outcome.factKeys : []);
  const activitiesOf = ({ outcome }: Listed) =>
    outcome.kind === "ready" ? outcome.activities : [];
  const reasonIn = (some: Listed[]) =>
    some.flatMap(({ outcome }) => (outcome.kind === "unsupported" ? [outcome.reason] : []))[0];
  const passives = listed.filter(({ passive }) => passive);
  const others = listed.filter(({ passive }) => !passive);
  // California's basis of a sale moves its gain, and files nothing.
  const filing = (each: Listed) => {
    const ofSale = californiaBasesMissing(facts, each.entity.holding);
    return keysOf(each).filter((key) => !ofSale.includes(key));
  };
  /*
   * Without the form the passive stage cannot cut another loss. Compare
   * Schedule E items only, not passive rows which can contain sale gains
   * and amounts from D-1. An explicit no-file decision with a difference
   * and a loss is a gap in formScope.ts.
   */
  const beyondOf = ({ entity, limit, passive, hasLoss }: Listed) => {
    if (limit.kind !== "allowed" || entity.form === "1041" || (passive && hasLoss)) return 0;
    const california = netOf(onScheduleE(limit.view, limit.allowed));
    const federalNet = netOf(onScheduleE(entity, limit.federal));
    return california - federalNet - adjustmentOf(entity);
  };
  const openKeys = passives.flatMap(filing);
  return {
    activities: listed.flatMap(activitiesOf),
    gap: reasonIn(passives),
    worksheetGap: reasonIn(others),
    waitingKeys: listed.flatMap(keysOf),
    openKeys,
    triggers: passives.filter(({ hasLoss }) => hasLoss).map(({ entity }) => entity.key),
    withoutForm: {
      beyondColumnC: sum(...listed.map(beyondOf)),
      gap: reasonIn(listed.filter(({ totalOnly }) => !totalOnly)),
      waitingKeys: [...openKeys, ...others.flatMap(keysOf)],
      passiveDiffers: passives.some(({ differs }) => differs),
    },
  };
}
