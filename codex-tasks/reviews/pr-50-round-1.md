# Pull request #50, old business loss: round 1

Reviewed at `006da339d`, branch `old-business-loss-limit`. Push the fix to that branch.

**Close with:** `Review answered: pr-50 round 1`

Both of the maintainer's points and both options hold. All rows of the job are right by hand and by run. The 362 samples keep every line, and with a loss of 2,000,000 from 2022 each of the 357 that print a deduction print the hand-worked 80%. One wait still has nothing to ask. It is in the deductions comparison, which works the return out as if it itemizes.

1. **The deductions conversation gets stuck and gives a false reason.** Single, wages 100,000, the other deduction amounts 0, every life question answered, no choice to itemize yet.

   | Case | No loss, or a loss from 2016 | Loss of 20,000 from 2022 |
   | --- | --- | --- |
   | Cash gifts 25,000, `charitable.all_to_fifty_percent_organizations` open | Asks that question | `wait_for_return`, no comparison |
   | Mortgage interest 40,000 on a balance of 1,000,000 | 40,000 against 15,750, itemize, `close` | `wait_for_return`, no comparison |

   The reason shown is "The comparison needs the return's income and filing status". Both are there. The return asks nothing either: with the loss papers in, it is ready with the standard deduction. In the gifts case that is line 15 of 64,250 and tax of 9,055. Answered "yes" and itemized, it is 55,000 and 7,020. The dead end costs 2,035.

   Why: as if it itemizes, line 8a waits for line 12e, and line 12e waits for this very answer, so line 11b is blank. `giftAsks` and `comparisonOf` in `engine/src/deductions/evaluate.ts` do nothing without line 11b. The mortgage case is the same circle: the income is looked for before the upper bound is set.

   `main` gets stuck in both cases too, but in the gifts case it names the loss limit. Before this round the branch said "The amount is missing". Now nothing names the loss.

   The rule: `engine/AGENTS.md`, "Never wait without asking". Section 172(a)(2)(B) looks at the return without the loss, and there the income is known.

   **Success:**
   - With the loss of 2022 the gifts case asks the same question as without it. After "yes" the comparison is 25,000 against 15,750 and the next step is `close`.
   - The mortgage case gives the same comparison and next step as without the loss. Both hold with wages of 500,000 too (gifts 110,000).
   - A return with no income or no filing status yet still gets `wait_for_return`.
   - A real stop on line 8a (REMIC) still shows its own reason there, as now.
   - Tests check the next step (`deductionsFlow`), with the loss and without, not only the engine's amounts.

**Before the marker line goes in:** the self-review and the description in the maintainer's new form, as "The pull request" in [QUEUE.md](../QUEUE.md) says.
