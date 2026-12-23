/*
 * An ended trust's or estate's unused capital loss for California: Schedule K-1
 * (541) line 11b, where the federal Schedule K-1 (Form 1041) has box 11 codes C
 * and D. The beneficiary states California's amount on the K-1's holding.
 *
 * DECISION (2026-12-23, by the author, schedule-d-ca-1): column (d) of line 11b,
 * California's whole carryover, goes on Schedule D (540 or 540NR) line 6. Text
 * A: "If you have an amount on Schedule K-1 (541), line 11b, column (c) report
 * the amount on Schedule D (540 or 540NR), line 6"
 * (ca-541-sched-k1-inst-2025::sec::line-11b-capital-loss-carryover::b01); column
 * (c) "shows the difference between federal and California amounts" and column
 * (d) "your total amounts using California law" (::purpose::b01). Text B: "enter
 * your California capital loss carryover from 2024"
 * (ca-540-sched-d-inst-2025::sec::line-6-california-capital-loss-carryover-from-2024::b01).
 * Lines 10 to 12 then subtract federal Form 1040 line 7a, which has the whole
 * federal carryover in it. With only the difference on line 6, that carryover
 * would come back as California income. The engine follows text B.
 */

import { k1ItemsWithRoute } from "../../federal/passThrough/receipts.js";
import type { Route } from "../../federal/passThrough/routes.js";
import { roundDollars, sum } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import { californiaK1Amount, type CaliforniaK1Amount } from "./k1California.js";

const SHORT_TERM: Route = "schedule_d_line_5_carryover";
const LONG_TERM: Route = "schedule_d_line_12_carryover";

export interface CaliforniaTrustCarryover extends CaliforniaK1Amount {
  /* The federal K-1s' carryovers, above 0. */
  federal: { shortTerm: number; longTerm: number };
  /* The stated California total is not the federal one, in whole dollars. */
  differs: boolean;
}

export function californiaTrustCarryover(inputs: ResolverInputs): CaliforniaTrustCarryover {
  const federalOf = (route: Route) =>
    sum(...k1ItemsWithRoute(inputs, route).map((item) => Math.abs(item.amount ?? 0)));
  const federal = { shortTerm: federalOf(SHORT_TERM), longTerm: federalOf(LONG_TERM) };
  const california = californiaK1Amount(
    inputs,
    [SHORT_TERM, LONG_TERM],
    "californiaCapitalLossCarryover",
  );
  const differs =
    california.amount !== undefined &&
    roundDollars(california.amount) !== roundDollars(federal.shortTerm + federal.longTerm);
  return { ...california, federal, differs };
}
