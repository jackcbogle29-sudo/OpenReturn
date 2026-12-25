# Pull request #16, an old business loss: round 1

Reviewed at `fcbe2692f`, branch `codex-job-10`. Push the fix to that branch.

**Close with:** `Review answered: pr-16 round 1`

Cases 1 to 8 come out right. So did a 2022 loss, small and very large, on every sample return: the limit was right each time, and every line of every form equals the return with the same amount from 2016. You are also right that the job file's 6,280 left for 2026 in case 3 is wrong. One thing is left.

1. **The alternative minimum tax counts the income that the loss took away, and nobody asks.** Form 6251 line 2e adds the whole deduction back. Line 2f takes the alternative tax loss off again, from the fact `amt.atnol_carryover`. No question and no skill asks for that fact, so line 2f is blank and the return says ready. On `main` this already happens on returns with only wages. This pull request opens it to returns that stopped before: people who itemize or have Social Security. Couple under 65, a loss from 2022:

   | Wages | Social Security | Loss | Total tax now | With `amt.atnol_carryover` at the same amount |
   | --- | --- | --- | --- | --- |
   | 150,000 | 24,000 | 120,000 | 6,460, of it 4,537 minimum tax | **1,923** |
   | 200,000 | 24,000 | 200,000 | 21,670, of it 17,620 | **4,050** |
   | 200,000 | none (the same on `main`) | 200,000 | 16,380, of it 12,810 | **3,570** |

   **Success:** when a loss from an earlier year is deducted and Form 6251 files, the return asks for the alternative tax loss carried to 2025, with its key, and is not ready before the answer. A stated 0 counts as an answer. A return that files no Form 6251, as cases 1 to 3, asks nothing new. A loss from before 2018 asks too, because line 2e adds it back the same way. Cade's skill says what the amount is and where to find it: last year's Form 6251 papers, often the same as the regular loss but not always. The engine must not assume that it is the same.

   Form 6251 already asks this way for two other items with an amount of their own there: last year's investment interest and foreign tax credits (`needsAmtCarryover` and `amtForeignTaxCarryovers` in `6251/resolveInfo.ts`). `6251/QUESTIONS.md` says that the stated adjustments are not asked. For this one that stops being true.
