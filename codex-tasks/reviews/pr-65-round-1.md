# Pull request #65, excluded Puerto Rico income in the 2025 tax limit: round 1

Reviewed at `47ac19db5`, branch `codex-job-70`. Push the fix to that branch.

**Close with:** `Review answered: pr-65 round 1`

The arithmetic is right. The job's table matches a hand calculation, and 1,260 random returns change only where excluded Puerto Rico income should change them. What is left is the record of the choice, one stop that gives a false reason, and two untested inputs. Leave `saltCap.ts` and the use of net income as they are.

1. **Net income is our choice, and no decision records it.** The maintainer sent `qbi-2` back for its record. `engine/AGENTS.md` asks for a `DECISIONS.md` row and a `DECISION` comment when guidance allows two readings; `QUESTIONS.md` is for doubts with no conflict. Here the choice is only item 16 there, in a file whose first section says "None. No doubt below has two official texts that point different ways".
   - Item 16 leaves out the strongest texts against us:
     - 26 CFR 1.933-1(c): "any amount otherwise constituting gross income is excluded from gross income" (`cfr-26-2025::sec::s1.933-1::c`). Costs are denied separately.
     - Congress writes the subtraction when it means it: section 911(f)(1), "shall be reduced by the aggregate amount of any deductions or exclusions disallowed under subsection (d)(6)" (`usc-26-2025::sec::s911::f-1-cont`), and section 1411(d).
     - The maintainer's own record, `24-B1-DENIED-DEDUCTIONS`, follows the amount before costs and calls net "the engine's reading". The maintainer's section 164 check does the same: with $50,000 net from $150,000 gross it wants $10,000 and rejects our $31,000.
   - It leaves out the best text for us: line 3b of the same worksheet takes Form 2555 line 45, which is already net, "Subtract line 44 from line 43" (`irs-2555-face-2025::sec::face-part-viii::b01`), under the same words of the statute.
   - Nothing says that net is the choice that favors the filer: the deduction is $21,000 too high in that example if the other reading is right.
   - "Pending maintainer review" doesn't fit the rule either. The author decides and records it, or the case stops.

   **Success:** row `schedule-a-1` in a new `engine/src/federal/schedule-a/DECISIONS.md` quotes both sides, says that no text settles it, calls net our reading and gives $31,000 or $10,000. It says which way the error runs, and that a finished federal return can't depend on it today, because line 12e stops for an itemizer with excluded gross income (a fact with net income and $0 gross contradicts itself). The comment above line 5e starts `DECISION (<date>, by the author, schedule-a-1):` and agrees. `npm run decisions` is run and its check passes. Item 16 points to the row. The pull request names it and says the same.

2. **The deductions conversation stops with a false reason.** Single, wages of $480,000, $45,000 of taxes, a residence fact with no `excludedIncome`, no choice yet between itemizing and the standard deduction. `main` closes the conversation with $40,000. Now it stops and says "The comparison needs the return's income and filing status." Both are there. Nothing asks for `puerto_rico.residence`, because Schedule A doesn't file yet, so the filer can't get past it.
   **Success:** in that case the reason names the missing Puerto Rico amount, with a test. With the amount stated, the conversation closes with $31,000, as it does now.

3. **Two inputs of the new question have no test.** All 20 tests put the taxes in W-2 box 17. They still pass if `needsPuertoRicoIncome` ignores real estate and personal property taxes, or the general sales tax election. Either mistake would bring back $40,000 with no question.
   **Success:** two cases with the amount missing. $9,000 of income tax and $12,000 of elected sales tax: waits and asks. $5,000 of income tax and $6,000 of real estate tax: waits and asks.

**From the queue:** #63 adds a decision row too, so both regenerate the list of decisions. Commit only what your own row changes there. Whoever joins second runs `npm run decisions` again.

**Before the marker line goes in:** bring the self-review and its receipt up to date, as "The pull request" in [QUEUE.md](../QUEUE.md) says.
