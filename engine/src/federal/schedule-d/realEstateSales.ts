/*
 * A sale of real estate held as a capital asset (facts/kinds/realEstateSale.ts)
 * as a Form 8949 row, box C or F: no Form 1099-B
 * (irs-1040sd-inst-2025::sec::capital-assets-held-for::b01, b02).
 *
 * Column (d): "If you received a ... Form 1099-S ... enter in column (d) the
 * proceeds shown on the form", with code E and the selling expenses not on it
 * as a negative amount in column (g); with no form, "the net proceeds"
 * (irs-8949-inst-2025::sec::part-ii::b17, b18, b33). A main home's excluded
 * gain is code H, a negative amount in column (g) (part-ii::b34; the example
 * of part-ii::b29, b30: "EH", ($220,000)). A loss on property held for
 * personal use is not deductible: code L, the loss as a positive amount in
 * column (g) (part-ii::b34; irs-1040sd-inst-2025::sec::capital-assets-held-for::b02, b03).
 */

import {
  INHERITED,
  getForm1099SFacts,
  getRealEstateSaleFacts,
  isRealEstateSale,
  isUnsupportedRealEstateSale,
  isoOfSaleDate,
  makeForm8949BoxDecisionKey,
  makeTradeFactKey,
  realEstateSaleKeyForForm,
  type Form1099SFactValue,
  type RealEstateSaleFactValue,
  type RealEstateSaleGap,
  type TradeFactValue,
} from "../../facts/index.js";
import { atLeast, atMost, sum } from "../../money.js";
import { TAX_YEAR } from "../8824/lines.js";
import { termOfDates } from "../8949/term.js";
import { noDocumentSales, type DocumentSales } from "./distributionSales.js";
import {
  californiaHomeGap,
  homeExclusion,
  peopleWhoExclude,
  type HomeExclusion,
} from "./homeExclusion.js";
import {
  namesForm,
  proceedsOf,
  salesAndExchanges,
  type SaleProceeds,
} from "./realEstateProceeds.js";

type FactRow = { key: string; value: unknown; category: string };

/*
 * Column (h) of the rows of real estate held for personal use (a main home, a
 * vacation home), by holding period: property not held for investment, which
 * Form 4952 line 4d takes out of Schedule D (federal/4952/lines.ts). A row the
 * engine cannot figure names its gap.
 */
export interface PersonalUseGains {
  shortTerm: number;
  longTerm: number;
  gap?: string;
}

/* What the sales add: rows, the sales no row can hold, the worksheet amount of their depreciation, California's gaps. */
export interface RealEstateSales extends DocumentSales {
  unsupported: Array<{ key: string; reason: RealEstateSaleGap }>;
  unrecaptured1250: number;
  /* The buyers' part of the real estate tax the sellers paid (Form 1099-S box 6). */
  buyersTax: number;
  californiaGaps: string[];
  personalUse: PersonalUseGains;
}

type Row = Omit<TradeFactValue, "tradeId">;

/* Columns (f) and (g) of the row: codes in alphabetical order, the net amount (part-ii::b29). */
function adjustment(
  parts: Array<[string, number]>,
): Pick<Row, "adjustmentCode" | "adjustmentAmount"> {
  const used = parts.filter(([, amount]) => amount !== 0);
  if (used.length === 0) return {};
  return {
    adjustmentCode: used.map(([code]) => code).join(""),
    adjustmentAmount: sum(...used.map(([, amount]) => amount)),
  };
}

/* A sale with every answer it needs: its gain before any exclusion, and the main home's exclusion. */
interface FiguredSale {
  key: string;
  sale: RealEstateSaleFactValue;
  proceeds: SaleProceeds;
  gain: number;
  exclusion: Exclude<HomeExclusion, { kind: "waits" }>;
}

/* The exclusion answers of a main home; other real estate has none. */
const homeOf = (sale: RealEstateSaleFactValue) =>
  sale.use === "main_home" ? sale.mainHome : undefined;

const soldInTaxYear = (dateSold: string): boolean =>
  isoOfSaleDate(dateSold)?.startsWith(`${TAX_YEAR}-`) === true;

/* A 2025 sale of a property acquired before it was sold. */
function datesFit(sale: RealEstateSaleFactValue): boolean {
  if (!soldInTaxYear(sale.dateSold)) return false;
  if (sale.dateAcquired === INHERITED) return true;
  return (isoOfSaleDate(sale.dateAcquired) ?? "") <= (isoOfSaleDate(sale.dateSold) ?? "");
}

/* Undefined while the sale lacks an answer, or holds one that cannot be right. */
function figure(
  { key, value: sale }: FactRow,
  forms: ReadonlyMap<string, Form1099SFactValue>,
  sales: readonly FactRow[],
  joint: boolean,
): FiguredSale | undefined {
  if (!isRealEstateSale(sale) || !datesFit(sale)) return undefined;
  const proceeds = proceedsOf(key, sale, forms, sales);
  if (proceeds === undefined) return undefined;
  const gain = sum(proceeds.gross, -(sale.sellingExpenses ?? 0), -sale.basis);
  const home = homeOf(sale);
  const exclusion: HomeExclusion =
    home === undefined
      ? { kind: "excluded", amount: 0 }
      : homeExclusion(home, gain, joint, {
          acquired: isoOfSaleDate(sale.dateAcquired),
          sold: isoOfSaleDate(sale.dateSold) ?? "",
        });
  return exclusion.kind === "waits" ? undefined : { key, sale, proceeds, gain, exclusion };
}

/*
 * The sales whose exclusion an earlier 2025 sale already used: a person
 * excludes gain on one home in 2 years (usc-26-2025::sec::s121::b-3), so the
 * later sale's answer that they excluded no other gain cannot be true.
 */
function repeatedExclusions(sales: readonly FiguredSale[], joint: boolean): Set<string> {
  const used = new Set<string>();
  const repeated = new Set<string>();
  const dateOf = ({ sale }: FiguredSale) => isoOfSaleDate(sale.dateSold) ?? "";
  const byDate = [...sales].sort((one, other) => dateOf(one).localeCompare(dateOf(other)));
  for (const { key, sale, exclusion } of byDate) {
    const home = homeOf(sale);
    if (home === undefined || exclusion.kind === "gap" || exclusion.amount === 0) continue;
    const people = peopleWhoExclude(home, joint);
    if (people.some(({ person, saysNoOther }) => saysNoOther && used.has(person))) {
      repeated.add(key);
    } else {
      for (const { person } of people) used.add(person);
    }
  }
  return repeated;
}

/*
 * The row, or undefined when the sale is not reported: a main home "if: You
 * can't exclude all of your gain from income, or You received a Form 1099-S"
 * (sale-of-your-home::b01), a personal-use loss only with a Form 1099-S
 * (capital-assets-held-for::b02). A sale the engine cannot figure is a row
 * whose columns (f) to (h) are the gap.
 */
function rowOf({ sale, proceeds, gain, exclusion }: FiguredSale): Row | undefined {
  const { gross, hasForm } = proceeds;
  const expenses = sale.sellingExpenses ?? 0;
  const columns = {
    description: sale.description,
    noShareCount: true,
    dateAcquired: sale.dateAcquired,
    dateSold: sale.dateSold,
    proceeds: hasForm ? gross : gross - expenses,
    costBasis: sale.basis,
  };
  if (exclusion.kind === "gap") return { ...columns, adjustmentGap: exclusion.reason };
  const personalLoss = sale.use !== "investment" && gain < 0 ? -gain : 0;
  const reported = hasForm || sale.use === "investment" || gain - exclusion.amount > 0;
  if (!reported) return undefined;
  return {
    ...columns,
    ...adjustment([
      ["E", hasForm ? -expenses : 0],
      ["H", -exclusion.amount],
      ["L", personalLoss],
    ]),
  };
}

/*
 * DECISION (2026-12-23, by the author, schedule-d-4): a co-owner whose Form
 * 1099-S shows the whole price reports their own part in one row, and the rest
 * in a second row with code N. Text A: "enter in column (d) the proceeds shown
 * on the form" (irs-8949-inst-2025::sec::part-ii::b18). Text B: "your gain or
 * loss is the gain or loss on the entire sale multiplied by your percentage of
 * ownership" (irs-pub-523-2025::sec::worksheet-2-how-to-figure-your-gain-or-loss::b01).
 * The nominee code satisfies both: the form's proceeds are all in column (d),
 * and "the amount in column (h) should be zero" (part-ii::b35).
 */
function otherPartRow(sale: RealEstateSaleFactValue, notTheirs: number): Row {
  return {
    description:
      sale.secondForm1099SKey === undefined
        ? "Other owner's part"
        : "Shown on both spouses' Forms 1099-S",
    noShareCount: true,
    dateAcquired: sale.dateAcquired,
    dateSold: sale.dateSold,
    proceeds: notTheirs,
    costBasis: 0,
    adjustmentCode: "N",
    adjustmentAmount: -notTheirs,
  };
}

/* The rows' trade keys: account.real-estate.trades.<id>. */
const ROW_ACCOUNT = "real-estate";

/* Whether a Form 8949 row, by its trade key, is one of these sales. */
export const isRealEstateSaleRow = (tradeKey: string): boolean =>
  tradeKey.startsWith(makeTradeFactKey(ROW_ACCOUNT, ""));

const slugOf = (key: string): string => key.split(".")[1] ?? "";

/* A personal-use row's column (h) goes to its holding period's part (PersonalUseGains). */
function addPersonalUse(out: RealEstateSales, row: Row, longTerm: boolean): void {
  if (row.adjustmentGap !== undefined) {
    out.personalUse.gap ??= row.adjustmentGap;
    return;
  }
  const gain = sum(row.proceeds, -(row.costBasis ?? 0), row.adjustmentAmount);
  if (longTerm) out.personalUse.longTerm = sum(out.personalUse.longTerm, gain);
  else out.personalUse.shortTerm = sum(out.personalUse.shortTerm, gain);
}

/*
 * DECISION (2026-12-10, by the author, schedule-d-3): the row's part follows
 * the holding period, box C or F. Form 8949 says code H goes "on Part II of
 * Form 8949" (irs-8949-inst-2025::sec::part-ii::b34); Schedule D says "If the
 * gain or loss is short term, report it in Part I of Form 8949 with box C"
 * (irs-1040sd-inst-2025::sec::how-to-report-the-sale-of-your::b01). The engine
 * follows Schedule D: section 1222 sets the term by the holding period alone.
 */
function addRow(out: RealEstateSales, slug: string, row: Row, personal: boolean): void {
  const tradeId = `${ROW_ACCOUNT}-${slug}`;
  const trade: TradeFactValue = { ...row, tradeId };
  out.rows.push({
    key: makeTradeFactKey(ROW_ACCOUNT, tradeId),
    value: trade,
    category: "investment_income",
  });
  const term = termOfDates(trade.dateAcquired, trade.dateSold);
  if (term !== undefined) {
    const box = term === "long" ? "partII.boxF" : "partI.boxC";
    out.boxes.push([makeForm8949BoxDecisionKey(tradeId), box]);
  }
  if (personal) addPersonalUse(out, row, term === "long");
}

const waitFor = (out: RealEstateSales, key: string): void => {
  out.waitingFor.push(key);
  out.waitingForms.push(key);
};

/*
 * Line 12 of the Unrecaptured Section 1250 Gain Worksheet: "For each sale of
 * property held more than 1 year (for which you didn't make an entry in Part I
 * of Form 4797), figure the smaller of (a) the depreciation allowed or
 * allowable, or (b) the total gain for the sale"
 * (irs-1040sd-inst-2025::sec::line-12::b03). A main home's exclusion never takes
 * that part (homeExclusion.ts). The depreciation is straight line: any other is
 * a sale the engine cannot figure (other_depreciation).
 */
function unrecaptured1250Of({ sale, gain }: FiguredSale): number {
  const depreciation = homeOf(sale)?.depreciationAfterMay1997 ?? sale.depreciation ?? 0;
  const isLongTerm = termOfDates(sale.dateAcquired, sale.dateSold) === "long";
  return isLongTerm ? atLeast(0, atMost(depreciation, gain)) : 0;
}

function addSale(out: RealEstateSales, figured: FiguredSale, joint: boolean): void {
  const { key, sale, proceeds, gain, exclusion } = figured;
  out.unrecaptured1250 = sum(out.unrecaptured1250, unrecaptured1250Of(figured));
  out.buyersTax = sum(out.buyersTax, proceeds.buyersTax);
  const excludedGain = exclusion.kind === "excluded" ? exclusion.amount : 0;
  const home = homeOf(sale);
  const california = home && californiaHomeGap(home, gain, joint, excludedGain);
  if (california !== undefined) out.californiaGaps.push(`${key}: ${california}`);
  const row = rowOf(figured);
  if (row !== undefined) addRow(out, slugOf(key), row, sale.use !== "investment");
  if (proceeds.notTheirs > 0) {
    addRow(out, `${slugOf(key)}-other-part`, otherPartRow(sale, proceeds.notTheirs), false);
  }
}

/*
 * Every sale's rows. A sale fact that lacks an answer waits on its own key, and
 * a Form 1099-S that no sale names waits for its sale (realEstateSaleKeyForForm),
 * unless a business property sale, an installment sale or an exchange names it.
 */
export function realEstateSales(facts: ReadonlyArray<FactRow>, joint: boolean): RealEstateSales {
  const out: RealEstateSales = {
    ...noDocumentSales(),
    unsupported: [],
    unrecaptured1250: 0,
    buyersTax: 0,
    californiaGaps: [],
    personalUse: { shortTerm: 0, longTerm: 0 },
  };
  const forms = getForm1099SFacts(facts);
  const sales = salesAndExchanges(facts);
  const figured: FiguredSale[] = [];
  for (const row of getRealEstateSaleFacts(facts)) {
    if (isUnsupportedRealEstateSale(row.value) && soldInTaxYear(row.value.dateSold)) {
      out.unsupported.push({ key: row.key, reason: row.value.notSupported });
      continue;
    }
    const sale = figure(row, forms, sales, joint);
    if (sale === undefined) waitFor(out, row.key);
    else figured.push(sale);
  }
  const repeated = repeatedExclusions(figured, joint);
  for (const sale of figured) {
    if (repeated.has(sale.key)) waitFor(out, sale.key);
    else addSale(out, sale, joint);
  }
  return out;
}

/* The Forms 1099-S that no sale or exchange names, and the sale keys the engine asks for them. */
export function unnamedForms1099S(facts: ReadonlyArray<FactRow>): Array<[string, string]> {
  const sales = salesAndExchanges(facts);
  return [...getForm1099SFacts(facts).keys()]
    .filter((formKey) => !sales.some((row) => namesForm(row, formKey)))
    .map((formKey) => [formKey, realEstateSaleKeyForForm(formKey)]);
}
