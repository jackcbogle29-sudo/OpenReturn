/*
 * MANUAL EDIT: written by hand; the generator cannot bind payer lists row by row.
 * Row amounts are whole dollars (IRS: "if you round, round all amounts"). With
 * more payers than rows, several payers share a row (sharedRows).
 */

import { defineForm, type BindingFn, type FormAccessor } from "../../defineForm.js";
import {
  atLeast,
  formatDollars,
  formatWithCents,
  numberOrBlank,
  roundDollars,
  sum,
} from "../../money.js";
import { unsupported, type Unsupported } from "../../types.js";
import { withForm8814 } from "../8814/totals.js";
import type { Receipt } from "../passThrough/receipts.js";
import type { PayerAmount, ScheduleBFilingInfo, ScheduleBRounding } from "./filingInfo.js";
import { savingsBondExclusionWaits, taxableInterestGap } from "./interestLines.js";
import type { ScheduleB } from "./types.js";

type Fn = (f: FormAccessor<ScheduleB>, info: ScheduleBFilingInfo) => unknown;
type Bindings = Partial<{ [K in keyof ScheduleB]: BindingFn<ScheduleB, ScheduleBFilingInfo, K> }>;

const INTEREST_ROWS = 14;
const DIVIDEND_ROWS = 15;

/* The characters that fit a payer box (331 points wide) at 6 points; the renderer shrinks a longer text further. */
const ROW_CHARACTERS = 99;

export const MORE_PAYERS_GAP =
  "Schedule B has more payers than its rows hold, and the rest go on separate statements in the same format (irs-1040sb-inst-2025::sec::general-instructions::b02), which the engine does not print. The totals count every payer.";

/* A row as it prints: whole dollars, or the row's gap. */
interface PrintedRow {
  payerName: string | Unsupported;
  amount: number | Unsupported | undefined;
}

const printed = (payer: PayerAmount): PrintedRow => ({
  payerName: payer.payerName,
  amount: payer.gap !== undefined ? unsupported(payer.gap) : roundDollars(payer.amount),
});

/*
 * Each payer's name with the amount paid, and their total. The amounts keep
 * their cents: "include cents when adding the amounts and round off only the
 * total" (irs-1040-inst-2025::sec::rounding-off-to-whole::b01). So the row's
 * amount is the sum of what it lists, rounded as the subtotal is. With
 * "sum_rounded_rows" both round each payer first.
 */
function sharedRow(payers: PayerAmount[], rounding: ScheduleBRounding | undefined): PrintedRow {
  const format = rounding === "sum_rounded_rows" ? formatDollars : formatWithCents;
  const names = payers.map(({ payerName, amount }) =>
    amount === undefined ? payerName : `${payerName} $${format(amount)}`,
  );
  const text = names.join("; ");
  return {
    payerName: text.length > ROW_CHARACTERS ? unsupported(MORE_PAYERS_GAP) : text,
    amount: payerTotal(payers, rounding),
  };
}

/*
 * Two payers at $100.50 and $200.50 would print $101 + $201 above a $301
 * subtotal. List those payers together with their cents instead. Join the
 * shortest run that fits and brings the rows closer to the subtotal. If no
 * such run fits, keep the names and let the rounded rows differ from the
 * subtotal, which is still rounded only once.
 */
function balanceRows(groups: PayerAmount[][]) {
  const dollars = (group: PayerAmount[]) =>
    roundDollars(sum(...group.map((payer) => payer.amount)));
  const listed = (rows: PayerAmount[][]) => sum(...rows.map(dollars));
  const target = dollars(groups.flat());
  let difference = target - listed(groups);
  for (let width = 2; width <= groups.length && difference !== 0; width++) {
    for (let start = 0; start + width <= groups.length; start++) {
      const run = groups.slice(start, start + width);
      const joined = run.flat();
      const change = dollars(joined) - listed(run);
      if (change * difference <= 0) continue;
      if (typeof sharedRow(joined, "round_total").payerName !== "string") continue;
      groups.splice(start, width, joined);
      difference -= change;
      width = 1;
      break;
    }
  }
}

/*
 * One payer to a row while they fit and add up. Else the last rows hold one more payer
 * than the first ones: "You can list more than one payer on each entry space
 * for lines 1 and 5, but be sure to clearly show the amount paid next to each
 * payer's name. Add the separate amounts paid by the payers listed on an entry
 * space and enter the total in the “Amount” column"
 * (irs-1040sb-inst-2025::sec::general-instructions::b01).
 */
function sharedRows(
  payers: PayerAmount[],
  rows: number,
  rounding: ScheduleBRounding | undefined,
): PrintedRow[] {
  if (!payers.some((payer) => payer.fromOid)) return payers.map(printed);
  if (payers.length <= rows) rows = payers.length;
  const fuller = payers.length % rows;
  const each = (payers.length - fuller) / rows;
  const startOf = (row: number) => row * each + atLeast(0, row - (rows - fuller));
  const groups = Array.from({ length: rows }, (_, row) =>
    payers.slice(startOf(row), startOf(row + 1)),
  );
  if (
    rounding !== "sum_rounded_rows" &&
    payers.every((payer) => payer.amount !== undefined && payer.gap === undefined)
  )
    balanceRows(groups);
  return groups.map((group) =>
    group.length === 1 ? printed(group[0]) : sharedRow(group, rounding),
  );
}

/* An adjustment prints with no sign: "Subtract this amount from the subtotal". */
const printedBelowSubtotal = (payer: PayerAmount): PrintedRow =>
  printed({ ...payer, amount: payer.amount === undefined ? undefined : Math.abs(payer.amount) });

function payerRows(
  line: string,
  rows: number,
  printedRows: (info: ScheduleBFilingInfo) => PrintedRow[] | undefined,
): Record<string, Fn> {
  const out: Record<string, Fn> = {};
  for (let rowNumber = 1; rowNumber <= rows; rowNumber++) {
    out[`0.line.${line}_payer_name_${rowNumber}`] = (_, info) =>
      printedRows(info)?.[rowNumber - 1]?.payerName;
    out[`0.line.${line}_amount_${rowNumber}`] = (_, info) =>
      printedRows(info)?.[rowNumber - 1]?.amount;
  }
  return out;
}

/*
 * MANUAL EDIT: line 1 with an OID or ABP Adjustment: "Under your last entry on line 1,
 * put a subtotal of all interest listed on line 1. Below this subtotal, enter"
 * the adjustment (irs-1040sb-inst-2025::sec::line-1::b02, b04). The subtotal
 * is line 2 before the adjustment, rounded the same way.
 */
function interestRows(info: ScheduleBFilingInfo): PrintedRow[] | undefined {
  const payers = info.interestPayers;
  if (!payers) return undefined;
  const listed = payers.filter((payer) => payer.belowSubtotal !== true);
  const adjustments = payers.filter((payer) => payer.belowSubtotal === true);
  if (adjustments.length === 0) return sharedRows(listed, INTEREST_ROWS, info.rounding);
  const subtotal = withPassThrough(info.passThroughInterest, () =>
    payerTotal(listed, info.rounding),
  );
  // The subtotal and each adjustment keep a row of their own.
  return [
    ...sharedRows(listed, INTEREST_ROWS - 1 - adjustments.length, info.rounding),
    { payerName: "Subtotal", amount: subtotal },
    ...adjustments.map(printedBelowSubtotal),
  ];
}

function payerTotal(
  payers: PayerAmount[] | undefined,
  rounding: ScheduleBRounding | undefined,
): number | Unsupported | undefined {
  if (!payers || payers.length === 0) return undefined;
  const gap = payers.find((payer) => payer.gap !== undefined)?.gap;
  if (gap !== undefined) return unsupported(gap);
  // A row that waits for its exchange rate leaves the total waiting.
  if (payers.some((payer) => payer.amount === undefined)) return undefined;
  if (rounding === "sum_rounded_rows")
    return sum(...payers.map((payer) => roundDollars(payer.amount)));
  return roundDollars(sum(...payers.map((payer) => payer.amount)));
}

/* The total, unless a K-1 row is not known: blank while it waits, its gap when unsupported. */
function withPassThrough(
  receipt: Receipt | undefined,
  total: () => number | Unsupported | undefined,
): number | Unsupported | undefined {
  if (receipt?.kind === "unsupported") return unsupported(receipt.reason);
  if (receipt?.kind === "waiting") return undefined;
  return total();
}

function yesNo(answer: (info: ScheduleBFilingInfo) => boolean | undefined, yes: boolean): Fn {
  return (_, info) => (answer(info) === yes ? true : undefined);
}

const FINCEN_GAP =
  "FinCEN Form 114 is required when the foreign accounts together are worth more than $10,000 at any time; the engine knows it only when one recorded account alone is worth more.";

const COUNTRIES_GAP =
  "A foreign financial account on the return has no country recorded (no address of an institution, entity or issuer), so the list of countries would leave one out.";

/* Question 2 is Yes from the account facts (resolveInfo.ts foreignAccountFactsOf). */
const fincenYes = (info: ScheduleBFilingInfo) =>
  info.hasForeignFinancialAccount === true && info.foreignAccountFacts?.overFincenLimit === true;

/* A Part VI asset does not say yet whether it is a financial account (missingInputs lists it). */
const waitsForAnswer = (info: ScheduleBFilingInfo) =>
  (info.foreignAccountFacts?.unansweredAssetKeys.length ?? 0) > 0;

/*
 * MANUAL EDIT: line 7a question 2 and line 7b
 * (irs-1040sb-inst-2025::sec::line-7a-question-2-see-fincen-form-114-and-its::b01, line-7b::b01):
 * Yes, and the accounts' countries, when one recorded account alone is worth
 * more than $10,000; blank after a No to question 1. A Part VI asset with no
 * answer whether it is a financial account may change both, so they wait for
 * it (line-7a-question-1-check-the-yes-box-if-at-any-time::b01, "shares in a
 * mutual fund or similar pooled fund"). Otherwise the engine cannot tell:
 * unsupported. Line 7b row 1 takes the first country, row 2 the others.
 */
function fincenBindings(): Record<string, Fn> {
  // "If 'Yes,' are you required to file FinCEN Form 114": blank after a No.
  const settled =
    (value: (info: ScheduleBFilingInfo) => unknown): Fn =>
    (_, info) => {
      if (info.hasForeignFinancialAccount === false) return undefined;
      if (fincenYes(info)) return value(info);
      return waitsForAnswer(info) ? undefined : unsupported(FINCEN_GAP);
    };
  const countries = (info: ScheduleBFilingInfo) => info.foreignAccountFacts?.countries ?? [];
  const listed = (row: (list: string[]) => string | undefined) =>
    settled((info) => {
      if (waitsForAnswer(info)) return undefined;
      if (info.foreignAccountFacts?.countriesIncomplete === true) return unsupported(COUNTRIES_GAP);
      return row(countries(info));
    });
  return {
    "0.line.7a_fincen_114_required_yes": settled(() => true),
    "0.line.7a_fincen_114_required_no": settled(() => undefined),
    "0.line.7b_foreign_country_1": listed((list) => list[0]),
    "0.line.7b_foreign_country_2": listed((list) =>
      list.length > 1 ? list.slice(1).join(", ") : undefined,
    ),
  };
}

export function register(): void {
  const bindings: Record<string, Fn> = {
    "0.header.taxpayer_name": (_, info) =>
      info.taxpayerFirstName && info.taxpayerLastName
        ? `${info.taxpayerFirstName} ${info.taxpayerLastName}`
        : undefined,
    "0.header.ssn": (_, info) => info.taxpayerSSN,
    ...payerRows("1", INTEREST_ROWS, interestRows),
    // MANUAL EDIT: a K-1 whose interest is not known yet leaves the total waiting, or shows its gap.
    "0.line.2_total_interest": (_, info) =>
      withPassThrough(info.passThroughInterest, () =>
        payerTotal(info.interestPayers, info.rounding),
      ),
    /*
     * MANUAL EDIT: line 3 is Form 8815 line 14 (irs-8815-form-2025::sec::face-page-1::b03);
     * blank when Form 8815 does not file, or stops before line 14.
     */
    "0.line.3_excludable_savings_bond_interest": (form, info) => {
      if (info.mustFile?.["form-8815"]?.value !== true) return undefined;
      if (info.savingsBondExclusionGap) return unsupported(info.savingsBondExclusionGap);
      return numberOrBlank(form["form-8815.0.line.14_excludable_bond_interest"]);
    },
    // MANUAL EDIT: a gap on line 2 or line 3 is line 4's gap, never line 2 alone (interestLines.ts).
    "0.line.4_taxable_interest": (form, info) => {
      const gap = taxableInterestGap(info);
      if (gap !== undefined) return unsupported(gap);
      // A line 3 that waits is not 0: line 4 waits with it.
      if (savingsBondExclusionWaits(form, info)) return undefined;
      const total = form["0.line.2_total_interest"];
      return typeof total === "number"
        ? total - (form["0.line.3_excludable_savings_bond_interest"] ?? 0)
        : undefined;
    },
    ...payerRows("5", DIVIDEND_ROWS, (info) => info.dividendPayers?.map(printed)),
    /*
     * MANUAL EDIT: line 5 lists each Form 8814 line 9; the total waits with Form 8814 (::line-9::b01).
     * It lists each PFIC's dividends too: a fund the engine cannot figure is a gap here.
     */
    "0.line.6_total_ordinary_dividends": (_, info) =>
      info.form8621Totals?.gap !== undefined
        ? unsupported(info.form8621Totals.gap)
        : withPassThrough(info.passThroughDividends, () => {
            const own = payerTotal(info.dividendPayers, info.rounding);
            return typeof own === "object" ? own : withForm8814(info.form8814Totals, own, () => 0);
          }),
    "0.line.7a_foreign_account_yes": yesNo((info) => info.hasForeignFinancialAccount, true),
    "0.line.7a_foreign_account_no": yesNo((info) => info.hasForeignFinancialAccount, false),
    "0.line.8_foreign_trust_yes": yesNo((info) => info.hasForeignTrust, true),
    "0.line.8_foreign_trust_no": yesNo((info) => info.hasForeignTrust, false),
    ...fincenBindings(),
  };
  defineForm<ScheduleB, ScheduleBFilingInfo>("schedule-b", {
    bindings: bindings as Bindings,
  });
}
