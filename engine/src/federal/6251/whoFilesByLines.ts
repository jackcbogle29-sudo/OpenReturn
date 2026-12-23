/*
 * Form 6251's `filesWhenItsLines` (spec.ts; the mechanism is filesWhenItsLines.ts
 * at the engine's root). Who must file
 * (irs-6251-inst-2025::sec::who-must-file::b01): statement 1, "Form 6251, line 7,
 * is greater than line 10", and statement 4, "The total of Form 6251, lines 2c
 * through 3, is negative and line 7 would be greater than line 10 if you didn't
 * take into account lines 2c through 3". The tax is "the excess (if any) of ...
 * the tentative minimum tax ... over ... the regular tax"
 * (usc-26-2025::sec::s55::a), so a return can owe it with no other reason to
 * file. Statements 2 and 3 (the credit forms) are the resolver's.
 *
 * Statement 4 refigures lines 4, 6 and 7 with the bindings' own functions on the
 * form's lines with lines 2c through 3 as 0, so its arithmetic is the form's.
 * Line 10 reads Form 1040 line 16 and Schedule 2 line 1z, not line 17, so
 * filing the form changes neither line.
 */

import type { FormAccessor } from "../../defineForm.js";
import type { LineLookup, LinesVerdict } from "../../filesWhenItsLines.js";
import { numberOrBlank, sum } from "../../money.js";
import type { DerivationResult } from "../../types.js";
import { line2d, line2k, line2l, line2m, line2n, partILines, type AmtInfo } from "./adjustments.js";
import { line4, line6, line7 } from "./bindings.js";
import type { Form6251 } from "./types.js";

const FORM_ID = "form-6251";
const fullId = (fieldId: string): string =>
  fieldId.startsWith("form-") || fieldId.startsWith("schedule-")
    ? fieldId
    : `${FORM_ID}.${fieldId}`;
const LINE_4 = fullId("0.line.4_alternative_minimum_taxable_income");
const LINE_6 = fullId("0.line.6_amti_less_exemption");
const LINE_7 = fullId("0.line.7_tax_on_line_6");
const LINE_10 = fullId("0.line.10_regular_tax_less_credits");
const BEFORE_LINE_2C = new Set(
  [
    "0.line.1b_taxable_income_start",
    "0.line.2a_taxes_or_standard_deduction",
    "0.line.2b_tax_refund",
  ].map(fullId),
);
const LINES_2C_TO_3 = partILines()
  .map(fullId)
  .filter((fieldId) => !BEFORE_LINE_2C.has(fieldId));

/* A line's amount; "gap" for an engine gap; undefined while it waits or is blank. */
type Amount = number | "gap" | undefined;

function amountOf(result: DerivationResult<unknown> | undefined): Amount {
  if (result === undefined) return undefined;
  if (result.ok) return numberOrBlank(result.value);
  return result.unsupported === true ? "gap" : undefined;
}

/* A binding's own result as an amount: a number, a gap, or blank. */
const bindingAmount = (value: unknown): Amount =>
  typeof value === "object" && value !== null ? "gap" : numberOrBlank(value);

/* The lines as the bindings read them (short or full ids), with some lines replaced. */
function viewOf(lines: LineLookup, replaced: Record<string, number>): FormAccessor<Form6251> {
  const view = new Proxy(
    {},
    {
      get(_target, key) {
        if (typeof key !== "string") return undefined;
        const fieldId = fullId(key);
        if (Object.hasOwn(replaced, fieldId)) return replaced[fieldId];
        const result = lines(fieldId);
        return result?.ok ? result.value : undefined;
      },
    },
  );
  return view as FormAccessor<Form6251>;
}

/* "left is more than right", when both are known; a left of 0 is never more. */
function isMore(left: Amount, right: Amount): LinesVerdict {
  if (left === "gap") return "gap";
  if (left === undefined) return "waits";
  if (left <= 0) return "does_not_file";
  if (right === "gap") return "gap";
  if (right === undefined) return "waits";
  return left > right ? "files" : "does_not_file";
}

/* Line 7 figured by the bindings with some of lines 2c through 3 replaced. */
function line7With(lines: LineLookup, info: AmtInfo, replaced: Record<string, number>): Amount {
  const newLine4 = bindingAmount(line4(viewOf(lines, replaced), info));
  if (typeof newLine4 !== "number") return newLine4;
  const withLine4 = { ...replaced, [LINE_4]: newLine4 };
  const newLine6 = bindingAmount(line6(viewOf(lines, withLine4), info));
  if (typeof newLine6 !== "number") return newLine6;
  return bindingAmount(line7(viewOf(lines, { ...withLine4, [LINE_6]: newLine6 }), info));
}

const NO_LINES_2C_TO_3 = Object.fromEntries(LINES_2C_TO_3.map((fieldId) => [fieldId, 0]));

/* Statement 4, read once statement 1 is known not to hold: every line 2c to 3 is settled. */
function statement4(lines: LineLookup, info: AmtInfo): LinesVerdict {
  const adjustments = LINES_2C_TO_3.map((fieldId) => amountOf(lines(fieldId)));
  if (adjustments.includes("gap")) return "gap";
  if (sum(...adjustments) >= 0) return "does_not_file";
  return isMore(line7With(lines, info, NO_LINES_2C_TO_3), amountOf(lines(LINE_10)));
}

/*
 * No minimum tax, whatever a K-1's AMT items that the engine cannot figure turn out
 * to be: with the most they can add to line 4 (k1AmtItems.ts, `atMost`), and with no
 * line 2c to 3 at all (statement 4), line 7 is still not more than line 10.
 */
function noTaxWithK1Items(lines: LineLookup, info: AmtInfo): boolean {
  const { atMost, stated } = info.k1AmtItems ?? {};
  if (atMost === undefined) return false;
  const without: AmtInfo = { ...info, amtAdjustments: stated, k1AmtItems: undefined };
  const withMost = {
    [fullId("0.line.2d_depletion")]: sum(line2d(without)),
    [fullId("0.line.2k_disposition_of_property")]: sum(line2k(without)),
    [fullId("0.line.2l_post_1986_depreciation")]: sum(line2l(without)),
    [fullId("0.line.2m_passive_activities")]: sum(line2m(without), atMost),
    [fullId("0.line.2n_loss_limitations")]: sum(line2n(without)),
  };
  const line10 = amountOf(lines(LINE_10));
  return [withMost, NO_LINES_2C_TO_3].every(
    (replaced) => isMore(line7With(lines, without, replaced), line10) === "does_not_file",
  );
}

/* Statements 1 and 4 read from the form's lines. */
export function form6251LinesVerdict(lines: LineLookup, info: AmtInfo): LinesVerdict {
  const statement1 = isMore(amountOf(lines(LINE_7)), amountOf(lines(LINE_10)));
  const verdict = statement1 === "does_not_file" ? statement4(lines, info) : statement1;
  return verdict === "gap" && noTaxWithK1Items(lines, info) ? "does_not_file" : verdict;
}
