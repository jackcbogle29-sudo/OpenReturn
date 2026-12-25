import { CA_RETURN_AMOUNT_KEYS } from "../../../facts/kinds/caReturnAmounts.js";
import type { BaseFilingInfo } from "../../../filingInfo.js";

/*
 * Lines 73 and 83 use a total over all Forms 592-B. After a K-1 change
 * the taxpayer must confirm it, even if only outside payments remain
 * (ca-540-inst-2025::sec::line-73-withholding-form-592-b-and-or-form-593::b01).
 * A blank line normally contributes zero. Hold the payment total and its
 * dependent lines until we know the amount to add.
 */
export function withConfirmedWithholding<Form, Info extends BaseFilingInfo, Value>(
  line: (form: Form, info: Info) => Value,
) {
  return (form: Form, info: Info) => {
    const key = CA_RETURN_AMOUNT_KEYS.withholding592B;
    if (
      info.missingInputs?.["form-540"]?.includes(key) ||
      info.missingInputs?.["form-540nr"]?.includes(key)
    )
      return undefined;
    return line(form, info);
  };
}
