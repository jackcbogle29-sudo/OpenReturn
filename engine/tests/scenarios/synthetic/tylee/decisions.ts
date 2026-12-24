/* The made-up taxpayer's answers (README.md). */

import type { AIDecisionRow } from "../../../../src/facts/rows.js";
import { decisionRow } from "../../../helpers/fixtureBuilders.js";
import { TYLEE_TAX_YEAR, TYLEE_USER_ID } from "./facts.js";

const dec = (key: string, decision: unknown, rationale: string) =>
  decisionRow({ userId: TYLEE_USER_ID, taxYear: TYLEE_TAX_YEAR, key, decision, rationale });

export const tyleeDecisions: AIDecisionRow[] = [
  dec("decisions.scope.must_file_federal", true, "Gross income is over the single threshold."),
  dec("decisions.scope.filing_status", "single", "Not married at the end of 2025."),
  dec("decisions.scope.has_digital_assets", false, "No digital asset activity."),
  dec("decisions.scope.has_reportable_sales", false, "No sales of stock or other property."),
  dec("decisions.scope.has_foreign_financial_account", false, "Every account is at a U.S. firm."),
  dec("decisions.scope.has_foreign_trust", false, "No foreign trust."),
  dec("decisions.itemize_vs_standard", "standard", "No itemized deductions."),
  dec("decisions.scope.must_file_ca_540", true, "Full-year California resident with wages."),
  dec("decisions.scope.ca_residency", "full_year", "Lived in San Luis Obispo all of 2025."),
  dec(
    "decisions.scope.mailing_same_as_principal_residence",
    true,
    "The mailing address is the home address.",
  ),
  dec("decisions.scope.use_tax_zero_reason", "no_use_tax_owed", "No purchases that owe use tax."),
  dec("decisions.refund.refund_full_overpayment_federal", true, "No amount applied to 2026."),
  dec("decisions.refund.refund_full_overpayment_ca", true, "No amount applied to 2026."),
];
