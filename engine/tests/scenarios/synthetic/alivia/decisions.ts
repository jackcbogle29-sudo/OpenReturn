/* The made-up couple's answers (README.md). */

import type { AIDecisionRow } from "../../../../src/facts/rows.js";
import { decisionRow } from "../../../helpers/fixtureBuilders.js";
import { ALIVIA_TAX_YEAR, ALIVIA_USER_ID } from "./facts.js";

const dec = (key: string, decision: unknown, rationale: string) =>
  decisionRow({ userId: ALIVIA_USER_ID, taxYear: ALIVIA_TAX_YEAR, key, decision, rationale });

export const aliviaDecisions: AIDecisionRow[] = [
  dec("decisions.scope.must_file_federal", true, "Gross income is over the joint threshold."),
  dec("decisions.scope.filing_status", "married_filing_jointly", "Married all of 2025."),
  dec("decisions.scope.has_digital_assets", false, "No digital asset activity."),
  dec("decisions.scope.has_reportable_sales", false, "No 1099-B or 1099-DA."),
  dec("decisions.scope.must_file_8997", false, "No qualified opportunity fund investment."),
  dec("decisions.scope.has_foreign_financial_account", false, "No foreign accounts."),
  dec("decisions.scope.has_foreign_trust", false, "No foreign trust."),
  dec(
    "decisions.scope.must_file_schedule_a",
    true,
    "Taxes and mortgage interest beat the standard deduction.",
  ),
  dec(
    "decisions.itemize_vs_standard",
    "itemized",
    "Their itemized deductions beat the standard deduction.",
  ),
  dec("decisions.scope.must_file_ca_540", true, "Full-year California residents."),
  dec("decisions.scope.ca_residency", "full_year", "Lived in San Mateo, then Folsom, all of 2025."),
  dec("decisions.scope.mailing_same_as_principal_residence", true, "Mailing address is the home."),
  dec("decisions.scope.use_tax_zero_reason", "no_use_tax_owed", "No out-of-state purchases."),
  dec("decisions.refund.refund_full_overpayment_federal", true, "Refund any overpayment."),
  dec("decisions.refund.refund_full_overpayment_ca", true, "Refund any CA overpayment."),
];
