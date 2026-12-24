/*
 * Line 5b: "Enter the amount of gains (as a negative number) and losses (as a
 * positive number) included on line 5a that are excluded from NII", such as
 * "Gain or loss from the sale of property held in a non-section 1411 trade or
 * business" (irs-8960-inst-2025::sec::line-5b-net-gain-or-loss-from-disposition-of::b01).
 * The Lines 5a–5d Worksheet enters each such business's net gain on line 2(a)
 * and net loss on line 2(b) (::b05), and line 2(j), the sum of lines 2(a) to
 * 2(i), goes on line 5b (::b07). Line 5a holds the whole Form 4797 amount of a
 * sale (Form 1040 line 7a and Schedule 1 line 4), so a business's line 2 amount
 * is the total of its properties (4797/activities.ts).
 *
 * A Schedule C business with line G "Yes" is a nonpassive section 162 trade or
 * business, as on line 4b (line-4b-adjustment-for-net-income-or-loss::b01), so
 * its sales come out, and so do the section 1231 amount of a K-1's nonpassive
 * business (lines.ts nonpassiveK1Sales) and its other gains (k1Line5b). A passive
 * business's, a rental's and a sale with no business's gain stays in NII. A rental that line 4b takes out as a
 * nonpassive trade or business is a gap: its sale is not modeled. Line 2(d)
 * takes a Form 6252 business sale's gain (form6252Line5b), and line 2(e) the
 * stated gain attributable to NUA (nuaLine5b). Lines 2(c) and 2(g) have no facts.
 * Lines 2(h) and 2(i) adjust a capital loss carried in and out
 * (capitalLossAdjustment.ts).
 */

import type { FormAccessor } from "../../defineForm.js";
import { numberOrBlank, roundDollars, sum, sumOrBlank } from "../../money.js";
import { unsupported, type Unsupported } from "../../types.js";
import type { Form4797Activities } from "../4797/activities.js";
import type { SaleForm } from "../6252/sale.js";
import { saleIncome } from "../6252/totals.js";
import type { RentalProperty } from "../schedule-e/filingInfo.js";
import {
  excludedLossCarriedIn,
  excludedLossCarriedOut,
  inColumnA,
  inColumnB,
  inEitherColumn,
  type Excluded,
} from "./capitalLossAdjustment.js";
import type { Form8960FilingInfo } from "./filingInfo.js";
import { section162Nonpassive } from "./lines.js";
import { pficLine5b } from "./pficLines.js";
import type { Form8960 } from "./types.js";

const rentalGap = (property: RentalProperty) =>
  `${property.value.address?.street ?? property.factKey}: a rental that is a nonpassive trade or business sold property; taking its gain out on line 5b is not modeled.`;

/* A rental with a sale that line 4b treats as a nonpassive trade or business: the gap, or undefined while its answer waits. */
function rentalSaleGap(
  activities: Form4797Activities,
  rentals: RentalProperty[],
): Unsupported | "waiting" | undefined {
  for (const property of rentals) {
    if (!activities.amounts.some((each) => each.key === property.factKey)) continue;
    const nonpassive = section162Nonpassive(property);
    if (nonpassive === undefined) return "waiting";
    if (nonpassive) return unsupported(rentalGap(property));
  }
  return undefined;
}

/* One part of the line: its amounts (none: nothing to take out), a gap, or "waiting" while an answer is missing. */
type Part = Excluded[] | Unsupported | "waiting";

/*
 * The Form 4797 part. A section 1231 amount is a capital gain or loss while line 7 is a
 * gain, and else ordinary; with line 12 and several activities no line says how much of
 * each is ordinary (4797/activities.ts).
 */
function form4797Line5b(info: Form8960FilingInfo): Part {
  const activities = info.form4797Activities;
  if (activities === undefined) return [];
  if (activities.waiting) return "waiting";
  const rental = rentalSaleGap(activities, info.rentalProperties ?? []);
  if (rental !== undefined) return rental;
  const nonpassive = info.nonpassiveBusinessKeys ?? [];
  const excluded = activities.amounts.filter((each) => nonpassive.includes(each.key));
  const unread = activities.amounts.length === 0 && nonpassive.length > 0;
  if (excluded.length === 0 && !(unread && activities.totalGap)) return [];
  if (activities.totalGap) return unsupported(`Form 4797: ${activities.totalGap}`);
  const section1231 = activities.ordinaryGap === undefined ? inColumnA : inEitherColumn;
  return excluded.flatMap(({ total, ordinary }) => [
    inColumnB(0 - ordinary),
    section1231(ordinary - total),
  ]);
}

/* A Form 6252 sale whose gain goes to Form 4797 (line 4 or 10): property used in a trade or business, or another noncapital asset. */
const isBusinessInstallmentSale = (form: SaleForm): boolean => form.sale.use !== "capital_asset";

/* The fact keys of the business sales whose line 2(d) answer is missing: Form 8960 asks for each while it files. */
export function installmentSalesWithoutTradeOrBusinessAnswer(forms: SaleForm[]): string[] {
  return forms
    .filter(
      (each) =>
        isBusinessInstallmentSale(each) && each.sale.nonSection1411TradeOrBusiness === undefined,
    )
    .map((each) => each.key);
}

/*
 * Worksheet line 2(d): "Gains recognized in the current year for payments
 * received on an installment sale obligation or private annuity for the
 * disposition of property used in a non-section 1411 trade or business" (::b06),
 * as a negative: the sale's whole income this year, line 24 (and line 35),
 * recapture included, since Form 4797 sends all of it to line 5a. The sale's
 * fact answers whether its property was used in one
 * (nonSection1411TradeOrBusiness); the line waits while a business sale's answer
 * is missing. A capital asset's gain (Schedule D) stays in NII.
 */
function form6252Line5b(info: Form8960FilingInfo): Part {
  const forms = info.form6252Totals?.forms ?? [];
  if (installmentSalesWithoutTradeOrBusinessAnswer(forms).length > 0) return "waiting";
  const incomes = forms
    .filter((each) => isBusinessInstallmentSale(each))
    .filter((each) => each.sale.nonSection1411TradeOrBusiness === true)
    .map(saleIncome);
  const amounts: number[] = [];
  for (const income of incomes) {
    if (typeof income === "object") return unsupported(`Form 6252: ${income.reason}`);
    if (income === undefined) return "waiting";
    amounts.push(income);
  }
  const total = sum(...amounts);
  return total === 0 ? [] : [inEitherColumn(0 - total)];
}

/*
 * Worksheet line 2(e): "Enter the net gain attributable to the net
 * unrealized appreciation (NUA) in employer securities" (::b06), as a
 * negative: such gain "is a distribution within the meaning of section
 * 1411(c)(5) and isn't included in NII" (::b03; usc-26-2025::sec::s1411::c-5).
 * The taxpayer states it (investment_income.niit_nua_gain); Form 8960 asks
 * while a Form 1099-R shows NUA in box 6.
 */
function nuaLine5b(info: Form8960FilingInfo): Part {
  const gain = roundDollars(info.nuaGain ?? 0);
  return gain === 0 ? [] : [inColumnA(0 - gain)];
}

/* Line 5b, and line 5d with it, waits while a Form 4797 sale's activity, a Form 6252 sale's answer or worksheet line 2(h) is missing. */
export function line5bWaits(info: Form8960FilingInfo): boolean {
  return (
    info.form4797Activities?.waiting === true ||
    form6252Line5b(info) === "waiting" ||
    info.excludedLossCarriedInWaits === true
  );
}

/*
 * A K-1's gains of a business the owner works in (k1OtherFormIncome.ts): on Form 4797
 * line 10, ordinary; on Form 4684 line 34, which nets with the section 1231 gains; and on
 * Schedule D, from the business's own property. Line 7 names the gap of one that cannot
 * be placed.
 */
function k1Line5b(info: Form8960FilingInfo): Part {
  const k1s = info.k1OtherFormIncome;
  if (k1s === undefined) return [];
  return [
    inColumnB(0 - k1s.ordinaryGains),
    inEitherColumn(0 - k1s.conversionGains),
    inColumnA(0 - k1s.capitalGains),
  ].filter(({ amount }) => amount !== 0);
}

/*
 * The parts together, and with any of them, an amount on line 5c or a stated line 2(h),
 * the worksheet's lines 2(h) and 2(i): blank while an answer is missing, or when nothing
 * is taken out.
 */
function excludedSales(
  form: FormAccessor<Form8960>,
  info: Form8960FilingInfo,
): number | Unsupported | undefined {
  if (info.partnershipDispositionAdjustmentWaits === true) return undefined;
  const parts = [form4797Line5b(info), form6252Line5b(info), nuaLine5b(info), k1Line5b(info)];
  if (parts.includes("waiting")) return undefined;
  const gap = parts.find((part) => typeof part === "object" && "reason" in part);
  if (gap) return gap as Unsupported;
  const excluded = parts.flatMap((part) => (Array.isArray(part) ? part : []));
  const line5c = numberOrBlank(form["0.line.5c"]) ?? 0;
  const isStated = info.capitalLossCarriedIn === true && info.excludedLossCarriedIn !== undefined;
  if (excluded.length === 0 && line5c === 0 && !isStated) return undefined;
  const line2h = excludedLossCarriedIn(info);
  if (line2h === "waiting") return undefined;
  if (typeof line2h === "object") return line2h;
  const line2i = excludedLossCarriedOut(form, [...excluded, inColumnA(line2h), inColumnA(line5c)]);
  if (typeof line2i === "object") return line2i;
  const line2j = sum(...excluded.map(({ amount }) => amount), line2h, line2i);
  return excluded.length === 0 && line2j === 0 ? undefined : line2j;
}

/*
 * The line: the Form 4797 part (worksheet lines 2(a) and 2(b)), the Form 6252
 * part (line 2(d)), the NUA part (line 2(e)), a K-1's gains, lines 2(h) and 2(i), and,
 * with a fund fact, a QEF's line 7c (worksheet line 2(f), pficLines.ts: a gap next to a
 * capital loss carried in or out). Any part's gap makes the line a gap, the fund's first.
 */
export function line5b(
  form: FormAccessor<Form8960>,
  info: Form8960FilingInfo,
): number | Unsupported | undefined {
  if (line5bWaits(info)) return undefined;
  const sales = excludedSales(form, info);
  if (info.form8621Totals === undefined) return sales;
  const pfic = pficLine5b(form, info, info.form8621Totals);
  if (typeof pfic === "object") return pfic;
  if (typeof sales === "object") return sales;
  return sumOrBlank(sales, pfic);
}
