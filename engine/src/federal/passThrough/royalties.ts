/*
 * A K-1's royalties on Schedule E Part I: "Report royalties on Schedule E (Form
 * 1040), line 4" (irs-1065k1-inst-2025::sec::box-7-royalties::b01,
 * irs-1120sk1-inst-2025::sec::box-6-royalties::b01), and code I, the deductions
 * from them, on line 19 (irs-1065k1-inst-2025::sec::box-13-other-deductions::b09,
 * irs-1120sk1-inst-2025::sec::box-12-other-deductions::b09). The K-1 prints one
 * total, so each K-1 is one royalty column after the return's own properties
 * (schedule-e/columns.ts), in the shape of a property fact: every reader of the
 * columns then takes it as one more portfolio royalty.
 *
 * The amounts are what the basis and at-risk limits allow. Portfolio income is
 * never passive (irs-1065k1-inst-2025::sec::portfolio-income::b01), and the
 * K-1's own section 199A statement holds any qualified business income.
 */

import type { K1Hold, RentalFactValue } from "../../facts/index.js";
import { atLeast, roundDollars, sum, sumOrBlank } from "../../money.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import { depletionReason } from "./depletion.js";
import { foreign1099Hold, isForeignPartnership } from "./foreign1099Overlap.js";
import type { PassThroughEntity, PassThroughItem } from "./items.js";
import { isPortfolio, roleOf } from "./itemTypes.js";
import { routedOnReturn } from "./receipts.js";
import { allowedWithRoute, itemsWithRoute, type RoutedEntity } from "./routing.js";

/* One K-1's royalty column: the K-1, and its amounts as a royalty property. */
export interface K1RoyaltyProperty {
  key: string;
  value: RentalFactValue;
  entity: PassThroughEntity;
}

const totalOf = (items: PassThroughItem[], type: PassThroughItem["type"]) =>
  roundDollars(
    sumOrBlank(...items.filter((item) => item.type === type).map((item) => item.amount)),
  );

/*
 * Why the column is not complete:
 * - the K-1 waits: every amount waits;
 * - a limit stopped it, Form 8082 changes it, or a royalty is below 0: no
 *   amount of it is known;
 * - oil and gas depletion that nobody figured (depletion.ts): the amounts are
 *   right, and the net is not.
 */
function holdOf(routed: RoutedEntity, stopped: boolean): K1Hold | undefined {
  if (routed.kind === "waiting") return { kind: "waits", factKeys: routed.factKeys };
  if (stopped && routed.kind === "unsupported") {
    return { kind: "gap", reason: routed.reasons.join(" ") };
  }
  const reason = depletionReason(routed.entity);
  return reason === undefined ? undefined : { kind: "gap", reason };
}

/* The K-1's column with the amounts that are known. */
function columnOf(
  entity: PassThroughEntity,
  known: PassThroughItem[],
  k1Hold: K1Hold | undefined,
): RentalFactValue {
  const expenses = totalOf(known, "royalty_deduction");
  const listed = `From Schedule K-1 (Form ${entity.form})`;
  return {
    owner: entity.holding?.owner ?? "taxpayer",
    propertyType: "royalties",
    royaltyActivity: "portfolio",
    qualifiedBusiness: false,
    tradeOrBusiness: false,
    allInvestmentAtRisk: true,
    royaltiesReceived: totalOf(known, "royalties"),
    ...(expenses === undefined ? {} : { expenses: { other: expenses, otherDescription: listed } }),
    ...(k1Hold === undefined ? {} : { k1Hold }),
  };
}

/* A K-1 with an amount for Schedule E Part I, as its column; undefined with none. */
function royaltyProperty(routed: RoutedEntity): K1RoyaltyProperty | undefined {
  const { entity } = routed;
  if (itemsWithRoute(entity, "schedule_e_part_i").length === 0) return undefined;
  const allowed = allowedWithRoute(routed, "schedule_e_part_i");
  // The basis limit can carry every dollar of code I: the K-1 then has nothing for a column.
  if (routed.kind === "routed" && allowed.length === 0) return undefined;
  const belowZero = allowed.some((item) => item.type === "royalties" && (item.amount ?? 0) < 0);
  const stopped = allowed.length === 0 || belowZero;
  return {
    key: entity.key,
    value: columnOf(entity, stopped ? [] : allowed, holdOf(routed, stopped)),
    entity,
  };
}

/* A deduction from portfolio income other than royalties and interest. */
const isOtherPortfolioDeduction = ({ type }: PassThroughItem) =>
  roleOf(type) === "deduction" &&
  isPortfolio(type) &&
  type !== "royalty_deduction" &&
  type !== "investment_interest_expense";

/*
 * Line 5 of Form 4952 and of FTB 3526 from a K-1's royalty column: the amount,
 * the facts it waits on, or its gap. Code B,
 * "Investment expenses. Report this amount on Form 4952,
 * Part II, line 5" (irs-1065k1-inst-2025::sec::box-20-other-information::b01,
 * irs-1120sk1-inst-2025::sec::box-17-other-information::b01), repeats the K-1's
 * own deductions, so the part of it that the K-1's other portfolio deductions
 * do not explain is code I already (the way D2 of the K-1 design adds code A).
 */
export function k1RoyaltyExpenses({ entity, value }: K1RoyaltyProperty): {
  amount?: number;
  waitsOn: string[];
  gap?: string;
} {
  if (value.k1Hold?.kind === "waits") return { waitsOn: value.k1Hold.factKeys };
  if (value.k1Hold?.kind === "gap") return { waitsOn: [], gap: value.k1Hold.reason };
  const total = (keep: (item: PassThroughItem) => boolean) =>
    sum(...entity.items.filter(keep).map((item) => item.amount));
  const inCodeB = atLeast(
    0,
    total((item) => item.type === "investment_expenses") - total(isOtherPortfolioDeduction),
  );
  return { amount: atLeast(0, sum(value.expenses?.other) - roundDollars(inCodeB)), waitsOn: [] };
}

/*
 * The royalty columns of the K-1s on this return, from the K-1s after the
 * limits and routes, in fact order. A foreign partnership's amounts are held
 * while a Form 1099-MISC may report them too (foreign1099Overlap.ts).
 */
export function k1RoyaltyProperties(
  inputs: ResolverInputs,
  routed: ReadonlyArray<RoutedEntity>,
): K1RoyaltyProperty[] {
  const overlap = foreign1099Hold(inputs, routed, "schedule_e_part_i");
  return routed.flatMap((entry) => {
    const property = royaltyProperty(entry);
    if (property === undefined) return [];
    if (overlap === undefined || !isForeignPartnership(entry.entity)) return [property];
    return [{ ...property, value: columnOf(entry.entity, [], property.value.k1Hold ?? overlap) }];
  });
}

/* The same for a form other than Schedule E. */
export const k1RoyaltiesOnReturn = (inputs: ResolverInputs): K1RoyaltyProperty[] =>
  k1RoyaltyProperties(inputs, routedOnReturn(inputs));
