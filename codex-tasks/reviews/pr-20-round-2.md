# Pull request #20, a mover's California amount: round 2

Reviewed at `fffc7f2a1`, branch `codex-job-16`. Push the fix to that branch.

**Close with:** `Review answered: pr-20 round 2`

Round 1 is done. On `nildra`, deleting the second W-2 opens the question for line 1a again, and 36,000 gives 1,877. All 143 desktop tests pass.

1. **Deleting the empty row brings the old answer back.** After the W-2 is deleted, the ledger shows an empty row for the California amount, with a Delete button. Pressing it makes the 56,000 count again: line 74 is 2,987, and nothing is pending. I ran it.
   **Success:** an amount that was taken back stays taken back, whichever row is deleted, until the person answers again. The empty row can still be deleted when no older answer stands behind it. The person's earlier answers stay in the history.

**One fix for both.** Pull request #4 has the same fault as point 2 of its round 1: its emptied credit and Form 592-B rows. Write the rule once, in `removeFacts` of `filingStore.ts`, for any answer that the app has taken back and not for a list of keys. Use the same code on both branches, so that they join without a choice between two versions.

**From the queue: this branch owns that code.** Write it here, and #4 copies it. So keep it free of anything that only a mover's return has: the rule for a taken-back answer stands on its own, next to the call that finds the California amounts to ask again. Push it as a commit of its own, as early as it is right, and name that commit in the description. Don't write to #4's branch.
