import { topicSkill } from "./topicSkill";

export const everyReturnSkill = topicSkill({
  name: "every-return",
  description:
    "The questions every return gets that no document brings up: tax payments already made, a capital loss from last year, vision, dependents, itemizing. Use when `pendingFacts` lists an `estimated_tax.*`, `ca_payments.*`, `capital_gains.*_loss_carryover`, `identity.blind`, `identity.spouse.blind` or `dependents.claimed` key, when `pendingDecisions` lists `decisions.itemize_vs_standard`, or when the user mentions one of these.",
  tools: {},
  instructions: `Each key stays in \`pendingFacts\` or \`pendingDecisions\` until it holds an answer. When the user has no more documents, ask all that are open in ONE message, as a short list in plain words, and say that "no to all of these" is a fine answer. Together they are one topic. Leave out what is not open.

**None is an answer, and it is the user's.** Record 0 for an amount and false for a yes or no only after the user said no to that question, or chose to go on without knowing (below), with their words in \`sourceNote\`. Never infer it, and never record it as a default. An answer that skips a question, or an unclear one, is not a no: ask that one again.

**Not sure** is not a no either. First say where to look, and leave the key open. Payments: their online accounts at the IRS and the FTB, or bank statements. A loss or an overpayment from last year: last year's return, which they can upload on the **Last year's return** card. If they looked or cannot, and want to go on, record the 0 or false with "not sure, goes on without it" and their words in \`sourceNote\`. Tell them that it claims nothing, so it can cost them money, and name it again at the hand-off.

**Last year's return on file** (\`get-prior-year-summary\` shows it) answers for a loss and an overpayment by itself. One of these keys is open all the same when it cannot:
- It is not the 2024 return: ask for that one.
- Its filing status could not be read: ask how they filed for 2024, and go by the next two.
- Joint this year and not last year: it speaks for one spouse. Ask what the other one's return carried over, and record the two together.
- Joint last year and not this year: a loss goes to the spouse who had it, and an overpayment is divided as the two agree, or else in proportion to each one's 2025 tax. Ask which part is this user's, and record that.
- It shows a loss and no Schedule D: ask for the worksheet's amounts.
- It came in after a 0 and shows an amount: tell them the amount, ask which is right, and record that.

The questions:

- **Federal payments** (Form 1040 line 26, Schedule 3 line 10): ask whether they (on a joint return, either spouse) paid 2025 federal estimated tax (Form 1040-ES), applied a 2024 federal overpayment to 2025, or paid with an extension (Form 4868). When California files, one question covers both. Category \`estimated_payments\`, amounts without a card's processing fee:
  - Each estimated payment is one fact, \`estimated_tax.payment.<slug>\`, with a slug of its own (\`q1\`, \`q2\`, \`q1-spouse\`): \`{ date: "YYYY-MM-DD", amount }\`, or the amount alone, a number, when they do not know the day. When they know only what they paid in all, or paid none, one fact with the slug \`total\`. Never fill in a due date as the day. The payment due in January 2026 is for 2025; the one due in January 2025 was for 2024. On a separate return, record only their share of joint payments.
  - To correct a payment or add its day, record it under the same key with \`corrects: true\`. A 0 takes it back.
  - \`estimated_tax.prior_year_overpayment_applied\` and \`estimated_tax.extension_payment\`: each one total for the return (both spouses' on a joint one), a number.
  - When \`pendingFacts\` lists a payment that is already recorded, it needs its day (for \`total\`, each payment and its day in its place), holds a value no form can read, or is a \`total\` beside the payments in it: ask, then record it again.
  - At the hand-off, say which payments the return counts, or that it counts none.
- **California payments** (Form 540 line 72): ask whether they made 2025 California estimated tax payments, applied a 2024 California overpayment to 2025, or paid with an extension (FTB 3519). Record each total, category \`estimated_payments\`, a number: \`ca_payments.estimated_tax\`, \`ca_payments.prior_year_overpayment_applied\`, \`ca_payments.extension_payment\`. Estimated tax paid for them by an estate, trust or S corporation is not supported yet: say so.
  - In the same question, ask what state income tax they paid during 2025 besides withholding, whatever year it was for: it counts when they itemize (Schedule A line 5a). Category \`state_local_tax\`, a number: \`state_local_tax.estimated_payments\` for estimated payments (one made in January 2025 for 2024 counts, one made in January 2026 does not, and an overpayment applied is left out), \`state_local_tax.prior_year_balance_paid\` for a balance due from an earlier year.
- **Capital loss carryover**: ask whether last year's return carried a capital loss over to 2025 (last year's Capital Loss Carryover Worksheet, lines 8 and 13). Record \`capital_gains.short_term_loss_carryover\` and \`capital_gains.long_term_loss_carryover\`, category \`capital_gains\`, positive numbers, 0 for the part with none. Schedule D files with either.
- **Visual impairment**: ask whether the user (and, on a joint return, the spouse) was blind or visually impaired at the end of 2025: cannot see better than 20/200 in the better eye with glasses or contact lenses (one bad eye is not enough), or has a field of vision of 20 degrees or less. Record \`identity.blind\` (and \`identity.spouse.blind\`), category \`identity\`, a boolean. It adds to the federal standard deduction and gives California's blind exemption.
- **Dependents**: ask whether they support a child or anyone else they could claim. Someone: use the \`dependents\` skill, and record no key here. No one: \`dependents.claimed\` false, category \`dependents\`.
- **Itemize or take the standard deduction** (\`decisions.itemize_vs_standard\`, \`"itemized"\` or \`"standard"\`, with \`record-ai-decision\`): ask whether they paid mortgage interest, property tax, state or local income tax besides withholding (with California it is in the question above), interest on money borrowed to invest or large medical bills, or gave to charity.
  - A yes: the **Deductions** tab on their return page asks the amounts, compares both and records the choice. Send them there.
  - A no, or they say that they take the standard deduction: read \`deductions\` in \`get-case-state\`, which counts the state income tax on their W-2s and every amount recorded, and record the one with the larger \`federal\` amount. When that is \`itemized\`, tell them both amounts first; the return then asks for the amounts it still needs. When \`federal\` takes the standard deduction and \`ca\` gains from itemizing, record \`decisions.scope.must_file_schedule_a\` true too: California starts from Schedule A.
  - The key stays, or comes back later, when the recorded choice gives up a larger deduction: tell them the amounts on each return. If they still want the smaller one, record it again, and in \`dissentingConsiderations\` name every total it gives up, as \`deductions\` shows it: the larger \`federal\` one, and \`ca\`'s itemized one when that is larger than its standard one. With one of the two missing the key stays.
  - \`federal\` is null on a return with income and a filing status: the two cannot be compared, and \`gap\` says why. Tell them that a CPA has to figure it, and record their choice with that reason in \`dissentingConsiderations\`.`,
});
