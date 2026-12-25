import type { FormsRun } from "../../filesWhenItsLines.js";
import type { ResolverInputs } from "../../resolverInputs.js";
import { LINE_19_ID, LINE_8_ID } from "../8863/credit.js";

function creditAllowed(run: FormsRun): boolean | undefined {
  const fields = run.forms.get("form-8863")?.fields;
  function amount(id: string) {
    const result = fields?.find((field) => field.fieldId === id)?.result;
    return result?.ok && typeof result.value === "number" ? result.value : undefined;
  }
  const refundable = amount(LINE_8_ID);
  const nonrefundable = amount(LINE_19_ID);
  if ((refundable ?? 0) > 0 || (nonrefundable ?? 0) > 0) return true;
  return nonrefundable === 0 ? false : undefined;
}

/*
 * DECISION (2026-12-25, by the author, 5329-6): §529(c)(3)(B)(v)(II)
 * says "credit allowed", while 2025 Pub. 970 ch. 7 refers to "expenses
 * taken into account in determining the credit". When no credit survives,
 * no expenses reduce the exclusion. The credit depends on AGI, which itself
 * includes QTP income. Only retry on that overlap. If restoring the expenses
 * restores the credit, neither outcome is safe to present as final.
 */
export function withEducationCredit<T extends FormsRun>(
  run: (credit?: ResolverInputs["qtpCredit"]) => T,
): T {
  const first = run();
  const qtp = first.filingInfo.qtp;
  if (!qtp?.creditUsed || qtp.reason) return first;
  const allowed = creditAllowed(first);
  if (allowed === true) return first;
  if (allowed === false) {
    const without = run("none");
    if (creditAllowed(without) === false) return without;
  }
  return run("review");
}
