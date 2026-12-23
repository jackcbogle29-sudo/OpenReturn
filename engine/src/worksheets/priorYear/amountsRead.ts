/*
 * Which of last year's joint amounts this return uses. A filer is asked for a share
 * only when a form of this return reads it (DECISION priorYear-1).
 */

import {
  CA_CAPITAL_LOSS_CARRYOVER_KEY,
  CA_NOL_KEYS,
  CA_PAYMENT_KEYS,
  CA_PRIOR_YEAR_AMT_KEYS,
  INVESTMENT_INTEREST_KEYS,
  PRIOR_YEAR_KEYS,
  QBI_LOSS_CARRYFORWARD_KEY,
  QBI_REIT_PTP_LOSS_CARRYFORWARD_KEY,
} from "../../facts/index.js";
import { asksNothingYet } from "../../pendingInputs.js";
import type { AnyFormField, EvaluatedForm } from "../../types.js";

type Forms = ReadonlyMap<string, EvaluatedForm<AnyFormField>>;

const CALIFORNIA = ["form-540", "form-540nr"];
const FOREIGN_TAX_CREDIT = ["form-1116"];
const QBI = ["form-8995", "form-8995-a"];

/*
 * The forms that read an amount. An amount with no row is always read: it is on Form
 * 1040 itself (the applied refund), or it files its own form (a capital loss, a net
 * operating loss, investment interest, the minimum tax).
 */
const READERS: Readonly<Record<string, readonly string[]>> = {
  [PRIOR_YEAR_KEYS.federalTax]: ["form-2210", "form-2210-f"],
  "charitable.carryover": ["schedule-a"],
  [PRIOR_YEAR_KEYS.foreignTaxCarryoverPassive]: FOREIGN_TAX_CREDIT,
  [PRIOR_YEAR_KEYS.foreignTaxCarryoverGeneral]: FOREIGN_TAX_CREDIT,
  [QBI_LOSS_CARRYFORWARD_KEY]: QBI,
  [QBI_REIT_PTP_LOSS_CARRYFORWARD_KEY]: QBI,
  /* Schedule A line 5a deducts it as a state tax paid in 2025. */
  [CA_PAYMENT_KEYS.priorYearOverpaymentApplied]: [...CALIFORNIA, "schedule-a"],
  [CA_CAPITAL_LOSS_CARRYOVER_KEY]: CALIFORNIA,
  [INVESTMENT_INTEREST_KEYS.caDisallowedCarryover]: CALIFORNIA,
  [CA_NOL_KEYS.priorYearCarryovers]: CALIFORNIA,
  [CA_PRIOR_YEAR_AMT_KEYS.amt]: CALIFORNIA,
  [CA_PRIOR_YEAR_AMT_KEYS.creditCarryover]: CALIFORNIA,
};

/* On the settled return, or not decided yet. */
function mayFile(form: EvaluatedForm<AnyFormField> | undefined): boolean {
  return form !== undefined && (!form.mustFile.ok || form.mustFile.value);
}

/* asked: the facts that the forms wait for. */
export function isAmountRead(key: string, forms: Forms, asked: readonly string[]): boolean {
  const readers = READERS[key];
  if (!readers || asked.includes(key)) return true;
  return readers.some((formId) => {
    const form = forms.get(formId);
    return form !== undefined && mayFile(form) && !asksNothingYet(form);
  });
}
