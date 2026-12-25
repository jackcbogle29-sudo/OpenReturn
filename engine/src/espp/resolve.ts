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
  makeEsppIncomeInW2FactKey,
  makeEsppSalesFactKey,
  readEsppSales,
  type EsppPurchase,
  type EsppSalesFactValue,
} from "../facts/index.js";
import { printedDateIso } from "../federal/8949/term.js";
import { isWithin30Days } from "../federal/8949/washSale.js";
import { exchangeRateGap, waitsForExchangeRate } from "../incomeInDollars.js";
import { atLeast, formatDollars, sum } from "../money.js";
import { ordinaryIncome, paidFor, type EsppLot } from "./lot.js";
import {
  fitsDates,
  isStockOf,
  isUnnamedSaleOf,
  near,
  salesOnFile,
  type FactRow,
  type SaleOnFile,
  type ValueOf,
} from "./salesOnFile.js";
import { currentEsppIncome } from "./w2Answer.js";

export interface EsppResult {
  /*
   * The correct basis of each sale of plan shares, by its fact key. Undefined
   * when box 1e does not show what the shares cost (espp-4): the sale then needs
   * a stated correct basis (federal/8949/partitionTrades.ts).
   */
  correctBases: ReadonlyMap<string, number | undefined>;
  /*
   * By a sale's fact key: the shares of its company that other Forms 3922 show
   * bought within 30 days of it. An answer about a wash sale cannot be less.
   */
  sharesBoughtNear: ReadonlyMap<string, number>;
  /* The plan income that no W-2 holds, for Schedule 1 line 8k; cents kept. */
  unreportedIncome: number;
  incomeGap?: string;
  /* The income waits for a key of `missing`, or for a sale's exchange rate. */
  incomeWaits: boolean;
  missing: string[];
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
    const adjusted = sum(paid, total);
    if (sale.basis === undefined) return adjusted;
    /* With a small discount both figures can be within tolerance. Use the closer one. */
    if (
      near(sale.basis, adjusted, tolerance) &&
      Math.abs(sale.basis - adjusted) < Math.abs(sale.basis - paid)
    )
      return sale.basis;
    return near(sale.basis, paid, tolerance) ? sum(sale.basis, total) : undefined;
  })();
  return { key: sale.key, correctBasis, income };
}

/* An employer can figure the income from prices with other decimals than the form prints. */
const W2_EXCESS_TOLERANCE = 0.01;

const w2ExcessGap = (inW2: number, total: number): string =>
  `The W-2 is said to hold $${formatDollars(inW2)} of income from employee stock purchase plan shares, and the recorded sales make $${formatDollars(total)}. A sale or a Form 3922 is missing, the amount is something else (what was paid into the plan), or the W-2 needs a correction (Form W-2c) that a CPA should see.`;

/* The shares of one other purchase that the owner got within 30 days of the sale and still held at it. */
function boughtNear(sale: SaleOnFile, purchase: EsppPurchase, links: readonly Link[]): number {
  const { form, key, employerSlug } = purchase;
  const exercised = printedDateIso(form.box2);
  if (sale.sold === undefined || exercised === undefined) return 0;
  const ofSale = links.filter((link) => link.sale.key === sale.key);
  const sameCompany =
    isStockOf(form.employerName, sale) ||
    ofSale.some((link) => link.purchase.employerSlug === employerSlug);
  const ownLot = ofSale.some((link) => link.purchase.key === key);
  if (!sameCompany || ownLot || !isWithin30Days(exercised, sale.sold)) return 0;
  const soldBefore = links.filter((link) => link.purchase.key === key && link.sold <= sale.sold!);
  return atLeast(0, sum(form.box6, ...soldBefore.map((link) => -link.shares)));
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
 * recorded sales make is asked again, and the line says why: a sale is missing, or
 * the amount is something else (what the employee paid into the plan). When it is
 * right, the employer figured more than the sales make (it may not know the price
 * of a sale), and only a corrected W-2 lowers line 1a.
 */
function incomeOutsideW2s(
  facts: readonly FactRow[],
  purchases: readonly EsppPurchase[],
  sales: readonly SaleFigures[],
  valueOf: ValueOf,
): { unreportedIncome: number; missing: string[]; incomeGap?: string } {
  const missing: string[] = [];
  const unreported: number[] = [];
  const gaps: string[] = [];
  const lots = sales.flatMap((sale) => sale.income);
  for (const slug of new Set(purchases.map((purchase) => purchase.employerSlug))) {
    const own = lots.filter((lot) => lot.employerSlug === slug);
    const total = sum(...own.map((lot) => lot.amount));
    const tolerance = toleranceFor(sum(...own.map((lot) => lot.shares)));
    const key = makeEsppIncomeInW2FactKey(slug);
    const inW2 = currentEsppIncome(facts, key, valueOf(key));
    if (inW2 === undefined) {
      if (total > 0) missing.push(key);
    } else if (inW2 > total + Math.max(tolerance, total * W2_EXCESS_TOLERANCE)) {
      missing.push(key);
      gaps.push(w2ExcessGap(inW2, total));
    } else if (inW2 === 0 || total - inW2 > tolerance) {
      /* A 0 says that the W-2 holds none of it, so all of it is left, however small. */
      unreported.push(total - inW2);
    }
  }
  return { unreportedIncome: sum(...unreported), missing, incomeGap: gaps[0] };
}

export function resolveEspp(facts: readonly FactRow[]): EsppResult {
  const none = { correctBases: new Map(), sharesBoughtNear: new Map(), unreportedIncome: 0 };
  const purchases = getEsppPurchases(facts);
  if (purchases.length === 0) return { ...none, incomeWaits: false, missing: [] };
  const values = new Map(facts.map((fact) => [fact.key, fact.value]));
  const valueOf: ValueOf = (key) => values.get(key);
  const onFile = salesOnFile(facts, valueOf);
  const named = namedSales(purchases, onFile, valueOf);
  if ("missing" in named) return { ...none, incomeWaits: true, missing: named.missing };

  /* A sale in a foreign currency with no rate has no amounts (incomeInDollars.ts). */
  const trades = named.lots.map((links) => links[0]!.sale.trade);
  const rateGap = trades.map(exchangeRateGap).find((gap) => gap !== undefined);
  const waitsForRate = trades.some(waitsForExchangeRate);
  const sales = named.lots
    .filter(([link]) => typeof link!.sale.trade.proceeds === "number")
    .map(figuresOf);
  const links = named.lots.flat();
  const bases = {
    correctBases: new Map(sales.map((sale) => [sale.key, sale.correctBasis])),
    sharesBoughtNear: new Map(
      [...onFile.values()].map((sale) => [
        sale.key,
        sum(...purchases.map((purchase) => boughtNear(sale, purchase, links))),
      ]),
    ),
  };
  const incomeGap = named.otherDisposition ? OTHER_DISPOSITION_GAP : rateGap;
  if (incomeGap !== undefined || waitsForRate) {
    return { ...none, ...bases, incomeGap, incomeWaits: waitsForRate, missing: [] };
  }
  const outside = incomeOutsideW2s(facts, purchases, sales, valueOf);
  const incomeWaits = outside.incomeGap === undefined && outside.missing.length > 0;
  return { ...bases, ...outside, incomeWaits };
}
