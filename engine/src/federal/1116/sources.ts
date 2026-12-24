/*
 * The foreign tax sources: one entry for each payer that reports foreign tax or
 * foreign-source income. Form 1116 and the election to claim the credit without
 * it read only this list. It holds Form 1099-DIV box 7, Form 1099-INT box 6,
 * the stated foreign taxes, the foreign taxes a trust K-1 reports (read
 * through the K-1 routes by item type, passThrough/routes.ts), those on a
 * partner's or an S corporation shareholder's Schedule K-3 (k3Sources.ts), and
 * a PFIC's foreign tax under the general rules (Form 8621).
 */

import {
  foreignIncomeStatementOf,
  getPficFundFacts,
  getStatedForeignTaxFacts,
  makeForeignIncomeStatementKey,
  parseDividendFact,
  parseInterestFact,
  type ForeignIncomeCategory,
  type ForeignIncomeKind,
} from "../../facts/index.js";
import type { TaxFactRow } from "../../facts/rows.js";
import { foreignAccountStatementOf } from "../../incomeInDollars.js";
import { sum } from "../../money.js";
import { form8621Fund } from "../8621/fund.js";
import type { PassThroughEntity } from "../passThrough/items.js";
import { receivedAmounts, type Receipt } from "../passThrough/receipts.js";
import { isSection901jCountry } from "./countries.js";

export type { ForeignIncomeCategory, ForeignIncomeKind };

export interface ForeignTaxSource {
  /* The fact the entry comes from. */
  factKey: string;
  payer: string;
  /* Form 1116 line i; undefined when no document or answer names one. */
  country: string | undefined;
  category: ForeignIncomeCategory;
  incomeKind: ForeignIncomeKind;
  /* Foreign-source gross income in U.S. dollars; undefined while it is not stated. */
  grossIncome: number | undefined;
  /* The parts of grossIncome that are qualified dividends and capital gain distributions. */
  qualifiedDividends?: number;
  capitalGainDistributions?: number;
  /*
   * Worksheet A (worksheetA.ts): the part of capitalGainDistributions that
   * line 1a takes after the U.S. capital loss adjustment; absent: all of it.
   */
  capitalGainShare?: number;
  /* Foreign tax paid, in U.S. dollars. */
  foreignTaxPaid: number;
  /*
   * Reported on a qualified payee statement (1099-DIV, 1099-INT, Schedule K-1
   * (Form 1041), Schedule K-3), the election's test
   * (irs-1116-inst-2025::sec::publications-see-pub-514-foreign-tax-credit-for::b01).
   * A foreign account's own statement is not one (payeeStatementFields).
   */
  onPayeeStatement: boolean;
  /* The answer that states grossIncome, when it is missing (Cade asks for it). */
  grossIncomeKey?: string;
  /* The types of income line 1a names, for a Schedule K-3 row: its tax has one incomeKind, its income may have two. */
  incomeTypes?: string[];
  /* Line 2: a stated tax's expenses, or the deductions on Schedule K-3. */
  definitelyRelatedExpenses?: number;
  /* Line 4b above $5,000 of foreign income: this income's part of a partnership's interest expense (k3Sources.ts). */
  interestExpense?: number;
  /* The same part of the partnership's investment interest, before Form 4952 limits it. */
  investmentInterest?: number;
  /* A stated tax only: the income type, Part II (l) and (m)–(p), line 1b. */
  description?: string;
  datePaid?: string;
  foreignTaxInForeignCurrency?: number;
  alternativeBasisSourcing?: boolean;
}

type FactRow = { key: string; value: unknown; category: string };

const positive = (amount: number | undefined) => typeof amount === "number" && amount > 0;

/*
 * A RIC (a mutual fund) leaves 1099-DIV box 8 blank: "RICs ... Do not complete
 * box 8" (irs-1099div-inst-2025::sec::box-8-foreign-country-or-u-s-possession::b01).
 * Its income goes in one column with "RIC" on line i
 * (irs-1116-inst-2025::sec::specific-instructions::b02).
 */
export const RIC_COUNTRY = "RIC";

/*
 * A payee statement's income is passive (interest, dividends,
 * irs-pub-514-2025::sec::passive-category-income::b01), unless its country is
 * on the section 901(j) list: that income "is a separate category of foreign
 * income ... check box e" (irs-pub-514-2025::sec::taxes-for-which-you-can-only-take-an::b03),
 * so the election, which needs all of it passive, does not apply.
 */
export const categoryOf = (country: string | undefined): ForeignIncomeCategory =>
  isSection901jCountry(country) ? "section_901j" : "passive";

/* Column (l) for a foreign account's tax: its one date, else "Various", as partI.ts prints a row of several. */
const datePaidOf = (dates: readonly string[]): string | undefined =>
  dates.length === 0 ? undefined : new Set(dates).size === 1 ? dates[0] : "Various";

/*
 * A 1099 is a payee statement: one "required to be furnished" under the
 * information return sections (26 U.S.C. 904(j)(3)(C), 6724(d)(2)), such as
 * "Form 1099-DIV, Form 1099-INT ... or similar substitute statements"
 * (irs-1116-inst-2025::sec::publications-see-pub-514-foreign-tax-credit-for::b02).
 * A foreign account's own statement, which the fact records in the account's
 * currency (a 1099 prints U.S. dollars), is not: the election does not apply,
 * and Part II takes the tax in that currency with its dates
 * (irs-1116-inst-2025::sec::part-ii-foreign-taxes-paid-or::b01).
 */
function payeeStatementFields(
  value: unknown,
): Pick<ForeignTaxSource, "onPayeeStatement" | "datePaid" | "foreignTaxInForeignCurrency"> {
  const account = foreignAccountStatementOf(value);
  if (account === undefined) return { onPayeeStatement: true };
  return {
    onPayeeStatement: false,
    datePaid: datePaidOf(account.foreignTaxDates),
    foreignTaxInForeignCurrency: account.foreignTax,
  };
}

/*
 * A payer with no foreign tax is still a source when its income is foreign:
 * the foreign income statement says so, or the fact is a foreign account's own
 * statement. Part I takes the category's gross foreign-source income, and the
 * election needs "All the income" on a qualified payee statement
 * (irs-1116-inst-2025::sec::publications-see-pub-514-foreign-tax-credit-for::b01;
 * 26 U.S.C. 904(j)(2)(A)); Form 1116 asks for the account's foreign income.
 */
const foreignIncomeWithoutTax = (value: unknown, statement: unknown): boolean =>
  statement !== undefined || foreignAccountStatementOf(value) !== undefined;

/*
 * 1099-DIV: box 7 is the tax (irs-1099div-inst-2025::sec::box-7-foreign-tax-paid::b01).
 * The 1099-DIV fact does not hold box 8 (Cade's ingest tool does not read it):
 * the foreign income statement states a payer's country, and a payer with none
 * stated is a RIC.
 */
function dividendSources(facts: ReadonlyArray<FactRow>): ForeignTaxSource[] {
  return parsedRows(facts, parseDividendFact).flatMap(({ sourceFact, dividends }) => {
    const factKey = sourceFact.key;
    const statement = foreignIncomeStatementOf(facts, factKey);
    if (!positive(dividends.box7) && !foreignIncomeWithoutTax(sourceFact.value, statement)) {
      return [];
    }
    return [
      {
        factKey,
        payer: dividends.payerName,
        country: statement?.country ?? RIC_COUNTRY,
        category: categoryOf(statement?.country),
        incomeKind: "dividends",
        grossIncome: statement?.grossIncome,
        qualifiedDividends: statement?.qualifiedDividends,
        capitalGainDistributions: statement?.capitalGainDistributions,
        foreignTaxPaid: dividends.box7 ?? 0,
        ...payeeStatementFields(sourceFact.value),
        grossIncomeKey: statement ? undefined : makeForeignIncomeStatementKey(factKey),
      },
    ];
  });
}

/*
 * 1099-INT: box 6 is the tax (irs-1099int-inst-2025::sec::box-6-foreign-tax-paid::b01),
 * box 7 the country (box-7-foreign-country-or-u-s-territory::b01).
 */
function interestSources(facts: ReadonlyArray<FactRow>): ForeignTaxSource[] {
  return parsedRows(facts, parseInterestFact).flatMap(({ sourceFact, interest }) => {
    const factKey = sourceFact.key;
    const statement = foreignIncomeStatementOf(facts, factKey);
    if (!positive(interest.box6) && !foreignIncomeWithoutTax(sourceFact.value, statement)) {
      return [];
    }
    return [
      {
        factKey,
        payer: interest.payerName,
        country: statement?.country ?? interest.box7,
        category: categoryOf(statement?.country ?? interest.box7),
        incomeKind: "interest",
        grossIncome: statement?.grossIncome,
        foreignTaxPaid: interest.box6 ?? 0,
        ...payeeStatementFields(sourceFact.value),
        grossIncomeKey: statement ? undefined : makeForeignIncomeStatementKey(factKey),
      },
    ];
  });
}

function statedSources(facts: ReadonlyArray<FactRow>): ForeignTaxSource[] {
  return getStatedForeignTaxFacts(facts).map(({ key, value }) => ({
    factKey: key,
    payer: value.payer,
    country: value.country,
    category: value.category,
    incomeKind: value.incomeKind,
    grossIncome: value.grossIncome,
    foreignTaxPaid: value.foreignTaxPaid,
    onPayeeStatement: false,
    description: value.description,
    definitelyRelatedExpenses: value.definitelyRelatedExpenses,
    datePaid: value.datePaid,
    foreignTaxInForeignCurrency: value.foreignTaxInForeignCurrency,
    alternativeBasisSourcing: value.alternativeBasisSourcing,
  }));
}

/* The resolver sees plain rows; the 1099 parsers read only their category, key and value. */
function parsedRows<T>(facts: ReadonlyArray<FactRow>, parse: (row: TaxFactRow) => T | null): T[] {
  return facts
    .map((row) => parse(row as TaxFactRow))
    .filter((parsed): parsed is T => parsed !== null);
}

/*
 * A trust K-1 (Form 1041) is a qualified payee statement
 * (irs-1116-inst-2025::sec::publications-see-pub-514-foreign-tax-credit-for::b02):
 * the beneficiary's share of the trust's foreign taxes
 * (irs-pub-514-2025::sec::you-must-have-paid-or-accrued-the::b03). A trust's
 * interest and dividends are passive category income
 * (irs-pub-514-2025::sec::passive-category-income::b01). The trustee's statement
 * (the K-1 fact's foreignIncome) gives the income; without it Form 1116 waits
 * on the K-1 fact, and Part II prints the tax under dividends until then.
 */
function trustSource(entity: PassThroughEntity, foreignTaxPaid: number): ForeignTaxSource {
  const statement = entity.k1.form === "1041" ? entity.k1.foreignIncome : undefined;
  return {
    factKey: entity.key,
    payer: entity.name,
    country: statement?.country,
    category: categoryOf(statement?.country),
    incomeKind: statement?.incomeKind ?? "dividends",
    grossIncome: statement?.grossIncome,
    qualifiedDividends: statement?.qualifiedDividends,
    foreignTaxPaid,
    onPayeeStatement: true,
    grossIncomeKey: statement ? undefined : entity.key,
  };
}

/*
 * What the K-1s add to the list (the schedule_3_line_1 route). gap names a K-1
 * whose taxes the engine cannot read (a limit stopped it, or its Schedule K-3
 * has more than the engine takes); waiting is true while a K-1 waits on an
 * answer, so its taxes are not known yet; waitsOn lists the answers a Schedule
 * K-3 waits on.
 */
export interface K1ForeignTax {
  sources: ForeignTaxSource[];
  gap?: string;
  waiting: boolean;
  waitsOn?: string[];
}

/* One source for each trust K-1 with foreign taxes. */
export function trustForeignTax(receipt: Receipt): K1ForeignTax {
  if (receipt.kind === "unsupported") return { sources: [], gap: receipt.reason, waiting: false };
  if (receipt.kind === "waiting") return { sources: [], waiting: true };
  const byEntity = new Map<string, { entity: PassThroughEntity; taxes: number[] }>();
  for (const { entity, item } of receivedAmounts(receipt)) {
    const entry = byEntity.get(entity.key) ?? { entity, taxes: [] };
    entry.taxes.push(item.amount ?? 0);
    byEntity.set(entity.key, entry);
  }
  const sources = [...byEntity.values()].map(({ entity, taxes }) =>
    trustSource(entity, sum(...taxes)),
  );
  return { sources, waiting: false };
}

/*
 * Every source on the return, in fact order: 1099-DIV, then 1099-INT, then the
 * stated taxes, then the K-1s.
 */
export function foreignTaxSources(
  facts: ReadonlyArray<FactRow>,
  k1: K1ForeignTax = { sources: [], waiting: false },
): ForeignTaxSource[] {
  return [
    ...dividendSources(facts),
    ...interestSources(facts),
    ...statedSources(facts),
    ...pficSources(facts),
    ...k1.sources,
  ];
}

/*
 * A PFIC's foreign tax that "the general rules of the foreign tax credit" take
 * (irs-8621-inst-2025::sec::line-16d::b01): the tax on the nonexcess
 * distributions and on the excess distribution parts allocated to 2025 and
 * pre-PFIC years. Its income is those distributions, passive category
 * dividends (irs-pub-514-2025::sec::passive-category-income::b01). No payee
 * statement shows it, so the election without Form 1116 does not apply, with
 * or without a tax on it (law audit 1116-F2): the election needs all foreign
 * income on a payee statement.
 */
function pficSources(facts: ReadonlyArray<FactRow>): ForeignTaxSource[] {
  return getPficFundFacts(facts)
    .map(form8621Fund)
    .filter(
      (fund) =>
        fund.gap === undefined &&
        (fund.results.foreignTaxUsd > 0 || fund.results.foreignIncomeUsd > 0),
    )
    .map((fund) => {
      // Column (l): the date the tax was paid; "Various" for more than one, as galad states it.
      const dates = (fund.fact.section1291?.distributions ?? []).map((each) => each.date);
      const [year, month, day] = (dates[0] ?? "").split("-");
      return {
        factKey: fund.key,
        payer: fund.fact.fundName,
        country: fund.fact.country,
        category: "passive",
        incomeKind: "dividends",
        grossIncome: fund.results.foreignIncomeUsd,
        foreignTaxPaid: fund.results.foreignTaxUsd,
        onPayeeStatement: false,
        description: "PFIC distributions",
        datePaid: dates.length === 1 ? `${month}/${day}/${year}` : "Various",
        foreignTaxInForeignCurrency: fund.results.foreignTax,
      };
    });
}
