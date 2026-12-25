# Pull request #13, bond discount from Form 1099-OID: round 1

Reviewed at `de2c6851b`, branch `codex-job-07`. Push the fix to that branch.

**Close with:** `Review answered: pr-13 round 1`

Cases 1 to 8 come out right, and so do the totals on 260 random returns. One thing is left. It changes no tax. Confirmed by running the code on the `tylee` family.

1. **A right Schedule B stops over a dollar of rounding.** `balanceRows` in `engine/src/federal/schedule-b/bindings.ts` joins neighboring payers until the rows add up. It doesn't check that their names fit in one row. When they don't, the row loses its payers and says that Schedule B has more payers than its rows hold, which isn't so.
   - Three payers do it: Capital One, N.A. 1,768.94 (Form 1099-OID), Marcus by Goldman Sachs Bank USA 344.58, and Interactive Brokers LLC 174.97. Line 1's first row then has no name. Line 2b is right, 2,288.
   - It happened on 18 of 420 random returns with 3 to 12 payers and real bank names. Without `balanceRows` it happened on none.

   **Success:** payers that fit one to a row never lose their names over rounding. Join only payers whose names fit together. If no join fits, print each payer on its own row and let the rows differ from the subtotal by the rounding. The gap stays for a list that truly doesn't fit, as in your test with 150 payers.
