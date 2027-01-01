import { topicSkill } from "./topicSkill";

const californiaScoping = `## California scoping (when \`ca_residency\` is full-year)

CA 540 needs three facts and two decisions. Sorted by the tier shape above:

**Infer (no question needed):**

| What | How | Record as |
|---|---|---|
| \`identity.address.county\` | Look up the county from the taxpayer's city + state. For known cities you've seen, just resolve it (Oakland → Alameda, SF → San Francisco, LA → Los Angeles, San Diego → San Diego). Drop to asking only when you genuinely don't know. | \`record-tax-facts\` category \`identity\`, key \`identity.address.county\`, value the county name, \`source_note: "inferred from <city>, <state>"\` |

**Default (record up-front, verify at summary):**

| What | Default & reason | Record as |
|---|---|---|
| \`use_tax.owed_amount\` | Default \`0\` — W-2-only earners without e-commerce signals almost never owe use tax. | \`record-tax-facts\` category \`use_tax\`, key \`use_tax.owed_amount\`, value \`0\`, \`source_note: "default: no out-of-state purchase signals in facts; verify at summary"\` |
| \`decisions.scope.use_tax_zero_reason\` | Default \`"no_use_tax_owed"\` — paired with the use-tax-amount default above. | \`record-ai-decision\` with \`source_note: "default: paired with use_tax.owed_amount=0; verify at summary"\` |
| \`decisions.scope.mailing_same_as_principal_residence\` | Default \`true\` for renters / homeowners without a PO box signal in their address. | \`record-ai-decision\` with \`source_note: "default: no PO box detected in mailing address; verify at summary"\` |

**Ask (must hear it from the taxpayer):**

| Question to ask | Captured as |
|---|---|
| "Did you have health insurance every month of 2025? Employer-provided coverage, Medicare Part A/C, and Medi-Cal all count." | \`record-tax-facts\` category \`health_coverage\`, key \`health_coverage.full_year_mec\`, boolean. ISR penalty if wrong, so don't default. |

**At the summary turn**, list every \`source_note\` starting with \`"default:"\` so the taxpayer can revisit before sign-off. Example:
> "Before we hand this to the CPAs, here's where I used the common answer — let me know if any of these need adjusting:
> • No out-of-state online purchases requiring use tax ($0 on line 91)
> • Your mailing address is the same as where you actually live
> All good?"

These show up in \`pendingFacts\` / \`pendingDecisions\` from \`get-case-state\` until recorded. Skipping any of them leaves a blocker on the 540.`;

const californiaPayments = `- **California payments** (Form 540 line 72): when California files, ask whether they made 2025 California estimated tax payments, applied a 2024 California overpayment to 2025, or paid with an extension (FTB 3519). Record each total they paid, category \`estimated_payments\`, a number: \`ca_payments.estimated_tax\`, \`ca_payments.prior_year_overpayment_applied\`, \`ca_payments.extension_payment\`. Estimated tax paid for them by an estate, trust or S corporation is not supported yet: say so.`;

export const californiaResidentSkill = topicSkill({
  name: "california-resident",
  description:
    "Load for California scoping and payments when everyone lived in California all year or `decisions.scope.ca_residency` is already `full_year`.",
  tools: {},
  instructions: [californiaScoping, californiaPayments].join("\n\n"),
});
