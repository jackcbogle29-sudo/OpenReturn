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

const grossOf = (row: Partial<K3CountryIncome>) => sum(...Object.values(incomeOf(row)));

/*
 * A limited partner with less than 10% of the partnership's capital and profits
 * (items G and J). Both at 0 is an interest that ended this year, whose share
 * the K-1 does not show.
 */
function isSmallLimitedPartner({ k1 }: PassThroughEntity): boolean {
  if (k1.form !== "1065" || k1.partnerType !== "limited") return false;
  const { profitPercent, capitalPercent } = k1;
  if (profitPercent === undefined || capitalPercent === undefined) return false;
  const largest = Math.max(profitPercent, capitalPercent);
  return largest > 0 && largest < 10;
}

const ASSET_METHOD_GAP =
  "the interest expense on its Schedule K-3 is apportioned by the owner's assets, since the owner is not known to be a limited partner with less than 10% (irs-1116-inst-2025::sec::line-4b::b01), and no fact holds the assets' basis.";
const TRADING_INTEREST_GAP =
  "its Schedule K-3 has the investment interest of a fund that trades, and the engine does not know how much of it the return deducts.";

/*
 * Line 4b: the interest expense for each dollar of the partnership's foreign
 * gross income, or why it is not known (undefined: line 24 column (g) is
 * missing, and the K-1 is asked for it). A limited partner with less than 10%
 * "may generally allocate your distributive share of interest expense from that
 * partnership ... based on your distributive share of the gross foreign or
 * U.S. source income of that partnership", all of it to passive income
 * (irs-1116-inst-2025::sec::explanation-of-certain-line-items-on-schedule-k-3::b09;
 * 26 CFR 1.861-9(e)(4)(i)), so with no foreign income there is none. Every other
 * owner uses the asset method. An investor's investment interest (box 13 code H)
 * is deducted on Schedule A line 9 or not at all, so it is not part of this
 * (investmentPerDollar).
 */
function interestPerDollar(entity: PassThroughEntity): number | string | undefined {
  const schedule = scheduleK3Of(entity.k1);
  const interest = sum(schedule?.interestExpense);
  if (schedule === undefined || interest === 0) return 0;
  if (!isSmallLimitedPartner(entity)) return ASSET_METHOD_GAP;
  const foreign = sum(...schedule.foreignIncome.map(grossOf));
  if (foreign === 0) return 0;
  const onScheduleA = investmentInterestOf(entity);
  if (onScheduleA > 0 && entity.holding?.tradesFinancialInstruments === true) {
    return TRADING_INTEREST_GAP;
  }
  if (schedule.totalGrossIncome === undefined) return undefined;
  // At most the whole interest, were the total below its own foreign part.
  return atLeast(0, interest - onScheduleA) / Math.max(foreign, schedule.totalGrossIncome);
}

const investmentInterestOf = ({ items }: PassThroughEntity): number =>
  sum(
    ...items
      .filter(({ type }) => type === "investment_interest_expense")
      .map(({ amount }) => amount),
  );

/*
 * The same for the investment interest, by the same text: "your distributive share of
 * interest expense from that partnership" (::b09). It counts as far as Schedule A line
 * 9 deducts it (returnAmounts.ts). "asset_method" for every other owner; undefined
 * while the total gross income is missing.
 */
function investmentPerDollar(entity: PassThroughEntity): number | "asset_method" | undefined {
  const interest = investmentInterestOf(entity);
  if (interest === 0) return 0;
  if (!isSmallLimitedPartner(entity)) return "asset_method";
  const schedule = scheduleK3Of(entity.k1);
  const foreign = sum(...(schedule?.foreignIncome ?? []).map(grossOf));
  if (foreign === 0) return 0;
  const total = schedule?.totalGrossIncome;
  return total === undefined ? undefined : interest / Math.max(foreign, total);
}

/* The investment interest of every K-1 when each is shared by gross income; undefined when one is not. */
export function k3InvestmentInterest(routed: ReadonlyArray<RoutedEntity>): number | undefined {
  const entities = routed.map(({ entity }) => entity);
  const known = entities.every((entity) => typeof investmentPerDollar(entity) === "number");
  return known
    ? sum(...entities.map((entity) => roundDollars(investmentInterestOf(entity))))
    : undefined;
}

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
 *
 * DECISION (2026-12-23, by the author, 1116-2): line 2 takes all of them. Text
 * A: "Include these amounts on line 2" (::b07). Text B: without itemizing,
 * "don't enter on lines 2 through 5 any deductions that would have been
 * reported on Schedule A" (irs-1116-inst-2025::sec::lines-2-through-5-deductions-and-losses::b01),
 * and an investor cannot deduct a fund's management fee at all. The engine
 * follows Text A: it is the text for this schedule, and the schedule does not
 * say which part the owner cannot deduct.
 */
function k3Sources(entity: PassThroughEntity, schedule: K1ScheduleK3): ForeignTaxSource[] {
  const interestRate = interestPerDollar(entity);
  const investmentRate = investmentPerDollar(entity);
  const deductions = sum(schedule.relatedDeductions);
  const stated = schedule.foreignIncome.filter((row) => grossOf(row) + sum(row.foreignTax) > 0);
  const rows: Array<Partial<K3CountryIncome>> =
    stated.length === 0 && deductions > 0 ? [{}] : stated;
  const gross = rows.map(grossOf);
  const weights = sum(...gross) > 0 ? gross : rows.map(() => 1);
  const expenses = prorateDollars(deductions, weights);
  return rows.map((row, index) => {
    const { interest, dividends } = incomeOf(row);
    const types = [...(dividends > 0 ? ["Dividends"] : []), ...(interest > 0 ? ["Interest"] : [])];
    const oneKind = dividends > 0 ? "dividends" : "interest";
    return {
      factKey: entity.key,
      payer: entity.name,
      country: row.country,
      category: categoryOf(row.country),
      incomeKind: types.length === 1 ? oneKind : "other",
      incomeTypes: types,
      grossIncome: gross[index],
      qualifiedDividends: row.qualifiedDividends,
      foreignTaxPaid: sum(row.foreignTax),
      onPayeeStatement: true,
      definitelyRelatedExpenses: expenses[index],
      interestExpense: gross[index] * (typeof interestRate === "number" ? interestRate : 0),
      investmentInterest: gross[index] * (typeof investmentRate === "number" ? investmentRate : 0),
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
    const taxAllowed = routed.allowed.some((item) => item.type === "foreign_tax_paid");
    const stopped = schedule?.otherParts === true || (taxed && !taxAllowed);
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
 * Why line 4b cannot take a part of the interest expense on a Schedule K-3, once
 * the return's gross foreign income is more than $5,000 (copies.ts tests it).
 */
export function k3InterestGap(routed: ReadonlyArray<RoutedEntity>): string | undefined {
  const reasons = routed.flatMap(({ entity }) => {
    const rate = interestPerDollar(entity);
    return typeof rate === "string" ? `${entityTitle(entity)}: ${rate}` : [];
  });
  return reasons.length > 0 ? reasons.join(" ") : undefined;
}

/*
 * One K-1's gross income that no other line 3e amount counts: its share of the
 * entity's "Total gross income" less the interest, dividends and gains that
 * reach their own lines. Undefined when the total is needed and not stated: for
 * income that Schedule E reports only net, or for line 4b (interestPerDollar,
 * investmentPerDollar).
 * A trust sends no such schedule, and boxes 5 to 8 are gross income as they stand:
 * what a trust distributes "shall be included in the gross income" of the beneficiary,
 * up to its distributable net income (usc-26-2025::sec::s662::a, ::s652::a).
 */
function grossIncomeOf(entity: PassThroughEntity): number | undefined {
  const { k1, form, items } = entity;
  const income = items.filter((item) => roleOf(item.type) === "income");
  const onScheduleE = (item: PassThroughItem) =>
    SCHEDULE_E_ROUTES.includes(routeOf(form, item.type));
  if (form === "1041") {
    return sum(...income.filter(onScheduleE).map((item) => atLeast(0, item.amount)));
  }
  const total = scheduleK3Of(k1)?.totalGrossIncome;
  if (total === undefined) {
    const needed =
      income.some(onScheduleE) ||
      interestPerDollar(entity) === undefined ||
      investmentPerDollar(entity) === undefined;
    return needed ? undefined : 0;
  }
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
 * A K-1 whose schedule was read without that total is asked for it; a partnership's
 * or an S corporation's with no schedule is a gap.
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
