/*
 * Schedule CA (540NR) column E is the filer's share of each line. "A
 * part-year resident is taxed on all income from all sources while a resident
 * and only on income derived from California sources while a nonresident"
 * (2025 instructions, Column E). A new amount is a question, not a delta to
 * add. Compare each document: two changes can cancel on the federal return
 * without cancelling in California.
 */
import {
  BOND_PREMIUM_ELECTION_KEY,
  caCaliforniaAmountKey,
  californiaBasisKeyOf,
  isBusinessPropertySaleFactKey,
  isDividendFact,
  isInterestFact,
  isRealEstateSaleFactKey,
  isReplacedSale,
  isResavedTradeKey,
  isStatutoryEmployeeW2,
  isW2Fact,
  makeReportedBasisFactKey,
  parseTradeFact,
  type DividendFactValue,
  type InterestFactValue,
  type TaxFactRow,
  type W2FactValue,
} from "../../../facts/index.js";
import { incomeInDollars } from "../../../incomeInDollars.js";
import { numberOrBlank, sum } from "../../../money.js";

const LINES = ["1a", "2b", "3b", "7a"] as const;
type Line = (typeof LINES)[number];
type Snapshot = Map<string, TaxFactRow>;

/* The amount to compare, not a calculation of the line or its California share. */
function contribution(line: Line, facts: Snapshot, key: string): number {
  const row = facts.get(key);
  if (!row || !row.value) return 0;
  if (line === "1a" && isW2Fact(row)) {
    const wages = row.value as W2FactValue;
    return isStatutoryEmployeeW2(wages) ? 0 : sum(wages.box1);
  }
  if (line === "2b" && isInterestFact(row)) {
    const form = row.value as InterestFactValue;
    const amortizes = facts.get(BOND_PREMIUM_ELECTION_KEY)?.value === true;
    // Box 3 is subtracted in column B (Schedule CA line 2, U.S. obligations).
    return sum(form.box1, form.box10) - (amortizes ? sum(form.box11, form.box12) : 0);
  }
  if (isDividendFact(row)) {
    const form = row.value as DividendFactValue;
    if (line === "3b") return sum(form.box1a);
    if (line === "7a") return sum(form.box2a);
  }
  if (line !== "7a") return 0;
  const sale = parseTradeFact(row);
  if (!sale || isResavedTradeKey(key, facts)) return 0;
  const { trade, accountSlug, tradeId } = sale;
  const basis =
    numberOrBlank(facts.get(californiaBasisKeyOf(key))?.value) ??
    trade.costBasis ??
    facts.get(makeReportedBasisFactKey(accountSlug, tradeId))?.value;
  return sum(trade.proceeds, trade.adjustmentAmount) - sum(basis);
}

/*
 * A property disposition or its withdrawal changes the Schedule D (540NR)
 * worksheet. The sale tool records only changed sales. A reread of the paper
 * Form 1099-S is not itself a disposition.
 */
function propertySale({ key, value }: TaxFactRow): boolean {
  if (isRealEstateSaleFactKey(key)) return true;
  if (!isBusinessPropertySaleFactKey(key)) return false;
  const kind = (value as { kind?: string } | null)?.kind;
  return kind === "section_1250" || kind === "land" || isReplacedSale(value);
}

/*
 * First version of each key today vs first version at the answer. A batch of
 * statements with the answer's timestamp was already there. Comparing just
 * the two latest versions would lose a change after a second identical read.
 */
export function changedAllocations(history: readonly TaxFactRow[]): Line[] {
  const { facts } = incomeInDollars(history);
  const now: Snapshot = new Map();
  for (const row of facts) if (!now.has(row.key)) now.set(row.key, row);
  return LINES.filter((line) => {
    const answer = now.get(caCaliforniaAmountKey(line));
    const then: Snapshot = new Map();
    let later = true;
    for (const row of facts) {
      if (row === answer) later = false;
      if (later && line === "7a" && propertySale(row)) return true;
      if (later && row.createdAt !== answer?.createdAt) continue;
      if (!then.has(row.key)) then.set(row.key, row);
    }
    if (!answer) return false;
    for (const key of now.keys()) {
      if (contribution(line, now, key) !== contribution(line, then, key)) return true;
    }
    return false;
  });
}
