import type { FormAccessor } from "../../defineForm.js";
import type { K1NetIncomeSource } from "../../facts/index.js";
import { atLeast, roundDollars, sum } from "../../money.js";
import { unsupported, type Unsupported } from "../../types.js";
import { activityTypeOf, isSection1231, k1ActivityKey } from "../passThrough/activityType.js";
import {
  describeItem,
  type PassThroughEntity,
  type PassThroughItem,
} from "../passThrough/items.js";
import { RENTAL_TYPES, type ItemType } from "../passThrough/itemTypes.js";
import { isPassiveItem } from "../passThrough/passiveGroups.js";
import type { Receipt } from "../passThrough/receipts.js";
import { selfRentalState } from "../rentals/passive.js";
import type { RentalProperty } from "../schedule-e/filingInfo.js";
import { line21OfProperty } from "../schedule-e/lines.js";
import { line22OfProperty, type PropertyLossInfo } from "../schedule-e/totals.js";
import type { Form8960 } from "./types.js";

/* irs-8960-inst-2025::sec::application-to-individuals::b01: line 14 and Who Must File. Not indexed. */
export const NIIT_THRESHOLDS: Record<string, number> = {
  single: 200000,
  head_of_household: 200000,
  married_filing_jointly: 250000,
  qualifying_surviving_spouse: 250000,
  married_filing_separately: 125000,
};

/* Line 12: the form says "If zero or less, enter -0-". */
export const netInvestmentIncome = (
  line8: number | undefined,
  line11: number | undefined,
): number => atLeast(0, sum(line8, line11 === undefined ? 0 : -line11));

/*
 * Line 4b (irs-8960-inst-2025::sec::line-4b-adjustment-for-net-income-or-loss::b01,
 * ::b02): a rental that is not passive (a real estate professional who materially
 * participated) or a nonpassive royalty. Undefined while an answer is missing.
 */
function nonpassive(property: RentalProperty): boolean | undefined {
  if (property.value.propertyType !== "royalties") {
    return property.passive === undefined ? undefined : !property.passive;
  }
  const activity = property.value.royaltyActivity;
  return activity === undefined ? undefined : activity === "nonpassive";
}

/*
 * The property also rises to a section 162 trade or business (b01, b02), for a rental
 * and a royalty alike. Not the QBI answer: Rev. Proc. 2019-38's safe harbor is section 199A only.
 */
export function section162Nonpassive(property: RentalProperty): boolean | undefined {
  const isNonpassive = nonpassive(property);
  if (isNonpassive !== true) return isNonpassive;
  return property.value.tradeOrBusiness;
}

/*
 * Line 4b for a K-1 (irs-8960-inst-2025::sec::line-4b-adjustment-for-net-income-or-loss::b01):
 * "Net income or loss from a section 162 trade or business that's not a passive
 * activity", which line 4a took in through Schedule 1 line 5
 * (::line-4a-income-from-trades-businesses::b01, ::b02). These are the K-1
 * items the routes put on Schedule E Part II columns (i) and (k): nonpassive
 * trade or business income or loss, this year's and a carried loss allowed now,
 * of an owner who materially participated (the passive answer). Income is a
 * negative adjustment, a loss a positive one. Each row is rounded as Part II
 * prints it: one for the K-1's own amounts, one for its "PYA" row. Passive K-1
 * income (column (h), a trust's Part III column (d)) stays in NII. Undefined
 * while a K-1 waits; the gap when one is unsupported. An entity whose business
 * is trading financial instruments or commodities stays in NII (the holding's
 * tradesFinancialInstruments; usc-26-2025::sec::s1411::c-2). Only the box 1
 * business counts, and the net income a passive activity has recharacterized as
 * nonpassive (recharacterizedOutOfNii): the other rentals of a partnership or an
 * S corporation are passive (column (h) or (g)) and stay in NII. What a
 * partner's self-employment earnings take in comes out too (byEarnings), a
 * guaranteed payment on a row of its own; the gap names an item no rule places.
 */
export function nonpassiveK1Adjustments(
  receipt: Receipt | undefined,
): number[] | Unsupported | undefined {
  if (receipt === undefined) return [];
  if (receipt.kind === "unsupported") return unsupported(receipt.reason);
  if (receipt.kind === "waiting") return undefined;
  const unknown = receipt.items.filter(({ entity, item }) => placeOf(entity, item) === "unknown");
  if (unknown.length > 0) {
    const names = unknown.map(({ entity, item }) => `${entity.name}, ${describeItem(item)}`);
    return unsupported(
      `${names.join("; ")}: whether it is net investment income (Form 8960 line 4b) is not modeled: the K-1 does not say how much of it is in the self-employment earnings in box 14 code A, or whether a guaranteed payment is for services or for capital.`,
    );
  }
  const rows = new Map<string, number[]>();
  for (const { entity, item } of receipt.items) {
    if (placeOf(entity, item) !== "out") continue;
    const payment = isServicePayment(item) || item.type === "guaranteed_payment_capital";
    const row = `${entity.key}:${payment ? item.type : ""}:${item.fromPriorYear === true}`;
    rows.set(row, [...(rows.get(row) ?? []), item.amount ?? 0]);
  }
  return [...rows.values()]
    .map((amounts) => roundDollars(sum(...amounts)))
    .filter((amount) => amount !== 0)
    .map((amount) => 0 - amount);
}

/*
 * The recharacterized sources whose net income line 4b takes out: "Net income
 * that's been recharacterized as not from a passive activity under the
 * section 469 passive loss rules and is derived in the ordinary course of a
 * section 162 trade or business, for example: ... 2. Net income from
 * property rented to a nonpassive activity"
 * (irs-8960-inst-2025::sec::line-4b-adjustment-for-net-income-or-loss::b02;
 * cfr-26-2025::sec::s1.1411-4::g-6-i), and a significant participation
 * activity, which "does not constitute a passive activity ... solely with
 * respect to such recharacterized income" (cfr-26-2025::sec::s1.1411-5::b-2-i).
 * A nondepreciable or development rental stays: nothing makes it a trade or
 * business.
 */
const OUT_OF_NII_SOURCES: ReadonlyArray<K1NetIncomeSource> = [
  "rental_to_nonpassive_activity",
  "significant_participation",
];

/*
 * A K-1 item that Schedule E reports as nonpassive because its activity's net
 * income is recharacterized. The net gain portion of a publicly traded
 * partnership is not such income: its business is still a passive activity
 * (usc-26-2025::sec::s1411::c-2, (A)), so it stays in NII.
 */
function recharacterizedOutOfNii(entity: PassThroughEntity, item: PassThroughItem): boolean {
  if (item.ptpNetGain === true) return false;
  const source = entity.holding?.netIncomeSource;
  if (source === undefined || !OUT_OF_NII_SOURCES.includes(source)) return false;
  return isActivityAmount(item) && !isPassiveItem(entity, item);
}

/* The net amount of a business or rental (boxes 1 to 3), or its section 1231 gain or loss. */
const isActivityAmount = (item: PassThroughItem) =>
  item.type === "ordinary_business_income" ||
  RENTAL_TYPES.includes(item.type) ||
  isSection1231(item);

/*
 * A K-1 item of a nonpassive section 162 trade or business, whatever the K-1's
 * self-employment earnings: line 4b takes its income or loss out of NII, and line
 * 5b its section 1231 gain or loss (nonpassiveK1Sales).
 */
function outOfNii(entity: PassThroughEntity, item: PassThroughItem): boolean {
  if (entity.holding?.tradesFinancialInstruments === true || item.passiveCarryover === true) {
    return false;
  }
  const business =
    entity.holding?.materiallyParticipated === true &&
    isActivityAmount(item) &&
    activityTypeOf(item) === "ordinary_business_income";
  return business || recharacterizedOutOfNii(entity, item);
}

/*
 * The K-1 activities whose section 1231 amount line 5b takes out: "Gain or loss
 * from the sale of property held in a non-section 1411 trade or business"
 * (irs-8960-inst-2025::sec::line-5b-net-gain-or-loss-from-disposition-of::b01),
 * by their names on Form 4797 (4797/k1Section1231.ts).
 */
export const nonpassiveK1Sales = (receipt: Receipt): string[] =>
  receipt.kind === "received"
    ? receipt.items
        .filter(({ entity, item }) => outOfNii(entity, item))
        .map(({ entity, item }) => k1ActivityKey(entity, item))
    : [];

/* What line 4b does with a K-1 item that line 4a took in: "unknown" is the gap. */
type Place = "in" | "out" | "unknown";

const placeOf = (entity: PassThroughEntity, item: PassThroughItem): Place =>
  outOfNii(entity, item) ? "out" : byEarnings(entity, item);

const isServicePayment = (item: PassThroughItem) => item.type === "guaranteed_payment_services";

/*
 * A partner's guaranteed payments, and the business income that would stay in
 * NII (a passive or a trading business), next to the K-1's self-employment
 * earnings (box 14 code A). NII "doesn't include any item taken into account in
 * determining self-employment income subject to tax under section 1401(b)",
 * and a partner's amounts "should include the amount of net earnings from
 * self-employment reported on your Schedule K-1 (Form 1065)"
 * (irs-8960-inst-2025::sec::special-rule-for-self-employed::b01;
 * ::line-4b-adjustment-for-net-income-or-loss::b01, "a section 1411 trade or
 * business that's taken into account in determining self-employment income";
 * cfr-26-2025::sec::s1.1411-9::a). The K-1 prints the earnings as one amount:
 * they hold the payments for services (box 4a) first, and box 1 with the rest
 * when the rest covers all of it. A part of box 1, a loss, and a total (box 4c)
 * above boxes 4a and 4b are not placed.
 *
 * DECISION (2026-12-23, by the author, 8960-2): a payment for capital (box 4b)
 * that is not in those earnings stays in NII. The rule for guaranteed payments
 * is "[Reserved]" (cfr-26-2025::sec::s1.1411-4::g-10), and the instructions do not
 * name them. For the passive rules such a payment is interest: "Interest
 * (including amounts treated as interest under paragraph (e)(2)(ii) of this
 * section, relating to certain payments to partners for the use of capital)"
 * (cfr-26-2025::sec::s1.469-2t::c-3-i-A), and interest is NII
 * (usc-26-2025::sec::s1411::c-1). The tax can be too high, never too low.
 */
function byEarnings(entity: PassThroughEntity, item: PassThroughItem): Place {
  const amountOf = (type: ItemType) =>
    sum(...entity.items.filter((each) => each.type === type).map((each) => each.amount));
  const earnings = amountOf("self_employment_earnings");
  const services = amountOf("guaranteed_payment_services");
  const amount = item.amount ?? 0;
  if (isServicePayment(item)) return earnings > 0 ? "out" : "unknown";
  const capital = amountOf("guaranteed_payment_capital");
  if (item.type === "guaranteed_payments_total") {
    return amount > services + capital ? "unknown" : "in";
  }
  const rest = earnings - services;
  if (item.type === "guaranteed_payment_capital") {
    const business = amountOf("ordinary_business_income");
    if (rest <= 0 || roundDollars(rest) === roundDollars(business)) return "in";
    return business >= 0 && rest >= business + capital ? "out" : "unknown";
  }
  if (item.type !== "ordinary_business_income" || rest === 0) return "in";
  return amount > 0 && rest >= amount ? "out" : "unknown";
}

/* Nonpassive properties whose section 162 answer is missing: Cade asks for the property again. */
export function rentalsWithoutTradeOrBusinessAnswer(properties: RentalProperty[]): string[] {
  return properties
    .filter((property) => nonpassive(property) === true)
    .filter((property) => property.value.tradeOrBusiness === undefined)
    .map((property) => property.factKey);
}

/*
 * Line 4b: each section 162 nonpassive property's Schedule E amount as it reaches
 * Schedule 1 line 5 (line 21 income, or the line 22 deductible loss), income as a
 * negative and loss as a positive (b01). A self-rental's recharacterized net income
 * counts with no section 162 answer: it is treated as derived in the ordinary course
 * of a trade or business (irs-8960-inst-2025::sec::special-rules-for-certain-rental-income::b01,
 * ::b02; b02, item 2), unless the lessee trades financial instruments or
 * commodities: "the nonpassive trade or business can't be a business trading
 * in financial instruments or commodities" (special-rules-for-certain-rental-income::b02).
 * Undefined while an answer or a line waits.
 */
export function nonpassiveRentalAdjustments(
  form: FormAccessor<Form8960>,
  properties: RentalProperty[],
  info?: PropertyLossInfo,
): number[] | undefined {
  const adjustments: number[] = [];
  const read = (fieldId: string) => form[fieldId];
  for (const property of properties) {
    const income = line21OfProperty(read, property);
    // A passive self-rental only: a nonpassive one keeps the section 162 answer.
    const state =
      property.passive === true ? selfRentalState(property.value, income) : "not_self_rental";
    if (state === undefined || state === "waits") return undefined;
    const recharacterized =
      state === "recharacterized" && property.value.lesseeTradesFinancialInstruments !== true;
    const counts = recharacterized || section162Nonpassive(property);
    if (counts === undefined) return undefined;
    if (!counts) continue;
    // A prior-year loss allowed this year (b01, last bullet; a self-rental's too) is not modeled.
    if ((property.value.priorYearUnallowedLoss ?? 0) > 0) return undefined;
    if (income === undefined) return undefined;
    // A royalty has no line 22 (irs-1040se-inst-2025::sec::line-22::b01): its loss is on line 21.
    if (income >= 0 || property.value.propertyType === "royalties") {
      adjustments.push(0 - income);
      continue;
    }
    const loss =
      info !== undefined
        ? line22OfProperty(read, info, property)
        : form[`schedule-e.0.line.22_deductible_loss_${property.column}`];
    if (typeof loss !== "number") return undefined;
    adjustments.push(loss);
  }
  return adjustments;
}
