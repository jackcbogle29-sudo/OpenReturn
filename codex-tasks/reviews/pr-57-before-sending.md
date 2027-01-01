# Pull request #57, Form 8958 wage shares: passed, and one small fix before it goes on

Reviewed at `168fe6e1b`, branch `codex-job-63a`. **It is fit.** This is no third round. Push the fix to that branch, and do it before you take 63b, which starts from it. It needs no app: leave the open window of job 64, its checkout and its dev server alone.

**Close with:** `Review answered: pr-57 before sending`

1. **A return with dependent care benefits stops where `main` computes it right.** Texas or California, head of household, W-2 of $60,000 with $5,000 in box 10, all of it excludable, and a spouse with $120,000. `main` gives wages of $90,000, tax $7,778 and a refund of $1,222. Here lines 1a to 37 are blank, with the reason "cannot allocate wages before Form 2441 determines taxable care benefits". The same happens with adoption benefits (box 12, code T).

   **Tried in the review, in a scratch copy:** in `engine/src/federal/8958/shares.ts`, `matchedPay`, take `hasSplit ||` out of `if (file.gap && (hasSplit || difference < -allowance))`. `main`'s amounts come back, also with $2,000 taxable on line 1e (wages $92,000, tax $8,218), and all 50 tests of `sharedPay.test.ts` pass.

   **Success:** both returns give `main`'s amounts, with one test for it. Pay items that the papers don't cover still stop or ask. Bring the comments on the gap in line with what the code then does.

**Before the marker line goes in:** bring the self-review and its receipt up to date, as "The pull request" in [QUEUE.md](../QUEUE.md) says.
