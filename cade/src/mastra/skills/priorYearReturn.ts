import {
  answerLastYearQuestions,
  confirmPriorYearCarryforward,
  getPriorYearSummary,
} from "../tools/ingest/priorYearTools";
import { topicSkill } from "./topicSkill";

export const priorYearReturnSkill = topicSkill({
  name: "prior-year-return",
  description:
    "Last year's tax return (2024 Form 1040 or California Form 540): when `hasPriorYearReturn` is true in `get-case-state`, when the user uploads or mentions last year's return, when `generate-tax-documents` returns `last_year_questions`, or when reviewing prior-year carryovers, AGI, or unchanged personal details.",
  tools: { getPriorYearSummary, confirmPriorYearCarryforward, answerLastYearQuestions },
  instructions: `- **Uploading a prior-year return** → full prior-year returns (often 30–100+ pages) are read in the background, never pasted into chat. If the user wants to share last year's return and it has not been ingested yet, point them to the **Last year's return** card on the right panel to upload the PDF.
- **Reviewing an ingested return** → call \`get-prior-year-summary\` to read the consolidated Prior-Year Workpaper. Never re-ask for numbers already in \`derivedFacts\` — they automatically feed the 2025 form engine (2024 AGI, Form 2210 / FTB 5805 prior-year tax, overpayment applied to 2025, capital loss / AMT / NOL / charitable carryovers, SALT refund recovery inputs).
- **Changed vs. unchanged facts across years** → check \`carryforwardCandidates\` and \`dependentsFromPriorYear\`:
  - \`changed_in_current\`: a 2025 document or answer already gave a different value (for example, the user moved). Note the difference briefly and keep the 2025 value — never overwrite a 2025 fact unless the user explicitly asks you to.
  - \`unconfirmed\`: ask concisely whether those details stayed the same for 2025 (filing status, home address, occupation, dependents). Once the user confirms which items are unchanged, call \`confirm-prior-year-carryforward\` with only the confirmed fields.
- **Who paid them last year** → \`yearOverYear.checklist\` holds each 2024 payer, K-1, rental and business against this year's documents: \`in\`, \`waiting\`, \`answered\` or \`not_expected\`. Once last year's return is in, go through the \`waiting\` ones in one message: did they pay the taxpayer anything in 2025? A \`null\` name is income whose payer the return does not name, so ask who paid it. \`whyNot\` says what could not be compared, such as a list of payers with one missing: ask who else paid them. When it says that amounts may be misread, say so, tell no 2024 amount, and have the taxpayer check the ones in \`derivedFacts\`, which feed this return. Drop upload cards (\`request-document-upload\`) for the documents they expect. Then use \`activitySignals\` (\`digitalAssets\`, \`suggestedTopics\`) for what no payer shows, such as stock sales, and flag any out-of-MVP-scope signal such as \`digitalAssets: true\` (crypto) if it also happened in 2025.
- **Changes from last year** → ask only what \`yearOverYear.questions\` lists (\`lastYearQuestions\` in \`generate-tax-documents\`), all in one message, with its names and amounts. Never look for other changes yourself: \`notes\` holds the ones that are explained, and a rise is on a document already. For each \`id\`:
  - Nothing of it belongs to 2025: no pay, interest or rent came in 2025, the account or the job ended before 2025, they moved before 2025, the person is no longer their dependent, it was the former spouse's, or the amount here is right as it is → \`answer-last-year-questions\` with \`expected\`.
  - It ended during 2025, or they were paid any part of the year → a form is owed for that part, and a sale belongs on the return. Never \`expected\`: drop an upload card, or record what they tell you. A move into or out of California during 2025 makes them a part-year resident (\`decisions.scope.ca_residency\`). The question clears when it is in.
  - The form is still coming, or they forgot one → drop an upload card. Record no answer: the question clears when the document is in.
  - They say that a 2024 amount was read wrong → believe them, and ask the same thing without the amount: a wrong amount does not say whether a form is missing. When none is, \`expected\`, with the right amount in \`words\`. When \`derivedFacts\` holds that amount too, record the right one under its key.
  - They give an amount, or say that last year's return is right → record that fact with its usual tool. The question clears by itself.
  - What they told you, or the form that came, is on file, and the same payer or line is listed once more because it is still less than last year → they have answered it: \`expected\`, with what they said. Never ask twice.
  - \`carry.state_refund\`: they got the refund, or had it put toward 2025 tax → it is income, form or no form. Record it with \`ingest-1099-g\` (skill \`form-1099-g\`): the California Franchise Tax Board, box 2 with the amount they got, box 3 2024. Never \`expected\` for want of a form.
  - They do not know, or just want the draft → \`answer-last-year-questions\` with \`not_sure\`. The CPA gets the question. Never press for more.
  - \`household.another_person\`: the file is somebody else's → ask for their own 2024 return (the **Last year's return** card). They have none at hand → \`not_sure\`. Nothing of this one is used, either way. It is theirs after all, with a new name and number → \`expected\`.
- **\`whyNot\` says that the return is for another year** → nothing of it is used: tell them, and ask for the 2024 return.
- **Joint last year, not joint this year** → last year's carryovers and payments belong to one spouse or are divided, so each waits in \`pendingFacts\`, and \`household.joint_split\` asks for this taxpayer's part. Record each part they give under its own key, a 0 included. When they do not know the rest, answer \`household.joint_split\` with \`not_sure\`: the return goes on without those amounts and names them for the CPA.
- **A 2024 Form 8915-F** (a disaster withdrawal from a retirement plan) in \`formsPresent\` → part of it may still be income in 2025, or be repaid: load the \`form-1099-r\` skill and follow its disaster withdrawal rules.
- **Warnings** → surface any item in \`workpaper.warnings\` plainly (for example a mismatch against a printed preparer carryover worksheet) so the user or CPA can verify it.`,
});
