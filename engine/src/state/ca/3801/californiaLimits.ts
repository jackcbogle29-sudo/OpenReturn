/*
 * What California's basis and at-risk limits allow of a Schedule K-1 (resolver side): "you
 * must first apply the basis, at-risk, and the passive activity loss limitations before such
 * losses/deductions can be deducted on your California return"
 * (ca-565-sched-k1-inst-2025::sec::schedule-k-1-565::b01). One answer for each K-1, and each
 * form takes its own part of it: Schedule CA line 5 and FTB 3801 (californiaK1s.ts),
 * Schedule D (540) (state/ca/k1CapitalGain.ts) and Schedule D-1 (schedule-d-1/k1Rows.ts).
 *
 * - Nothing on the K-1 differs: what the federal limits allow ("California tax law conforms
 *   to federal tax law concerning basis limitations", ::basis-rules::b01).
 * - A part with no loss, of this year or held back in an earlier one: all of it. These
 *   limits hold no income back.
 * - A loss: all of it when the limits hold nothing back of California's amounts, with the
 *   federal basis at the start of the year (QUESTIONS.md item 15), and else a gap.
 */

import { carriedAtRiskItems } from "../../../federal/passThrough/atRisk.js";
import type { PassThroughItem } from "../../../federal/passThrough/items.js";
import { isLossOrDeduction } from "../../../federal/passThrough/itemTypes.js";
import {
  applyLossLimits,
  LIMIT_STAGES,
  type LimitContext,
  type StoppedOutcome,
} from "../../../federal/passThrough/limits.js";
import { unsupportedFor } from "../../../federal/passThrough/stageHelpers.js";
import { roundDollars, sum } from "../../../money.js";
import type { CaliforniaAmounts } from "./californiaView.js";

const LIMITS =
  "the basis or the at-risk limit holds back, or may hold back, a loss of this year or of an earlier one, and California's amounts are not the federal ones. California applies those limits to its own amounts (ca-565-sched-k1-inst-2025::sec::schedule-k-1-565::b01; ca-3801-inst-2025::sec::c-coordination-with-other-limitations::b01), and California's own basis is not asked for.";

export const BEFORE_PASSIVE = LIMIT_STAGES.filter(
  ([name]) => name === "basis" || name === "atRisk",
);

export type CaliforniaItems = { kind: "allowed"; items: PassThroughItem[] } | StoppedOutcome;

const lossesOf = (items: PassThroughItem[]) =>
  items.filter(({ type, amount }) => isLossOrDeduction(type, amount));
const totalLoss = (items: PassThroughItem[]) =>
  sum(...lossesOf(items).map(({ amount }) => roundDollars(Math.abs(amount ?? 0))));

/* The limits run on California's amounts and hold back a part of a loss, or stop; or the answers they wait for. */
function limitsOf({ view }: CaliforniaAmounts, context: LimitContext): "nothing" | StoppedOutcome {
  const [limited] = applyLossLimits([view], context, BEFORE_PASSIVE);
  if (limited.kind === "waiting") return limited;
  // After all of the stock is gone, a loss above the basis is lost and carries nothing (basis.ts).
  const allowsAll =
    limited.kind === "allowed" &&
    limited.carried.basis.length + limited.carried.atRisk.length === 0 &&
    totalLoss(limited.allowed) === totalLoss(view.items);
  return allowsAll ? "nothing" : unsupportedFor(view, [], LIMITS);
}

/* The part of the K-1 that one form takes; `federal` is what the federal limits allow of the K-1. */
export function californiaItems(
  amounts: CaliforniaAmounts,
  federal: PassThroughItem[],
  isPart: (item: PassThroughItem) => boolean,
  context: LimitContext,
): CaliforniaItems {
  const { view, differs, waitsOn, limitsUnknown } = amounts;
  const allowed = (items: PassThroughItem[]): CaliforniaItems => ({
    kind: "allowed",
    items: items.filter(isPart),
  });
  if (!differs && waitsOn.length === 0) return allowed(federal);
  const earlier = [...view.priorYearItems, ...carriedAtRiskItems(view)];
  if (lossesOf([...view.items, ...earlier].filter(isPart)).length === 0) return allowed(view.items);
  if (waitsOn.length > 0) return { kind: "waiting", factKeys: waitsOn };
  if (limitsUnknown) return unsupportedFor(view, [], LIMITS);
  const limits = limitsOf(amounts, context);
  return limits === "nothing" ? allowed(view.items) : limits;
}
