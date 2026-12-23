/*
 * The boxes whose title does not say what an amount is (README.md, layer 3):
 * "attach a statement to tell you what kind of portfolio income is reported"
 * (irs-1065k1-inst-2025::sec::box-11-other-income-loss::b01), and "The
 * partnership will give you a description and the amount of your share for each
 * of these items" (::box-13-other-deductions::b18). The K-1 fact has one entry
 * for each line of the statement, with the `kind` the statement gives it
 * (K1_BOX_KINDS); this file turns the kind into an item type.
 *
 * Without a kind nobody has read the statement, so the K-1 waits (openFacts.ts).
 * A kind this file does not place for the box is a gap that names the item, as
 * "other" is: a rental amount in box 11, a tax in box 13, a loss of ordinary
 * portfolio income (no text gives it a line).
 */

import type { K1BoxKind, K1Form } from "../../facts/kinds/scheduleK1.js";
import { isPartnershipK1Form } from "../../facts/kinds/scheduleK1.js";
import type { ItemType } from "./itemTypes.js";

/*
 * What a positive amount of the box means: income and gains, deductions, or
 * either ("Any other information you may need to file your return",
 * irs-1065k1-inst-2025::sec::part-xiii::b11), where the kind decides.
 */
type Side = "income" | "deduction" | "either";

const PARTNERSHIP: Readonly<Record<string, Side>> = {
  // box-11-other-income-loss::b01 (A), ::b13 (ZZ), after "irs-1065k1-inst-2025::sec::"
  "11 A": "income",
  "11 ZZ": "income",
  // box-13-other-deductions::b11 (L), ::b19 (ZZ)
  "13 L": "deduction",
  "13 ZZ": "deduction",
  // part-xiii::b05 (AK), ::b11 (ZZ)
  "20 AK": "either",
  "20 ZZ": "either",
};

const S_CORPORATION: Readonly<Record<string, Side>> = {
  // box-10-other-income-loss::b01 (A), ::b10 (ZZ), after "irs-1120sk1-inst-2025::sec::"
  "10 A": "income",
  "10 ZZ": "income",
  // box-12-other-deductions::b11 (L), ::b15 (ZZ)
  "12 L": "deduction",
  "12 ZZ": "deduction",
  // box-17-other-information::b21
  "17 ZZ": "either",
};

const TRUST: Readonly<Record<string, Side>> = {
  // irs-1041k1-inst-2025::sec::box-14-other-information::b08: "any additional information you may need"; only "information" is placed
  "14 ZZ": "either",
};

/* The item type of each kind that is income or a gain, signed. */
const INCOME_KINDS: Partial<Record<K1BoxKind, ItemType>> = {
  // irs-1065k1-inst-2025::sec::part-xiii::b05, ::passive-activity-limitations::b03 item 5; decision passThrough-5
  trading: "trading_income",
  // irs-1040-inst-2025::sec::line-8z::b01: "any taxable income not reported elsewhere"
  ordinary_portfolio: "other_portfolio_income",
  // irs-1065k1-inst-2025::sec::box-8-net-short-term-capital-gain-loss::b01, ::box-9a-net-long-term-capital-gain-loss::b01
  short_term_gain: "net_short_term_capital_gain",
  long_term_gain: "net_long_term_capital_gain",
  // irs-1065k1-inst-2025::sec::box-11-other-income-loss::b02
  section_1256: "section_1256_gain",
  // The same activity as box 1: its line, its participation and its limits.
  business: "ordinary_business_income",
};

/* The item type of each kind that is a deduction, a positive amount. */
const DEDUCTION_KINDS: Partial<Record<K1BoxKind, ItemType>> = {
  // irs-1065k1-inst-2025::sec::box-13-other-deductions::b08
  investment_interest: "investment_interest_expense",
  // irs-1040sa-inst-2025::sec::other-itemized-deductions-2::b01
  listed_itemized: "listed_itemized_deduction",
  // irs-1065k1-inst-2025::sec::box-13-other-deductions::b18
  not_deductible: "nondeductible_portfolio_deduction",
};

/* The kinds that a deduction box holds as an expense of income reported on Schedule E: the item is a loss. */
const EXPENSE_OF_INCOME: ReadonlyArray<K1BoxKind> = ["trading", "business"];

function sideOf(form: K1Form, box: string, code: string | undefined): Side | undefined {
  const table = isPartnershipK1Form(form) ? PARTNERSHIP : form === "1120-S" ? S_CORPORATION : TRUST;
  return table[`${box} ${code ?? ""}`];
}

/* One entry of such a box, as an item carries it. */
interface StatementEntry {
  box: string;
  code?: string;
  kind?: K1BoxKind;
  amount?: number;
}

/* The box needs its statement's kind, and the K-1 fact does not have it. */
export function kindMissing(form: K1Form, entry: StatementEntry & { fromPriorYear?: boolean }) {
  return (
    entry.kind === undefined &&
    entry.fromPriorYear !== true &&
    sideOf(form, entry.box, entry.code) !== undefined
  );
}

/* The type of a kind this file places nowhere: it has no route, so the K-1 is a gap that names the item. */
const UNPLACED: Readonly<Record<Side, ItemType>> = {
  income: "other_income",
  deduction: "other_deduction",
  either: "other_information",
};

/*
 * The item type, and the signed amount, that the statement's kind gives the
 * entry; undefined for a box that is not one of these, which keeps its table's type.
 */
export function statementItem(
  form: K1Form,
  entry: StatementEntry,
): { type: ItemType; amount?: number } | undefined {
  const side = sideOf(form, entry.box, entry.code);
  if (side === undefined) return undefined;
  const { kind, amount } = entry;
  const unplaced = { type: UNPLACED[side], amount };
  if (kind === undefined) return unplaced;
  if (kind === "information") return { type: "information_only", amount };
  if (form === "1041") return unplaced;
  const deduction = DEDUCTION_KINDS[kind];
  if (deduction !== undefined) {
    const placed = side !== "income" && (amount ?? 0) >= 0;
    return placed ? { type: deduction, amount } : unplaced;
  }
  const income = INCOME_KINDS[kind];
  if (income === undefined) return unplaced;
  if (side === "deduction") {
    if (!EXPENSE_OF_INCOME.includes(kind)) return unplaced;
    return { type: income, amount: amount === undefined ? undefined : -amount };
  }
  const ordinaryLoss = kind === "ordinary_portfolio" && (amount ?? 0) < 0;
  return ordinaryLoss ? unplaced : { type: income, amount };
}
