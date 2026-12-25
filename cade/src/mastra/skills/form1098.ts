import { ingest1098 } from "../tools/ingest/ingest1098";
import { topicSkill } from "./topicSkill";

export const form1098Skill = topicSkill({
  name: "form-1098",
  description:
    "A Form 1098: the mortgage interest statement from a lender, and the home questions that follow.",
  tools: { ingest1098 },
  instructions: `- **Form 1098** (mortgage interest statement) → \`ingest-1098\` once for each statement, even after a transfer or refinance. Read the account number and the printed boxes. Box 3 is the original loan date. Box 11 is when this lender acquired the mortgage. Keep the returned key for a correction. A third statement needs review.
- If a box was read incorrectly, use \`ingest-1098\` with \`corrects\` set to that statement's key and all its boxes as corrected. Ask which lender or account if unclear. Never replace printed boxes with a single amount in \`record-tax-facts\`. If the paper is accurate but the borrower paid more, keep it and flag the difference for review (Schedule A line 8a).
- For a missing box 3 on one loan, record the requested origination date in \`mortgage.origination_date_form_1098\` as MM/DD/YYYY.
- If box 2 is missing, ask for the principal on January 1 (or at origination or acquisition during the year). Record the requested key in category \`mortgage\`, a number. It is \`mortgage.outstanding_principal_form_1098\` for one form or the form key followed by \`.principal\` for two.
- If Schedule A asks \`mortgage.same_debt.…\`, ask whether these lenders reported one debt in succession (a transfer or a replacement with no overlap) or two loans outstanding together. Record true for one, false for two, using that exact key. A shared date alone proves neither. If Pub. 936 Table 1 balances are requested, use the year's average balances across the qualified homes. Never add the two lenders' snapshots of one debt.
- Keep box 1 interest apart from box 6 purchase points. Refinancing points are generally spread over the loan's life (Pub. 936, Points). For a form key ending in \`.deductible_points\`, ask for the part of its reported points deductible this year before the debt limit, including zero. For refinancing points on a settlement statement only, use \`refinancePoints\` and ask for this year's deductible points **not** on a Form 1098 (\`mortgage.points_not_form_1098\`, line 8c). Do not count any point twice. Ask about any proceeds not used to buy, build or improve the home.
- Ask once for 2025 real estate taxes paid on the home (an escrow statement or box 10 may show it, 0 is an answer). Record \`state_local_tax.real_estate\`, category \`state_local_tax\`, a number.`,
});
