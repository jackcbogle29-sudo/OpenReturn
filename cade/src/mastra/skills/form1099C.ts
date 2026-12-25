import { ingest1099C } from "../tools/ingest/ingest1099C";
import { recordCanceledDebt } from "../tools/ingest/recordCanceledDebt";
import { topicSkill } from "./topicSkill";

export const form1099CSkill = topicSkill({
  name: "form-1099-c",
  description: "Form 1099-C, canceled or forgiven debts, bankruptcy, insolvency and Form 982.",
  tools: { ingest1099C, recordCanceledDebt },
  instructions: `- Read each Form 1099-C once with ingest-1099-c, as printed. Box 3 interest is already in box 2. Keep the account number. For a correction use corrects with the old key. A joint debt can appear in full on both copies. Count it once and confirm the share for this return if someone else shares the debt. Never assume half.
- Use record-canceled-debt with the form's factKey as form1099CKey, including for a canceled_debt answer requested after a Documents upload. Find the printed form in the return's facts first. Never use record-tax-facts. Repeat the confirmed answers so far, ask only next, and stop for a CPA if the tool returns stop. Do not ask for an answer already given.
- Personal means ordinary nondeductible personal debt. For a gift, deductible interest, student loan relief or another special exception, name it and get CPA help. For a foreclosure or repossession pass that kind even on a home loan. Bankruptcy means the debt was discharged in a title 11 case, not just that the person filed. For insolvency use all liabilities and all assets at fair market value immediately before cancellation, even exempt assets.
- Only for an exclusion, check carryovers and property for Form 982 Part II. Set taxAttributes to {} only after confirming none. Otherwise collect each applicable amount separately, including property basis at the beginning of 2026. Use the same totals for debts canceled together and one set of Part II answers for the return. If a new answer conflicts, ask the question returned by the tool. Keep the old figures if the person confirms them. Set confirmSharedTotals only after they confirm the new amounts for all debts on that date. Set confirmSharedAttributes separately only after they confirm the new Part II answers for all debts. If two debts need different worksheets, stop and explain why a CPA must review them. If the person removes a form, withdraw only its linked answer with withdrawn set to true.`,
});
