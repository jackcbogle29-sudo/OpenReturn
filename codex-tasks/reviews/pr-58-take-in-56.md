# Pull request #58, California's rules in a skill: take in round 2 of #56

**On hold** ([why](../texas-paused.md)). It opens when round 2 on #56 is reviewed as fit. The queue will name that head.

#58 stands on #56. The live run in [job 65](../jobs/65-california-real-conversation.md) must use the final words of both.

**Close with:** `Review answered: pr-58 takes in pr-56 round 2`

1. Merge the head of `codex-job-61` into `codex-job-61b`, as an ordinary merge. No rebase, no force.
2. Both branches change `cade/src/skills/texasResident.ts`. #58 changed one sentence there, the correction from Texas to California. Keep that sentence from #58 and everything else from #56.
3. **Success:** against the new head of #56, #58 shows the same change as before, and nothing of the four new sentences is lost. The `cade` tests of both pass. `california-resident` is still word for word what it was.
4. Push the new head of #56 as `codex-base-61b-2` and make it the base of #58, so that the pull request shows only its own change.

No other change. It needs no app and no key.
