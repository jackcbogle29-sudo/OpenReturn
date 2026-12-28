import { checkGiftReturn } from "../tools/entities/checkGifts";
import { topicSkill } from "./topicSkill";

export const giftTaxSkill = topicSkill({
  name: "gift-tax",
  description:
    "Did a giver need a separate federal gift return (Form 709) for 2025 or 2026? Includes tuition, 529 plans, Trump accounts and gifts between spouses.",
  tools: { checkGiftReturn },
  instructions: `Only when asked about gifts made. This check cannot fill Form 709. Do not record income-tax facts, request identifiers, or infer anything from a 1040. Use distinct short labels, repeat each label consistently, and call check-gifts again with the complete corrected year. Never invent an answer or use an empty list to mean unknown.

1. Ask who gave what to whom, the full amount, when, and whose money it was. Ask about all gifts to each recipient. Two recipients together share one gift equally. Ask about marriage during the year and actual ownership. Never infer it from a bank account or state. Use joint only for jointly owned property. Adding a bank signer with control retained is no gift. A withdrawal for the other's use is. Money to the giver's own revocable trust is no gift, but a payment out to another person counts.
2. Use cash for outright money including rent, a debt paid, room, board or books. Ask if tuition or qualifying medical bills or premiums were paid directly to the school, provider or insurer and how much insurance reimbursed. Use charity only for the entire qualifying cash gift, political for qualifying political purposes, and outside contribution for government, employer or charitable Trump funds. A 529 contribution is never tuition. For an ordinary unconditional personal check confirm prompt deposit or presentment, paid on first presentation while the giver lived. Use that date unless control ended sooner under local law. If uncertain or unusual, use other with detail. Name any unsupported transfer. Never classify an unknown as cash.
3. Confirm US citizenship or gift-tax residence and survival. For a spouse ask whether they were married that day, then citizenship only if asked. For personal Trump account contributions confirm cashContribution and check actual cash, birth year and the tool's questions about tax and other filings. For prior529 check running elections from the four prior years for recipients of gifts BEFORE saying no. Get year, child, amount elected and whether elected on a filed 709. If someone files, check other children's running fifths too.
4. Once filing is due, check history including earlier unfiled returns, home and any late spouse's unused exclusion. If maySplit, ask first whether either already filed. Explain that splitting may reduce what counts but covers all gifts to others, needs consent and makes both liable. Get a preparer for splitting.
5. Give each giver's answer, reasons and ordinary due date separately. A pending answer means ask, never say no. A filing need does not itself mean tax is owed. Explain every stop, even if the filing answer is known. A preparer must finish both returns if either stops. State gift tax was not checked. For 2025 mention October 15, 2026 with a valid extension.`,
});
