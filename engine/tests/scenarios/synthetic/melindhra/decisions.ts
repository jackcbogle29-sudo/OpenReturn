/* The made-up couple's answers (README.md). */

import type { AIDecisionRow } from "../../../../src/facts/rows.js";
import { decisionRow } from "../../../helpers/fixtureBuilders.js";
import { MELINDHRA_TAX_YEAR, MELINDHRA_USER_ID } from "./facts.js";

const dec = (key: string, decision: unknown, rationale: string) =>
  decisionRow({
    userId: MELINDHRA_USER_ID,
    taxYear: MELINDHRA_TAX_YEAR,
    key,
    decision,
    rationale,
  });

export const melindhraDecisions: AIDecisionRow[] = [
  dec("decisions.scope.must_file_federal", true, "Wages are over the joint filing threshold."),
  dec("decisions.scope.filing_status", "married_filing_jointly", "Married all of 2025."),
  dec("decisions.scope.has_digital_assets", false, "No digital asset activity."),
  dec("decisions.scope.has_reportable_sales", false, "No sales of stock or other property."),
  dec("decisions.scope.must_file_8997", false, "No qualified opportunity fund investment."),
  dec("decisions.itemize_vs_standard", "standard", "Their itemized deductions are lower."),
  dec("decisions.scope.has_foreign_financial_account", false, "No foreign accounts."),
  dec("decisions.scope.has_foreign_trust", false, "No foreign trust."),
  dec("decisions.scope.must_file_ca_540", false, "Texas residents."),
  dec("decisions.scope.ca_residency", "non_resident", "Lived in Austin, Texas all of 2025."),
  dec(
    "decisions.refund.refund_full_overpayment_federal",
    true,
    "Refund the whole overpayment; none applied to 2026.",
  ),
];
