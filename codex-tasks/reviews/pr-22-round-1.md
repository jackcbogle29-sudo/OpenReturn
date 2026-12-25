# Pull request #22, Form 1099-C: round 1

Reviewed at `05964ba7f`, branch `codex-job-13`. Push the fix to that branch.

**Close with:** `Review answered: pr-22 round 1`

The amounts are right, a form counts once, and the kinds of debt that need a CPA stop. All 644 Cade tests pass. Everything is accepted as it stands, apart from one rare case.

1. **Two debts canceled on the same day share one set of totals, and the later one wins without a word.** The totals of what the person owed and owned are one fact for the whole return. `factsFor` in `recordCanceledDebt.ts` writes it again with each debt. When the answers for the second debt give other totals for the same day, they replace the first, and both debts are figured with them.
   **Success:**
   - The totals belong to the day. A second answer for the same day with a different total is refused or asked about, and the message names both amounts.
   - The same totals given twice change nothing.
   - A real correction still has a way in: once the person confirms which amount is right, it counts for both debts.
   - Debts canceled on different days still stop with a reason, as now.
   - A return with one canceled debt sees no change, also when the person corrects its totals.

   The answers for Form 982 Part II (`taxAttributes`) are written the same way, one fact again with each debt. That is from reading the code, not from a run. Check it, and if a later answer replaces an earlier one silently there too, close it with the same rule.
