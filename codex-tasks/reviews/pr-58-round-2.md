# Pull request #58, California's rules in a skill of their own: round 2

Reviewed at `eeda7066d`, branch `codex-job-61b`. Push the fix to that branch. It is one clause. It needs no app: leave the open window of job 64, its checkout and its dev server alone.

**Close with:** `Review answered: pr-58 round 2`

What holds: the combined question sends Cade to `california-resident` before he asks, only when California files. Both moved blocks are still byte for byte the base's. No California key is back in the main prompt. The new test fails for each of seven ways to break the pointer. The amounts in the description are right.

1. **The card fee rule now covers federal payments only.** Before, the bullet said: "When California files, one question covers both. Category `estimated_payments`, amounts without a card's processing fee". The fee rule followed the question for both returns. Now it says "Record **federal** payments in category `estimated_payments` without a card's processing fee". The California bullet in the skill names the category but says nothing of a fee: "Record each total they paid". So no words tell Cade to leave the fee out of a California payment.

   The Franchise Tax Board's card page names a 2.3% service fee ([Pay by credit card](https://www.ftb.ca.gov/pay/credit-card.html)). Someone who paid $500 by card says "$511.50". Run on finished `alex`: 500 gives line 72 $500 and a refund of $497; 511.50 gives $512 and $509. Nothing on the return shows it. Small and rare, but this pull request promises to change no rule, and the run with a real model must use the final words.

   **Success:** the payments bullet says that a card's processing fee is left out of both returns' payments. The moved text and the rest of the bullet stay as they are. The pointer test still passes.

2. **The description, when it goes to the maintainer.** "Before forwarding, compare the same model ..." is an instruction to ourselves. Leave it in for now.
   **Success:** after [job 65](../jobs/65-california-real-conversation.md) that sentence is replaced by what the run showed.

**Before the marker line goes in:** bring the self-review and its receipt up to date, as "The pull request" in [QUEUE.md](../QUEUE.md) says.
