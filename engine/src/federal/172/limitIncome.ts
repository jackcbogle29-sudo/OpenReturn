/*
 * IRC 172(a)(2)(B)(ii)(I): "taxable income computed without regard to the
 * deductions under this section and sections 199A and 250". On the return
 * without carryovers, take off the elected deduction and Schedule 1-A.
 * Skip line 13a (QBI), which is included in line 15. Section 250 is not modeled.
 */
import type { FormsRun } from "../../filesWhenItsLines.js";
import { sumWhenAllKnown, type LineAmount } from "../../lineAmount.js";
import { unsupported, type EvaluatedForm } from "../../types.js";
import { excessInclusionFloor } from "../schedule-e/excessInclusion.js";
import type { NolLimitIncome } from "./filingInfo.js";

/* Carry the root cause across passes. A plain blank waits on the return's own questions. */
function contribution(form: EvaluatedForm, line: "11b" | "12e" | "13b"): LineAmount {
  const result = form.fields.find((field) => field.fieldId === `form-1040.line.${line}`)?.result;
  if (!result) return undefined;
  if (result.ok) {
    if (typeof result.value !== "number") return undefined;
    return line === "11b" ? result.value : -result.value;
  }
  const reason = result.behindGap?.reason ?? (result.unsupported ? result.reason : undefined);
  return reason === undefined
    ? undefined
    : unsupported(`The 80% limit needs Form 1040 line ${line} without the NOL. ${reason}`);
}

/*
 * "Any excess inclusion ... shall not be taken into account" for §172(a)(2)(B)(ii)(I).
 * Subtracting it here would leave income-dependent items such as taxable benefits wrong.
 */
function remicLimit({ filingInfo }: FormsRun): LineAmount {
  const inclusion = excessInclusionFloor(filingInfo);
  if (inclusion === "waits") return undefined;
  if (inclusion !== undefined && inclusion > 0) {
    return unsupported(
      "The 80% NOL limit needs income figured without the REMIC excess inclusion under section 860E(a)(3) (usc-26-2025::sec::s860e::a-3).",
    );
  }
  return 0;
}

export function taxableIncomeBeforeNol(pass: FormsRun): NolLimitIncome {
  const form = pass.forms.get("form-1040");
  if (!form || (form.mustFile.ok && !form.mustFile.value)) {
    return unsupported("The 80% NOL limit cannot be figured because Form 1040 does not file.");
  }
  const schedule = pass.forms.get("schedule-1-a")?.mustFile;
  // A gap on any part wins over an open question, even when Form 1040 itself is pending.
  return (
    sumWhenAllKnown(
      contribution(form, "11b"),
      contribution(form, "12e"),
      schedule?.ok && !schedule.value ? 0 : contribution(form, "13b"),
      remicLimit(pass),
    ) ?? "waiting"
  );
}
