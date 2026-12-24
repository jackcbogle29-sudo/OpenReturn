import { makeForm8949BoxDecisionKey } from "../../../../src/facts/index.js";
import type { AIDecisionRow } from "../../../../src/facts/rows.js";
import { decisionRow } from "../../../helpers/fixtureBuilders.js";
import type { CoveredBox } from "../../documents/form1099BSales.js";
import { LEILWIN_TAX_YEAR, LEILWIN_USER_ID, sales } from "./facts.js";

const dec = (key: string, decision: unknown, rationale: string) =>
  decisionRow({ userId: LEILWIN_USER_ID, taxYear: LEILWIN_TAX_YEAR, key, decision, rationale });

/* The section of the 1099-B each sale is in. */
export const SALE_BOXES = [
  { box: "partI.boxA", trade: sales.march },
  { box: "partII.boxD", trade: sales.september },
] satisfies Array<{ box: CoveredBox; trade: { tradeId: string } }>;

export const leilwinDecisions: AIDecisionRow[] = [
  dec("decisions.scope.must_file_federal", true, "W-2 wages exceed the filing threshold."),
  dec(
    "decisions.scope.must_file_8997",
    false,
    "No qualified opportunity fund investment: the default answer to the Schedule D question.",
  ),
  dec("decisions.scope.filing_status", "single", "Leilwin stated single filing status."),
  dec("decisions.scope.has_reportable_sales", true, "The 1099-B reports two sales."),
  dec("decisions.scope.has_digital_assets", false, "Leilwin stated no digital assets."),
  dec(
    "decisions.scope.must_file_ca_540",
    true,
    "Full-year California resident with income above the filing threshold.",
  ),
  dec("decisions.scope.ca_residency", "full_year", "Leilwin lived in Alameda all of 2025."),
  dec(
    "decisions.scope.mailing_same_as_principal_residence",
    true,
    "Mailing address is the principal residence.",
  ),
  dec(
    "decisions.scope.use_tax_zero_reason",
    "no_use_tax_owed",
    "No out-of-state purchases requiring use tax.",
  ),
  dec(
    "decisions.refund.refund_full_overpayment_federal",
    true,
    "Default: refund any federal overpayment.",
  ),
  dec("decisions.refund.refund_full_overpayment_ca", true, "Default: refund any CA overpayment."),
  ...SALE_BOXES.map(({ box, trade }) =>
    dec(makeForm8949BoxDecisionKey(trade.tradeId), box, `The broker reported this sale in ${box}.`),
  ),
];
