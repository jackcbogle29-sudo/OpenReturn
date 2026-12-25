# Pull request #6, care costs: round 1

Reviewed at `41024bed`, branch `codex-verify-care-costs`. Push the fix to that branch. The same text may have reached you in chat: if it is fixed already, check it against this note and add the marker line.

**Close with:** `Review answered: pr-6 round 1`

`engine/src/federal/2441/partIII.ts`. All confirmed by running the code.

1. **Right answers in whole dollars are asked again.** True costs of 1,150.50 and 1,650.50 plus 2,200 of benefits make 5,001, told as 1,151, 1,651 and 5,001. This hit 25 of 60 made-up families whose answers were right; the version before asked none of them. Allow for rounding: up to 50 cents for each stated amount that is a whole dollar, nothing for an amount with cents. Change your tests that expect a question at a $1 difference in whole dollars.
2. **Line 30 can miss its own column by $1.** It must add the rounded amounts printed in line 2 column (d), as the form says. Two children at 1,000.50 print 1,001 and 1,001, but line 30 says 2,001 instead of 2,002.
3. **When every person's cost is missing, nothing is asked** and the credit is blank. Ask then too. If that can't be done without needless questions, correct the description, which says each missing cost is asked for.

**Must stay:** a net cost of 2,803 with a whole cost of 5,002 and 2,200 of benefits still waits.
