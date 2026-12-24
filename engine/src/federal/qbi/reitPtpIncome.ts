/*
 * Form 8995 line 6 and Form 8995-A line 28: "Qualified REIT dividends and
 * publicly traded partnership (PTP) income or (loss)". The component is "20%
 * of your qualified REIT dividends and qualified PTP income or loss
 * (including your share of qualified REIT dividends and qualified PTP income
 * or loss from RPEs)" (irs-8995a-inst-2025::sec::determining-your-reit-ptp::b01;
 * usc-26-2025::sec::s199a::b-1). The amount adds 1099-DIV box 5 and each
 * K-1 statement's section 199A dividends and qualified PTP income or loss,
 * cents kept. A loss can make it negative: Form 8995-A line 30 floors it and
 * line 40 carries the loss.
 */

import { isDividendFactKey, section199AStatementsOf } from "../../facts/index.js";
import { sum, sumOrBlank } from "../../money.js";
import { factsInCategory, type ResolverInputs } from "../../resolverInputs.js";
import { unsupported, type Unsupported } from "../../types.js";
import { isSection1231 } from "../passThrough/activityType.js";
import { isLossOrDeduction, isPortfolio } from "../passThrough/itemTypes.js";
import { entityTitle, type PassThroughEntity, type PassThroughItem } from "../passThrough/items.js";
import { activityWithAmount } from "../passThrough/passiveGroups.js";
import { isPubliclyTraded } from "../passThrough/publiclyTraded.js";
import {
  receivedOnReturn,
  routedOnReturn,
  withReceived,
  type ReceivedItem,
} from "../passThrough/receipts.js";
import type { RoutedEntity } from "../passThrough/routing.js";
import { qbiIncomeMayExceedThreshold } from "./incomeBound.js";

/* A loss or deduction of the business itself: not portfolio, not a charitable contribution. */
export const isBusinessLoss = (item: PassThroughItem) =>
  isLossOrDeduction(item.type, item.amount) &&
  !isPortfolio(item.type) &&
  item.type !== "charitable_contribution";

export const lossTotal = (items: PassThroughItem[]) =>
  sum(...items.filter(isBusinessLoss).map((item) => Math.abs(item.amount ?? 0)));

/* Income in one of boxes 1 to 3; a section 1231 gain is not one (form4797.ts places it). */
export const hasActivityIncome = ({ items }: PassThroughEntity) =>
  items.some(
    (item) =>
      activityWithAmount(item) !== undefined && !isSection1231(item) && (item.amount ?? 0) > 0,
  );

/* 1099-DIV box 5, cents kept. Undefined with no 1099-DIV. */
function form1099ReitDividends(inputs: ResolverInputs): number | undefined {
  const divs = factsInCategory(inputs, "investment_income").filter((row) =>
    isDividendFactKey(row.key),
  );
  return divs.length > 0
    ? sum(...divs.map((row) => (row.value as { box5?: unknown }).box5))
    : undefined;
}

/*
 * A K-1 statement's section 199A dividends
 * (irs-1120sk1-inst-2025::sec::box-17-other-information::b13) and qualified
 * PTP income or loss (partnership statements). Undefined with neither.
 */
function statementAmount(entity: PassThroughEntity, ptpLossHeldBack = false): number | undefined {
  return sumOrBlank(
    ...section199AStatementsOf(entity.k1).flatMap((statement) => [
      statement.section199ADividends,
      ptpLossHeldBack ? undefined : statement.qualifiedPtpIncome,
    ]),
  );
}

/* A K-1 that is a publicly traded partnership's, with its qualified PTP income or loss on the statement. */
export const statesPtpIncome = (entity: PassThroughEntity): boolean =>
  isPubliclyTraded(entity) &&
  section199AStatementsOf(entity.k1).some(
    (statement) => statement.qualifiedPtpIncome !== undefined,
  );

/*
 * A publicly traded partnership with a loss only (no income in boxes 1 to 3),
 * all of it held back by a limit: its qualified PTP loss does not count this
 * year, since "Losses and deductions that remain suspended by other Code
 * provisions are not qualified losses and deductions"
 * (irs-8995-inst-2025::sec::line-7::b01).
 */
function ptpLossHeldBack(routed: RoutedEntity): boolean {
  const { entity } = routed;
  if (routed.kind !== "routed" || !statesPtpIncome(entity)) return false;
  const onlyLosses = section199AStatementsOf(entity.k1).every(
    (statement) => (statement.qualifiedPtpIncome ?? 0) <= 0,
  );
  const allowed = lossTotal(routed.allowed.filter((item) => item.fromPriorYear !== true));
  return !hasActivityIncome(entity) && onlyLosses && lossTotal(entity.items) > 0 && allowed === 0;
}

/*
 * A passive or at-risk loss carried from an earlier year and allowed now is a
 * QBI or PTP loss carryforward too (irs-8995-inst-2025::sec::line-3::b01,
 * ::line-7::b01). When the holding does not state
 * carriedPassiveQualifiedBusinessLoss, its qualified part is not known and
 * becomes a gap.
 */
export const carriedPassiveLossNeedsAnswer = (routed: RoutedEntity) =>
  routed.kind === "routed" &&
  routed.entity.holding?.carriedPassiveQualifiedBusinessLoss === undefined &&
  routed.allowed.some(
    (item) =>
      (item.passiveCarryover === true || item.atRiskCarryover === true) && isBusinessLoss(item),
  );

/*
 * Why a K-1's qualified PTP income or loss is not figured, or undefined:
 * - a PTP loss, or a publicly traded partnership's income, while a limit holds
 *   back part of the K-1's losses: only the allowed part is qualified, and the
 *   statement's amount is the whole year's (all of a loss held back is no gap,
 *   ptpLossHeldBack);
 * - a publicly traded partnership's loss carried from an earlier year and
 *   allowed now, whose qualified part the holding does not state
 *   (irs-8995-inst-2025::sec::determining-your-qualified-reit::b02);
 * - PTP income of a specified service trade or business when taxable income
 *   may be above the threshold: it counts only below it, and the phase-in is
 *   Schedule A (Form 8995-A) Part II, which the engine does not fill.
 */
function ptpGapOf(routed: RoutedEntity, inputs: ResolverInputs): string | undefined {
  const withPtp = section199AStatementsOf(routed.entity.k1).filter(
    (statement) => (statement.qualifiedPtpIncome ?? 0) !== 0,
  );
  if (routed.kind === "waiting") return undefined;
  const title = entityTitle(routed.entity);
  if (statesPtpIncome(routed.entity) && carriedPassiveLossNeedsAnswer(routed)) {
    return `${title}: a passive or at-risk loss carried from an earlier year is allowed this year, and the holding does not state its qualified part (Form 8995 line 7 or Form 8995-A line 29).`;
  }
  if (withPtp.length === 0 || ptpLossHeldBack(routed)) return undefined;
  const current = routed.allowed.filter((item) => item.fromPriorYear !== true);
  const ptpLoss = withPtp.some((statement) => (statement.qualifiedPtpIncome ?? 0) < 0);
  if (
    (ptpLoss || isPubliclyTraded(routed.entity)) &&
    lossTotal(current) < lossTotal(routed.entity.items)
  ) {
    return `${title}: a limit holds back part of the K-1's losses, and the allowed part of its qualified PTP loss is not modeled.`;
  }
  const ofSstb = withPtp.some((statement) => statement.specifiedService === true);
  if (ofSstb && qbiIncomeMayExceedThreshold(inputs)) {
    return `${title}: qualified PTP income of a specified service trade or business, with taxable income that may be above the threshold, needs Schedule A (Form 8995-A) Part II, which is not modeled.`;
  }
  return undefined;
}

/*
 * The line's amount: undefined with nothing, and while a K-1 waits; the gap
 * when a K-1 is unsupported or its PTP part is (ptpGapOf).
 */
export function reitPtpWithK1s(inputs: ResolverInputs): number | Unsupported | undefined {
  const own = form1099ReitDividends(inputs);
  const receipt = receivedOnReturn(inputs, "qbi");
  const entities = routedOnReturn(inputs);
  const ptpGap = entities
    .map((routed) => ptpGapOf(routed, inputs))
    .find((gap) => gap !== undefined);
  if (ptpGap !== undefined) return unsupported(ptpGap);
  const heldBack = new Set(entities.filter(ptpLossHeldBack).map(({ entity }) => entity.key));
  const statementReitPtp = ({ entity }: ReceivedItem) =>
    statementAmount(entity, heldBack.has(entity.key));
  const withK1 = withReceived(own, receipt, statementReitPtp);
  const anyK1 =
    receipt.kind !== "received" ||
    receipt.items.some((received) => (statementReitPtp(received) ?? 0) !== 0);
  return anyK1 ? withK1 : own;
}

/*
 * The amount as a number, for the must-file and form-choice bounds. While a
 * K-1's PTP part is a gap, the statements' amounts as printed: the form files
 * and its line shows the gap.
 */
export function qualifiedReitDividends(inputs: ResolverInputs): number | undefined {
  const amount = reitPtpWithK1s(inputs);
  if (typeof amount === "number") return amount;
  const own = form1099ReitDividends(inputs);
  const ptpGap = routedOnReturn(inputs).some((routed) => ptpGapOf(routed, inputs) !== undefined);
  if (!ptpGap) return own;
  return sum(own, ...routedOnReturn(inputs).map(({ entity }) => statementAmount(entity)));
}
