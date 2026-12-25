import { ingest1099Q, recordQtpExpenses } from "../tools/ingest/ingest1099Q";
import { topicSkill } from "./topicSkill";

export const form1099QSkill = topicSkill({
  name: "form-1099-q",
  description:
    "Form 1099-Q, 1099-QA or a 529 plan withdrawal. Also when pendingFacts lists education.qtp_*, or get-case-state returns qtp.",
  tools: { ingest1099Q, recordQtpExpenses },
  instructions: `- Read each Form 1099-Q with \`ingest-1099-q\`. Copy the boxes, including account number if shown. Use the returned fact key for a correction. Never type this income into Schedule 1 or set a separate taxable distribution flag.
- Ask who each payment was for and who received it. A payment to the school counts as paid to the student. Box 6 means the recipient is someone else. A dependent's distribution belongs to the dependent, not the parents. Use other for someone outside this return, taxpayer or spouse for a filer here.
- Ask for every plan for that student. Use \`record-qtp-expenses\` once per student with all their form keys. Reconfirm when corrected. Use the same student slug as Form 8863, even if someone else received the money. If a credit is for a different student, confirm that before setting noCreditHere. Use the 1098-T skill to settle a credit here. Ask for expenses used for an education credit on another return, even the parents' return. Never enter this return's credit expenses again.
- Ask for 2025 eligible college tuition and fees net of refunds, required supplies, qualified room and board (at least half time, capped at the greater of the school's allowance or actual school housing charge), registered apprenticeship costs, K–12 tuition, and payments on the student's own qualified loan plus earlier lifetime use. Ask for tax-free help, including scholarships, grants, veterans' or employer aid, and how much was withdrawn because of it. When Form 1098-E is present, ask whether its deduction includes interest paid by tax-free earnings. Flag any overlap for review. Confirm zeros. Omit optional costs only when confirmed absent.
- Ask about rollovers, a beneficiary change, refunds put back within 60 days, death or disability, military academies, sibling loans, expenses used elsewhere and new tutoring, school materials or credential costs (ask the distribution date). Flag special cases for review, including Coverdell, ABLE (1099-QA) or a transfer. Record special even if costs are unknown. Do not guess costs for a stop.
- If \`qtp.reason\` flags less aid or tuition than the student's Form 8863 answers, ask which answer to correct. Name the student and both amounts. Use the 1098-T skill or \`record-qtp-expenses\` as confirmed. Keep the printed forms unchanged. The plan can cover more than the credit.
- Check \`get-case-state\` after changes. For education.qtp_separate_3805p, the spouses need separate California forms and the app prints only one. Leave that open for review. Explain qtp.reason and leave an unresolved case open. For qtp.otherRecipients tell the user the federal taxable earnings and separate California amount for that recipient's own return. When the student received it, tell the parents that income is the student's.`,
});
