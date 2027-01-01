# Pull request #58, California's rules in a skill of their own: round 1

Reviewed at `61fc5ba33`, branch `codex-job-61b`. Push the fix to that branch. It needs no app: leave the open window of job 64, its checkout and its dev server alone.

**Close with:** `Review answered: pr-58 round 1`

What holds: both moved blocks are byte for byte what the base sends, in one place each. The other skills, the deductions conversation and every tool are unchanged, the Texas correction apart. The skill comes whole in one call and stays in a conversation of 400 messages. The five named pointers lead to it. One pointer is missing. Fix it before the run with a real model, because that run must use the final words.

1. **The payments question still asks for California, but no longer says how to record it. Silent, wrong money.** The main prompt lists "Federal payments" under "These need no skill". That bullet still says "When California files, one question covers both." The California keys stood in the next bullet and are now in the skill. The only payment key left beside the question that takes a name of its own is `estimated_tax.payment.<slug>`.

   Run in the app's store: finished `alex`, $500 paid to California.

   | Recorded as | Tool | Federal refund | California |
   | --- | --- | --- | --- |
   | `ca_payments.estimated_tax` (right) | takes it | $585 | refund $497 |
   | `estimated_tax.payment.ca-q1` | takes it | **$1,085** | owes $3 |
   | `ca_estimated_tax` | takes it | $585 | owes $3 |

   Each of the other moved questions and defaults is on the pending list until it is recorded. A California payment is on no list, so nothing shows that it was missed or put on the wrong return. A Californian who is halfway through can reach this question with nothing else Californian open.

   **Success:** where the main prompt asks one question for both, it sends Cade to `california-resident` for California's half before he asks. No California key returns to the main prompt, and the moved text stays as it is. A test fails when that pointer is gone.

2. **The description.** "Risk" leaves out point 1, the only silent one. And the intakes of Alex and Madison can't show a forgotten skill: both say county, mailing address, coverage and "no use tax" in their first message, and no check looks for the skill. Both can pass without it.
   **Success:** the text names the payment risk, and says that the hold also needs a Californian who volunteers nothing, and a return that was under way before the change. We run them.

Not needed: a guard in code. If the real run shows a miss, `get-case-state` can name the skill whenever the residency on record is `full_year`. A hint tied to the pending keys would miss the payments.

**Before the marker line goes in:** bring the self-review and its receipt up to date, as "The pull request" in [QUEUE.md](../QUEUE.md) says. The run with a real model is [job 65](../jobs/65-california-real-conversation.md), which opens after this round. Write in the pull request that it is still to come.
