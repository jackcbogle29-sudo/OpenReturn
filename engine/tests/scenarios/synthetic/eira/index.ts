import { lockedGoldenPath } from "../../../helpers/scenarioPdfName.js";
import type { Scenario } from "../../../types.js";
import { eiraDecisions, eiraFacts, userId } from "./facts.js";

// Hand calculations in README. No filed-return comparison.
const amounts: Record<string, Record<string, number>> = {
  "form-1040": {
    "form-1040.line.11a": 147500,
    "form-1040.line.19": 500,
    "form-1040.line.29": 1000,
  },
  "schedule-8812": {
    "schedule-8812.0.line.7_other_dependents_times_500": 500,
    "schedule-8812.0.line.14_child_tax_credit_and_other_dependents": 500,
  },
  "schedule-2": { "schedule-2.0.line.8_additional_tax_iras_tax_favored_accounts": 100 },
  "schedule-3": { "schedule-3.0.line.3": 1500 },
  "form-540": {
    "form-540.line.17_ca_agi": 147500,
    "form-540.line.63_other_taxes_credit_recapture": 25,
  },
  "form-8863": {
    "form-8863.1.line.27_aoc_adjusted_qualified_expenses": 4000,
    "form-8863.0.line.8_refundable_american_opportunity_credit": 1000,
    "form-8863.0.line.19_nonrefundable_education_credits": 1500,
  },
  "schedule-1": { "schedule-1.0.line.8z": 2000, "schedule-1.0.line.10": 2000 },
  "form-5329": {
    "form-5329.0.line.5_education_able_distributions": 2000,
    "form-5329.0.line.6_education_able_not_subject": 1000,
    "form-5329.0.line.7_education_able_amount_subject": 1000,
    "form-5329.0.line.8_additional_tax_education_able": 100,
  },
  "schedule-ca": { "schedule-ca.1.line.b8z_federal": 2000 },
  "form-3805p": {
    "form-3805p.0.part2.line_5_education_able_distributions_in_income": 2000,
    "form-3805p.0.part2.line_6_distributions_not_subject_to_tax": 1000,
    "form-3805p.0.part2.line_7_amount_subject_to_additional_tax": 1000,
    "form-3805p.0.part2.line_8_education_able_tax_due": 25,
  },
};
export const eiraScenario: Scenario = {
  name: "eira",
  description:
    "California couple using a 529 plan and the American opportunity credit for one student.",
  verification: "unverified",
  taxYear: 2025,
  userId,
  facts: eiraFacts,
  decisions: eiraDecisions,
  forms: Object.entries(amounts).map(([formId, engineFields]) => ({
    formId,
    expected: { engineFields, renderedText: {}, renderedBlank: [], renderedChecked: [] },
    goldenPdfPath: lockedGoldenPath("eira", formId),
  })),
};
