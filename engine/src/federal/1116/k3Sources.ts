/*
 * What Schedule K-3 gives Form 1116, for a partner or an S corporation
 * shareholder. The K-1's own foreign tax only moves basis: "Don't use this
 * amount to complete your Form 1116 ... See Schedule K-3"
 * (irs-1065k1-inst-2025::sec::box-21-foreign-taxes-paid-or::b01,
 * irs-1120sk1-inst-2025::sec::box-16-items-affecting-shareholder-basis::b02).
 * The K-1 fact holds what the schedule says (facts/kinds/scheduleK1.ts
 * K1ScheduleK3); a schedule with anything else stops the K-1 before it gets
 * here (passThrough/routing.ts). A trust's taxes are on its K-1 (sources.ts).
 */

import { scheduleK3Of, type K1ScheduleK3, type K3CountryIncome } from "../../facts/index.js";
import { atLeast, prorateDollars, roundDollars, sum } from "../../money.js";
import { unsupported, type Unsupported } from "../../types.js";
import { entityTitle, type PassThroughEntity, type PassThroughItem } from "../passThrough/items.js";
import { roleOf } from "../passThrough/itemTypes.js";
import { receivedAt } from "../passThrough/receipts.js";
import { routeOf, type Route } from "../passThrough/routes.js";
import { allowedWithRoute, itemsWithRoute, type RoutedEntity } from "../passThrough/routing.js";
import {
  categoryOf,
  trustForeignTax,
  type ForeignTaxSource,
  type K1ForeignTax,
} from "./sources.js";

const TAX_ROUTE: Route = "schedule_3_line_1";
const SCHEDULE_E_ROUTES: ReadonlyArray<Route | undefined> = [
  "schedule_e_part_ii",
  "schedule_e_part_iii",
];

/* What one K-1's Schedule K-3 adds: its sources, or why they are not known (a gap, or the answers they wait on). */
interface K3ForeignTax {
  sources: ForeignTaxSource[];
  gap?: string;
  waitsOn?: string[];
}

const NOTHING: K3ForeignTax = { sources: [] };

const incomeOf = (row: Partial<K3CountryIncome>) => ({
  interest: sum(row.interest),
  // Line 7 leaves out line 8, so the ordinary and the qualified dividends add up.
  dividends: sum(row.ordinaryDividends, row.qualifiedDividends),
});

/*
 * One source for each country row: "The partnership or S corporation has
 * reported this income to you by country and by category of income. Include
 * these amounts in Part I" (irs-1116-inst-2025::sec::explanation-of-certain-line-items-on-schedule-k-3::b01),
 * and its taxes "in Part II" (::b10). A row stays one source, since its tax is
 * for the country and not for a kind of income: a row with interest and
 * dividends prints the tax in column (t). The rows are passive category income
 * (K1ScheduleK3), and the schedule is a qualified payee statement for the
 * election (irs-1116-inst-2025::sec::publications-see-pub-514-foreign-tax-credit-for::b02).
 *
 * Line 2 takes the deductions the entity allocated to the foreign income
 * (::b07). The schedule does not split them by country: "you may use any
 * reasonable method" (irs-1116-inst-2025::sec::general-information-for-partners-and-s::b01),
 * here each country's gross income. With no income row they are a source with
 * no country, so the category still loses them.
 */
function k3Sources(entity: PassThroughEntity, schedule: K1ScheduleK3): ForeignTaxSource[] {
  const deductions = sum(schedule.relatedDeductions);
  const stated = schedule.foreignIncome.filter(
    (row) => sum(...Object.values(incomeOf(row)), row.foreignTax) > 0,
  );
  const rows: Array<Partial<K3CountryIncome>> =
    stated.length === 0 && deductions > 0 ? [{}] : stated;
  const gross = rows.map((row) => sum(...Object.values(incomeOf(row))));
  const weights = sum(...gross) > 0 ? gross : rows.map(() => 1);
  const expenses = prorateDollars(deductions, weights);
  return rows.map((row, index) => {
    const { interest, dividends } = incomeOf(row);
    const oneKind = dividends > 0 ? "dividends" : "interest";
    return {
      factKey: entity.key,
      payer: entity.name,
      country: row.country,
      category: categoryOf(row.country),
      incomeKind: dividends > 0 !== interest > 0 ? oneKind : "other",
      incomeTypes: [...(dividends > 0 ? ["Dividends"] : []), ...(interest > 0 ? ["Interest"] : [])],
      grossIncome: gross[index],
      qualifiedDividends: row.qualifiedDividends,
      foreignTaxPaid: sum(row.foreignTax),
      onPayeeStatement: true,
      definitelyRelatedExpenses: expenses[index],
    };
  });
}

/* The K-1's foreign taxes, this year's or the carried ones, in whole dollars as the basis limit prints them. */
const taxesOf = (items: PassThroughItem[], fromPriorYear: boolean) =>
  sum(
    ...items
      .filter((item) => (item.fromPriorYear === true) === fromPriorYear)
      .map((item) => roundDollars(sum(item.amount))),
  );

/*
 * "Foreign taxes paid or accrued ... are limited to basis"
 * (irs-1065k1-inst-2025::sec::box-21-foreign-taxes-paid-or::b01; an S
 * corporation's on Form 7203 line 46). Schedule K-3 gives this year's whole tax
 * by country, so a year in which the limit holds a part of it back, or allows a
 * tax carried from an earlier year, is a gap.
 */
function basisLimitGap(routed: RoutedEntity, taxed: boolean): string | undefined {
  const reported = itemsWithRoute(routed.entity, TAX_ROUTE);
  const allowed = allowedWithRoute(routed, TAX_ROUTE);
  const heldBack = taxed && taxesOf(allowed, false) < taxesOf(reported, false);
  if (!heldBack && taxesOf(allowed, true) === 0) return undefined;
  return `${entityTitle(routed.entity)}: the basis limit changes the foreign taxes allowed this year, and the engine does not split the change over the countries on Schedule K-3.`;
}

/*
 * One K-1. With its box not checked, the owner "won't receive Schedule K-3 from
 * the partnership unless the partner requests the schedule"
 * (irs-1065k1-inst-2025::sec::box-16-international-transactions::b01), so a
 * foreign tax on the K-1 waits for the schedule too.
 */
function k3ForeignTaxOf(routed: RoutedEntity): K3ForeignTax {
  const { entity } = routed;
  if (entity.k1.form === "1041") return NOTHING;
  const schedule = scheduleK3Of(entity.k1);
  const thisYear = itemsWithRoute(entity, TAX_ROUTE).filter((item) => item.fromPriorYear !== true);
  if (schedule === undefined && (entity.k1.scheduleK3Attached === true || thisYear.length > 0)) {
    return { sources: [], waitsOn: [entity.key] };
  }
  const sources = schedule === undefined ? [] : k3Sources(entity, schedule);
  const taxed = sources.some((source) => source.foreignTaxPaid > 0);
  if (routed.kind === "unsupported") {
    const stopped = schedule?.otherParts === true || (taxed && routed.allowed.length === 0);
    if (stopped) return { sources: [], gap: routed.reasons.join(" ") };
  }
  if (taxed && routed.kind === "waiting") return { sources: [], waitsOn: routed.factKeys };
  const gap = basisLimitGap(routed, taxed);
  return gap === undefined ? { sources } : { sources: [], gap };
}

/* Every K-1's foreign taxes: each trust's own, and what each Schedule K-3 says. */
export function k1ForeignTax(routed: ReadonlyArray<RoutedEntity>): K1ForeignTax {
  const trusts = routed.filter(({ entity }) => entity.form === "1041");
  const own = trustForeignTax(receivedAt(trusts, TAX_ROUTE));
  const schedules = routed.map(k3ForeignTaxOf);
  const gaps = [own.gap, ...schedules.map(({ gap }) => gap)].filter((gap) => gap !== undefined);
  const waitsOn = schedules.flatMap((each) => each.waitsOn ?? []);
  return {
    sources: [...own.sources, ...schedules.flatMap(({ sources }) => sources)],
    gap: gaps.length > 0 ? gaps.join(" ") : undefined,
    waiting: own.waiting || waitsOn.length > 0,
    waitsOn,
  };
}

/*
 * Line 4b takes a part of the interest expense on Schedule K-3 (Part II lines
 * 39 to 43) once the return's gross foreign income is more than $5,000
 * (irs-1116-inst-2025::sec::explanation-of-certain-line-items-on-schedule-k-3::b08,
 * ::b09): why it cannot, when a schedule has some. copies.ts tests the $5,000.
 */
export function k3InterestGap(routed: ReadonlyArray<RoutedEntity>): string | undefined {
  const names = routed
    .filter(({ entity }) => sum(scheduleK3Of(entity.k1)?.interestExpense) > 0)
    .map(({ entity }) => entityTitle(entity));
  if (names.length === 0) return undefined;
  return `Gross foreign income is more than $5,000, so the interest expense on the Schedule K-3 of ${names.join(" and ")} is apportioned to foreign income by the assets, or by the partnership's gross income for a limited partner with less than 10% (irs-1116-inst-2025::sec::explanation-of-certain-line-items-on-schedule-k-3::b09), and the engine does neither.`;
}

/*
 * One K-1's gross income that no other line 3e amount counts: its share of the
 * entity's "Total gross income" less the interest, dividends and gains that
 * reach their own lines. Undefined when the K-1 has income that Schedule E
 * reports only net and no schedule states the total.
 */
function grossIncomeOf({ k1, form, items }: PassThroughEntity): number | undefined {
  const income = items.filter((item) => roleOf(item.type) === "income");
  const onScheduleE = (item: PassThroughItem) =>
    SCHEDULE_E_ROUTES.includes(routeOf(form, item.type));
  const total = scheduleK3Of(k1)?.totalGrossIncome;
  if (total === undefined) return income.some(onScheduleE) ? undefined : 0;
  const elsewhere = income.filter((item) => !onScheduleE(item));
  return atLeast(0, total - sum(...elsewhere.map((item) => atLeast(0, item.amount))));
}

/* Line 3e's part from the K-1s: the amount, or why it is not known (a gap, or the K-1s it waits on). */
export interface K1GrossIncome {
  k1GrossIncome?: number | Unsupported;
  k1GrossIncomeWaitsOn?: string[];
}

/*
 * Line 3e: "Combine your distributive share of 'Total gross income' from
 * Schedule K-3 with all of your other gross income"
 * (irs-1116-inst-2025::sec::explanation-of-certain-line-items-on-schedule-k-3::b06).
 * A K-1 whose schedule was read without that total is asked for it; one with no
 * schedule (a trust's, or a domestic entity's) is a gap.
 */
export function k1GrossIncome(routed: ReadonlyArray<RoutedEntity>): K1GrossIncome {
  const amounts = routed.map(({ entity }) => grossIncomeOf(entity));
  const netOnly = routed.map(({ entity }) => entity).filter((_, i) => amounts[i] === undefined);
  const without = netOnly.filter(({ k1 }) => scheduleK3Of(k1) === undefined).map(entityTitle);
  if (without.length > 0) {
    return {
      k1GrossIncome: unsupported(
        `Line 3e needs gross income from all sources. Schedule E reports only the net amount from ${without.join(" and ")}, and no Schedule K-3 states the gross income.`,
      ),
    };
  }
  if (netOnly.length > 0) return { k1GrossIncomeWaitsOn: netOnly.map(({ key }) => key) };
  return { k1GrossIncome: sum(...amounts) };
}
