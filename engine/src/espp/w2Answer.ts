/*
 * A correction keeps a document's key. Keep the figures the taxpayer confirmed,
 * not a timestamp: reading the same form again writes another row too.
 */
import {
  getEsppPurchases,
  isW2FactKey,
  makeEsppIncomeInW2FactKey,
  makeEsppSalesFactKey,
  makeW2FactKey,
  readEsppSales,
  type EsppPurchase,
  type TradeFactValue,
  type W2FactValue,
} from "../facts/index.js";
import { incomeInDollars } from "../incomeInDollars.js";
import type { FactRow } from "./salesOnFile.js";

/*
 * Keep every match. The corporation on Form 3922 can be the parent of the
 * employer on the W-2. If none match, any W-2 could hold the plan income.
 */
function wagesOf(facts: readonly FactRow[], purchases: EsppPurchase[]) {
  const wages = facts.filter(
    (row) => row.category === "wages" && isW2FactKey(row.key) && row.value != null,
  );
  /* An older empty list could have missed a W-2 since taken back. */
  if (wages.length === 0) return null;
  const matches = wages.filter(({ key, value }) => {
    const { employerName, employerEin } = value as W2FactValue;
    const number = employerEin?.replace(/\D/g, "");
    const name = employerName?.trim().toUpperCase();
    return purchases.some(
      ({ employerSlug, form }) =>
        key === makeW2FactKey(employerSlug) ||
        (number && number === form.employerTin?.replace(/\D/g, "")) ||
        (name && name === form.employerName?.trim().toUpperCase()),
    );
  });
  return (matches.length ? matches : wages)
    .map(({ key, value }) => {
      const { owner, box1, box14 } = value as W2FactValue;
      return [key, owner, box1, box14?.map(({ label, amount }) => [label, amount]).sort()];
    })
    .sort();
}

/* Only purchases with sales count. Order can change on a second reading. */
function sourcesOf(facts: readonly FactRow[], key: string) {
  const values = new Map(facts.map((fact) => [fact.key, fact.value]));
  const purchases = getEsppPurchases(facts).filter(
    ({ employerSlug }) => makeEsppIncomeInW2FactKey(employerSlug) === key,
  );
  const lots = purchases.flatMap(({ key, form }) => {
    const { box1, box2, box3, box4, box5, box6, box8 } = form;
    const purchase = [key, box1, box2, box3, box4, box5, box6, box8];
    const answer = readEsppSales(values.get(makeEsppSalesFactKey(key)));
    return (answer?.sales ?? []).map(({ tradeKey, shares, splitRatio }) => {
      const trade = values.get(tradeKey) as TradeFactValue | undefined;
      return [
        purchase,
        tradeKey,
        shares,
        splitRatio ?? 1,
        trade?.dateAcquired,
        trade?.dateSold,
        trade?.quantity,
        trade?.proceeds,
        trade?.costBasis,
      ];
    });
  });
  return { lots: lots.sort(), wages: wagesOf(facts, purchases) };
}

export function bindEsppIncome(facts: readonly FactRow[], key: string, amount: number) {
  return { amount, sources: sourcesOf(incomeInDollars(facts).facts, key) };
}

/* A bare number from before the answer carried its sources needs confirmation too. */
export function currentEsppIncome(facts: readonly FactRow[], key: string, value: unknown) {
  const answer = value as Partial<ReturnType<typeof bindEsppIncome>> | null;
  if (typeof answer?.amount !== "number" || !Number.isFinite(answer.amount) || answer.amount < 0) {
    return undefined;
  }
  return JSON.stringify(answer.sources) === JSON.stringify(sourcesOf(facts, key))
    ? answer.amount
    : undefined;
}
