/*
 * The year's sales of shares bought through an employee stock purchase plan
 * (Form 3922). Each has a basis the broker does not show, and ordinary income
 * that a W-2 may hold. This runs before the sales are boxed (resolverInputs.ts),
 * so every reader of a sale sees the corrected one.
 *
 * An answer that does not fit the documents is no answer: its key is missing
 * again, so Cade asks. A gap would leave the return blank with nothing to ask.
 */

import {
  getEsppPurchases,
  isTradeFact,
  makeEsppIncomeInW2FactKey,
  makeEsppSalesFactKey,
  printsShareCount,
  readEsppSales,
  type EsppPurchase,
  type EsppSalesFactValue,
  type TaxFactRow,
  type TradeFactValue,
} from "../facts/index.js";
import { fullMonthsHeld } from "../federal/4797/dates.js";
import { printedDateIso, saleDates } from "../federal/8949/term.js";
import { exchangeRateGap, waitsForExchangeRate } from "../incomeInDollars.js";
import { sum } from "../money.js";
import { ordinaryIncome, paidFor, type EsppLot } from "./lot.js";

export interface EsppResult {
  /*
   * The correct basis of each sale of plan shares, by its fact key. Undefined
   * when box 1e does not show what the shares cost (espp-4): the sale then needs
   * a stated correct basis (federal/8949/partitionTrades.ts).
   */
  correctBases: ReadonlyMap<string, number | undefined>;
  /* The plan income that no W-2 holds, for Schedule 1 line 8k; cents kept. */
  unreportedIncome: number;
  incomeGap?: string;
  /* The income waits for a key of `missing`, or for a sale's exchange rate. */
  incomeWaits: boolean;
  missing: string[];
}

type FactRow = Pick<TaxFactRow, "key" | "value" | "category">;
type ValueOf = (key: string) => unknown;

interface SaleOnFile {
  key: string;
  trade: TradeFactValue;
  /* YYYY-MM-DD; undefined for "VARIOUS", a blank, or no date. */
  acquired: string | undefined;
  sold: string | undefined;
  /* Undefined when neither the statement nor the taxpayer gives a count: Form 8949 then asks. */
  shares: number | undefined;
  /* Box 1e, else the basis the taxpayer states for a blank one. */
  basis: number | undefined;
}

/* The shares of one purchase in one sale; the proceeds are known once every lot of the sale is. */
interface Link extends Omit<EsppLot, "proceeds"> {
  purchase: EsppPurchase;
  sale: SaleOnFile;
  brokerShares: number;
}

const OTHER_DISPOSITION_GAP =
  "Shares bought through an employee stock purchase plan were given away, or their owner died, in 2025. That makes ordinary income too, and the engine does not figure it: it needs the value of the shares that day.";

const SHARE_TOLERANCE = 0.001;
/* Boxes 3 to 5 may print a price rounded to the cent, so an amount can be off by a cent a share, and by a dollar. */
const toleranceFor = (shares: number): number => 1 + shares * 0.01;

const near = (left: number, right: number, tolerance: number) =>
  Math.abs(left - right) <= tolerance;

/* "91.207 sh SAMPLE INC": box 1a can print the count itself, and Form 8949 then asks for none. */
const printedCount = (description: string): number | undefined =>
  printsShareCount(description) ? parseFloat(description.replaceAll(",", "")) : undefined;

function salesOnFile(facts: readonly FactRow[], valueOf: ValueOf): Map<string, SaleOnFile> {
  const stated = (key: string) => {
    const value = valueOf(key);
    return typeof value === "number" ? value : undefined;
  };
  const sales = facts
    .filter((fact) => isTradeFact(fact as TaxFactRow))
    .map(({ key, value }): SaleOnFile => {
      const trade = value as TradeFactValue;
      return {
        key,
        trade,
        ...saleDates(trade.dateAcquired, trade.dateSold),
        shares: trade.quantity ?? stated(`${key}.quantity`) ?? printedCount(trade.description),
        basis: trade.costBasis ?? stated(`${key}.reported_basis`),
      };
    });
  return new Map(sales.map((sale) => [sale.key, sale]));
}

/*
 * The broker's date acquired is the purchase, or the days it took the shares to
 * reach the account. A date a month later or an earlier one is another purchase:
 * two purchases of one offering can have the same price, so the cost alone does
 * not show that the wrong form is named. "VARIOUS" or a blank date shows nothing.
 */
function fitsDates(exercised: string, sold: string, acquired: string | undefined): boolean {
  if (acquired === undefined) return sold >= exercised;
  return acquired >= exercised && fullMonthsHeld(exercised, acquired) === 0;
}

/* The lots of one purchase, or undefined when the answer does not fit the form or the sales on file. */
function linksOf(
  purchase: EsppPurchase,
  answer: EsppSalesFactValue,
  sales: ReadonlyMap<string, SaleOnFile>,
): Link[] | undefined {
  const { form } = purchase;
  const granted = printedDateIso(form.box1);
  const exercised = printedDateIso(form.box2);
  if (granted === undefined || exercised === undefined) return undefined;
  const links: Link[] = [];
  for (const { tradeKey, shares: brokerShares, splitRatio } of answer.sales) {
    const sale = sales.get(tradeKey);
    if (sale?.sold === undefined || !fitsDates(exercised, sale.sold, sale.acquired)) {
      return undefined;
    }
    const shares = brokerShares / (splitRatio ?? 1);
    links.push({ purchase, form, sale, brokerShares, shares, granted, exercised, sold: sale.sold });
  }
  const shares = sum(...links.map((link) => link.shares));
  return shares > form.box6 + SHARE_TOLERANCE ? undefined : links;
}

/*
 * A sale that no answer names, bought on the purchase's date at its price a
 * share: a "none were sold" is then wrong. The next price step is a cent.
 */
const PRICE_TOLERANCE = 0.015;

function isUnnamedSaleOf({ form }: EsppPurchase, sale: SaleOnFile): boolean {
  const { acquired, shares, basis } = sale;
  if (acquired === undefined || !shares || basis === undefined) return false;
  return acquired === printedDateIso(form.box2) && near(basis / shares, form.box5, PRICE_TOLERANCE);
}

/* Each sale's lots, or the answers that are missing or do not fit. */
function namedSales(
  purchases: readonly EsppPurchase[],
  sales: ReadonlyMap<string, SaleOnFile>,
  valueOf: ValueOf,
): { lots: Link[][]; otherDisposition: boolean } | { missing: string[] } {
  const answers = purchases.map((purchase) => {
    const key = makeEsppSalesFactKey(purchase.key);
    const answer = readEsppSales(valueOf(key));
    return { purchase, key, answer, links: answer && linksOf(purchase, answer, sales) };
  });
  const named = new Set(
    answers.flatMap(({ answer }) => (answer?.sales ?? []).map((sale) => sale.tradeKey)),
  );
  const unnamed = [...sales.values()].filter((sale) => !named.has(sale.key));
  const missing = answers
    .filter(
      ({ purchase, links }) =>
        links === undefined || unnamed.some((sale) => isUnnamedSaleOf(purchase, sale)),
    )
    .map(({ key }) => key);
  if (missing.length > 0) return { missing };

  const lots = [...named].map((tradeKey) =>
    answers.flatMap(({ links }) => (links ?? []).filter((link) => link.sale.key === tradeKey)),
  );
  /* "Each share ... is treated separately", so every share of the broker's row needs its purchase. */
  const incomplete = lots.filter((links) => {
    const { shares } = links[0]!.sale;
    const inLots = sum(...links.map((link) => link.brokerShares));
    return shares !== undefined && !near(inLots, shares, SHARE_TOLERANCE);
  });
  if (incomplete.length > 0) {
    const keys = incomplete.flat().map((link) => makeEsppSalesFactKey(link.purchase.key));
    return { missing: [...new Set(keys)] };
  }
  return {
    lots,
    otherDisposition: answers.some(({ answer }) => answer?.otherDisposition === true),
  };
}

interface SaleFigures {
  key: string;
  correctBasis: number | undefined;
  /* Each lot's income, by the employer whose plan it is. */
  income: Array<{ employerSlug: string; amount: number; shares: number }>;
}

/*
 * One sale's income and correct basis: "Increase your basis in the stock by the
 * amount of this ordinary income" (irs-pub-525-2025::sec::statutory-stock-options::b11;
 * usc-26-2025::sec::s423::c-cont for shares held long enough). The broker leaves
 * the income out: basis "won't reflect any amount you included in income"
 * (irs-pub-525-2025::sec::statutory-stock-options::b04).
 *
 * DECISION (2026-12-23, by the author, espp-4): the income goes on top of box 1e
 * only when box 1e is what Form 3922 says the shares cost. A box 1e that has the
 * income already ("may or may not reflect any amount", ::b04, for old options)
 * stands. Any other amount shows a wrong link, a split or a spin-off the answer
 * leaves out, so the sale waits for a stated basis and is never figured from it.
 */
function figuresOf(links: readonly Link[]): SaleFigures {
  const { sale } = links[0]!;
  const brokerShares = sum(...links.map((link) => link.brokerShares));
  const income = links.map((link) => ({
    employerSlug: link.purchase.employerSlug,
    shares: link.shares,
    amount: ordinaryIncome({
      ...link,
      proceeds: (sale.trade.proceeds * link.brokerShares) / brokerShares,
    }),
  }));
  const total = sum(...income.map((lot) => lot.amount));
  const paid = sum(...links.map(paidFor));
  const tolerance = toleranceFor(sum(...links.map((link) => link.shares)));
  const correctBasis = (() => {
    if (sale.basis === undefined) return sum(paid, total);
    if (near(sale.basis, paid, tolerance)) return sum(sale.basis, total);
    return near(sale.basis, sum(paid, total), tolerance) ? sale.basis : undefined;
  })();
  return { key: sale.key, correctBasis, income };
}

/*
 * What no W-2 holds of the year's plan income. "Your employer or former employer
 * should report the ordinary income to you as wages in box 1 of Form W-2"
 * (irs-pub-525-2025::sec::statutory-stock-options::b04), and many leave it out: no
 * tax is withheld from it (usc-26-2025::sec::s423::c-cont, s421::b).
 *
 * DECISION (2026-12-23, by the author, espp-2): the rest goes on Schedule 1 line
 * 8k, not on Form 1040 line 1a or 1h. "Enter on Schedule 1 (Form 1040), line 8k,
 * any income from the exercise of stock options not otherwise reported on ...
 * line 1a" (irs-pub-525-2025::sec::statutory-stock-options::b04). The form's
 * instructions say "not otherwise reported on ... line 1h"
 * (irs-1040-inst-2025::sec::line-8k::b01), and line 1h's own list does not name it
 * (::line-1h::b01 to b03).
 *
 * DECISION (2026-12-23, by the author, espp-5): one stated amount for each
 * employer, not for each sale: a W-2 and a pay stub show one total. More than the
 * recorded sales make is an answer that does not fit: a sale is missing, or the
 * amount is something else (what the employee paid into the plan).
 */
function incomeOutsideW2s(
  purchases: readonly EsppPurchase[],
  sales: readonly SaleFigures[],
  valueOf: ValueOf,
): { unreportedIncome: number; missing: string[] } {
  const missing: string[] = [];
  const unreported: number[] = [];
  const lots = sales.flatMap((sale) => sale.income);
  for (const slug of new Set(purchases.map((purchase) => purchase.employerSlug))) {
    const own = lots.filter((lot) => lot.employerSlug === slug);
    const total = sum(...own.map((lot) => lot.amount));
    const tolerance = toleranceFor(sum(...own.map((lot) => lot.shares)));
    const key = makeEsppIncomeInW2FactKey(slug);
    const value = valueOf(key);
    const inW2 = typeof value === "number" && value >= 0 ? value : undefined;
    if (inW2 === undefined ? total > 0 : inW2 > total + tolerance) missing.push(key);
    else if (inW2 !== undefined && !near(inW2, total, tolerance)) unreported.push(total - inW2);
  }
  return { unreportedIncome: sum(...unreported), missing };
}

export function resolveEspp(facts: readonly FactRow[]): EsppResult {
  const none = { correctBases: new Map(), unreportedIncome: 0 };
  const purchases = getEsppPurchases(facts);
  if (purchases.length === 0) return { ...none, incomeWaits: false, missing: [] };
  const values = new Map(facts.map((fact) => [fact.key, fact.value]));
  const valueOf: ValueOf = (key) => values.get(key);
  const named = namedSales(purchases, salesOnFile(facts, valueOf), valueOf);
  if ("missing" in named) return { ...none, incomeWaits: true, missing: named.missing };

  /* A sale in a foreign currency with no rate has no amounts (incomeInDollars.ts). */
  const trades = named.lots.map((links) => links[0]!.sale.trade);
  const rateGap = trades.map(exchangeRateGap).find((gap) => gap !== undefined);
  const waitsForRate = trades.some(waitsForExchangeRate);
  const sales = named.lots
    .filter(([link]) => typeof link!.sale.trade.proceeds === "number")
    .map(figuresOf);
  const correctBases = new Map(sales.map((sale) => [sale.key, sale.correctBasis]));
  const incomeGap = named.otherDisposition ? OTHER_DISPOSITION_GAP : rateGap;
  if (incomeGap !== undefined || waitsForRate) {
    return { ...none, correctBases, incomeGap, incomeWaits: waitsForRate, missing: [] };
  }
  const outside = incomeOutsideW2s(purchases, sales, valueOf);
  return { correctBases, ...outside, incomeWaits: outside.missing.length > 0 };
}
