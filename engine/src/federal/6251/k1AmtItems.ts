/*
 * The alternative minimum tax items of a partnership's or an S corporation's K-1
 * (box 17, or box 15 of an S corporation's): "Use the information reported in box 17
 * ... to prepare your Form 6251"
 * (irs-1065k1-inst-2025::sec::box-17-alternative-minimum-tax::b01, ::b02;
 * irs-1120sk1-inst-2025::sec::box-15-alternative-minimum-tax-amt-items::b02, ::b03).
 * They change Form 6251 and nothing else. A trust's box 12 is statedInputs.ts.
 *
 * - Code A (depreciation), B (gain or loss) and C (depletion) are adjustments. The
 *   resolver adds them to the taxpayer's own (AmtStatedAdjustments).
 * - Codes D and E (oil, gas and geothermal income and deductions) and F (the
 *   statement's other items) are no adjustment by themselves: a gap on line 2t or 3,
 *   until the taxpayer states the wells or the other adjustments.
 *
 * DECISION (2026-12-23, by the author, 6251-3): codes A and C of a passive activity
 * go on line 2m.
 * - Text A: "Code A. Post-1986 depreciation adjustment ... report this amount on Form
 *   6251, Part I, line 2l", and code C "line 2d" (::b01).
 * - Text B: "Don't use line 2l for depreciation related to ... Passive activities.
 *   Take this adjustment into account on line 2m"
 *   (irs-6251-inst-2025::sec::line-2l-post-1986-depreciation::b01), and line 2m's
 *   example takes a K-1's adjustments into the activity's income
 *   (::line-2m-passive-activities::b01).
 * The engine follows text B, the form's own instructions. The adjustment changes the
 * AMT income by its full amount only when no loss is held back: a loss limit must be
 * figured again with it (::line-2m-passive-activities::b01, ::line-2n-loss-limitations::b02),
 * which is a gap on line 2m or 2n. Either way it moves line 4 by no more than itself
 * (`atMost`), so whoFilesByLines.ts can tell that no minimum tax is due.
 */

import { businessIsPassive } from "../../facts/kinds/k1Holding.js";
import { roundDollars, sum } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import { resolve8582Info } from "../8582/resolveInfo.js";
import {
  describeItem,
  entityTitle,
  type PassThroughEntity,
  type PassThroughItem,
} from "../passThrough/items.js";
import { RENTAL_TYPES, roleOf } from "../passThrough/itemTypes.js";
import { isPubliclyTraded } from "../passThrough/publiclyTraded.js";
import { routedOnReturn } from "../passThrough/receipts.js";
import type { RoutedEntity } from "../passThrough/routing.js";
import type { AmtStatedAdjustments } from "./filingInfo.js";

const ADJUSTMENTS = [
  "depletion",
  "dispositionOfProperty",
  "postDepreciation1986",
  "passiveActivities",
] as const satisfies ReadonlyArray<keyof AmtStatedAdjustments>;
export type K1Adjustment = (typeof ADJUSTMENTS)[number];
type GapLine = "line2m" | "line2n" | "line2t" | "line3";

export interface K1AmtItems {
  /* The taxpayer's own adjustments, without the K-1s'. */
  stated: AmtStatedAdjustments;
  /* What the K-1s add to the stated adjustments. */
  adjustments: Partial<Record<K1Adjustment, number>>;
  /* Why a line is not known. */
  gaps: Partial<Record<GapLine, string>>;
  /* The K-1s whose answers the lines wait for. */
  waitsOn: string[];
  /* The most that every item together can add to line 4; undefined when one has no such bound. */
  atMost?: number;
}

/* partnershipBoxes.ts and sCorporationBoxes.ts: the detail of codes A, B and C. */
const ADJUSTMENT_OF: Readonly<Record<string, K1Adjustment>> = {
  post_1986_depreciation: "postDepreciation1986",
  adjusted_gain_or_loss: "dispositionOfProperty",
  depletion: "depletion",
};
const WELL_DETAILS = ["oil_gas_geothermal_gross_income", "oil_gas_geothermal_deductions"];

const lossesIn = (items: ReadonlyArray<PassThroughItem>) =>
  sum(
    ...items
      .filter(({ type, amount }) => roleOf(type) === "deduction" || (amount ?? 0) < 0)
      .map(({ amount }) => Math.abs(amount ?? 0)),
  );

/* A loss limit holds back a loss of this K-1 or lets in one from an earlier year, or it stopped the K-1. */
function isLimited(k1: Exclude<RoutedEntity, { kind: "waiting" }>): boolean {
  const { entity, allowed } = k1;
  return (
    k1.kind === "unsupported" ||
    (entity.holding?.carriedLosses?.passive ?? 0) > 0 ||
    entity.priorYearItems.length > 0 ||
    lossesIn(entity.items) !== lossesIn(allowed)
  );
}

/* The K-1's activity is passive: its business, or its rental when it has no business. */
function isPassive({ holding, items }: PassThroughEntity): boolean {
  const has = (types: ReadonlyArray<string>) => items.some(({ type }) => types.includes(type));
  const rentalOnly = has(RENTAL_TYPES) && !has(["ordinary_business_income"]);
  return rentalOnly
    ? holding?.realEstateProfessional !== true
    : businessIsPassive(holding) !== false;
}

const reason = (entity: PassThroughEntity, items: PassThroughItem[], why: string) =>
  `${entityTitle(entity)}: ${items.map(describeItem).join(", ")}: ${why}`;
const LIMITED =
  "a loss limit applies, and for the alternative minimum tax it must be figured again with this item, which the engine does not do. The owner can state the difference in the loss or income that is allowed: Form 6251 line 2m for a passive activity, line 2n for the basis or at-risk limit.";
const WELLS =
  "Form 6251 line 2t needs the intangible drilling costs of the wells, which only the K-1's statement gives.";
const OTHER = "only the K-1's statement says on which line of Form 6251 each amount goes.";

const isAmtItem = ({ type, amount }: PassThroughItem) => type === "amt_item" && amount !== 0;
const adjustmentOf = ({ detail }: PassThroughItem) => ADJUSTMENT_OF[detail ?? ""];

/* The adjustment that code A, B or C of a partnership's or an S corporation's K-1 is; undefined for every other item. */
export function k1AdjustmentLine(
  entity: PassThroughEntity,
  item: PassThroughItem,
): K1Adjustment | undefined {
  const own = adjustmentOf(item);
  const passive = own !== undefined && own !== "dispositionOfProperty" && isPassive(entity);
  return passive ? "passiveActivities" : own;
}
const isWell = ({ detail }: PassThroughItem) => WELL_DETAILS.includes(detail ?? "");

/* Codes D, E and F of one K-1: the lines that its statement alone can fill, while the taxpayer has not. */
function statementGaps(
  entity: PassThroughEntity,
  stated: AmtStatedAdjustments,
): K1AmtItems["gaps"] {
  const items = entity.items.filter((item) => isAmtItem(item) && adjustmentOf(item) === undefined);
  const wells = items.filter(isWell);
  const other = items.filter((item) => !isWell(item));
  const wellsStated = stated.oilGasWells !== undefined || stated.geothermalWells !== undefined;
  return {
    ...(wells.length > 0 && !wellsStated ? { line2t: reason(entity, wells, WELLS) } : {}),
    ...(other.length > 0 && stated.otherAdjustments === undefined
      ? { line3: reason(entity, other, OTHER) }
      : {}),
  };
}

/* Codes A, B and C of one K-1 on their lines, or the gap of a limit; empty when the taxpayer's own figure has them. */
function adjustmentsOfK1(
  k1: Exclude<RoutedEntity, { kind: "waiting" }>,
  stated: AmtStatedAdjustments,
  files8582: boolean,
): Pick<K1AmtItems, "adjustments" | "gaps"> & { atMost: number } {
  const { entity } = k1;
  const items = entity.items.filter((item) => isAmtItem(item) && adjustmentOf(item) !== undefined);
  const passive = isPassive(entity);
  const limited = isLimited(k1) || (passive && files8582 && !isPubliclyTraded(entity));
  const ownFigure = passive
    ? stated.passiveActivities
    : limited
      ? stated.lossLimitations
      : undefined;
  if (items.length === 0 || ownFigure !== undefined)
    return { adjustments: {}, gaps: {}, atMost: 0 };
  const atMost = sum(...items.map(({ amount }) => Math.abs(amount ?? 0)));
  if (limited) {
    const line = passive ? "line2m" : "line2n";
    return { adjustments: {}, gaps: { [line]: reason(entity, items, LIMITED) }, atMost };
  }
  const adjustments: K1AmtItems["adjustments"] = {};
  for (const item of items) {
    const line = k1AdjustmentLine(entity, item)!;
    adjustments[line] = sum(adjustments[line], roundDollars(item.amount));
  }
  return { adjustments, gaps: {}, atMost };
}

const addAdjustments = (parts: ReadonlyArray<K1AmtItems["adjustments"]>) =>
  Object.fromEntries(
    ADJUSTMENTS.map((line) => [line, sum(...parts.map((part) => part[line]))]).filter(
      ([, amount]) => amount !== 0,
    ),
  ) as K1AmtItems["adjustments"];

/* Every such item of the return; undefined with none. */
export function k1AmtItems(
  inputs: ResolverInputs,
  stated: AmtStatedAdjustments,
): K1AmtItems | undefined {
  const k1s = routedOnReturn(inputs).filter(
    ({ entity }) => entity.form !== "1041" && entity.items.some(isAmtItem),
  );
  if (k1s.length === 0) return undefined;
  const files8582 = resolve8582Info(inputs).mustFile?.["form-8582"]?.value === true;
  const known = k1s.flatMap((k1) =>
    k1.kind === "waiting" ? [] : [adjustmentsOfK1(k1, stated, files8582)],
  );
  const statement: K1AmtItems["gaps"] = Object.assign(
    {},
    ...k1s.map(({ entity }) => statementGaps(entity, stated)),
  );
  return {
    stated,
    adjustments: addAdjustments(known.map(({ adjustments }) => adjustments)),
    gaps: Object.assign({ ...statement }, ...known.map(({ gaps }) => gaps)),
    waitsOn: k1s.flatMap((k1) => (k1.kind === "waiting" ? k1.factKeys : [])),
    ...(Object.keys(statement).length === 0
      ? { atMost: roundDollars(sum(...known.map(({ atMost }) => atMost))) }
      : {}),
  };
}

/* The stated adjustments with the K-1s' added. */
export function withK1Amounts(
  stated: AmtStatedAdjustments,
  k1: K1AmtItems | undefined,
): AmtStatedAdjustments {
  const added = Object.entries(k1?.adjustments ?? {}) as Array<[K1Adjustment, number]>;
  return {
    ...stated,
    ...Object.fromEntries(added.map(([line, amount]) => [line, sum(stated[line], amount)])),
  };
}
