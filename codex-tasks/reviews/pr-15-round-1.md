# Pull request #15, California returns with wash sales or corrected stock basis: round 1

Reviewed at `8f8275163`, branch `codex-job-09`. Push the fix to that branch.

**Close with:** `Review answered: pr-15 round 1`

Cases 1 to 6 come out right, and so did the same two kinds of sale on every sample return. One thing is left: pull request #12 (job 06) answers the same question in the same place, and it goes to the maintainer first.

1. **Two answers to one question.** `correctedBasis` in `schedule-d-ca/mustFile.ts` on `codex-job-06` already takes codes B and W into column (c), in 15 lines. Cases 1, 2, 3 and 6 and their amounts are the same there. The two conflict, and `stockAdjustments.ts` in its place would stop returns that #12 finishes: code BW with a net of 100, code W on a sale of a digital asset, and code W on a sale with no share count.
   **Success:** the pull request stands on jobs 08 and 06 together and has one function for this, #12's. It adds only what #12 lacks:
   - **The dollar.** Price 5,000.50, cost 6,000.50, code W with 123.01: Form 8949 shows a loss of 877, and #12 gives California 876. With cost and adjustment rounded one by one it is 877.
   - **Code W with 0 and a California cost of its own.** The sale breaks even at 5,000 on the federal return, and California's cost is 6,500. #12 lets the whole 1,500 loss through without a word. Yours stops, and that is right.
   - **The stop names the code,** as yours does.

   #12's tests of these sales pass, and so do yours but for the ones that expect a stop where #12 has an amount. Merge `codex-job-06` into `codex-job-08`, push that as `codex-base-09-2`, and make it the base, so the pull request shows its own lines only.

**How to do that within the rules:** `codex-base-09-2` is a new branch, and this note allows it. Make it from the heads `b7ff7651a` (job 08) and `ec65bcbd8` (job 06) in your own worktree. `codex-job-08` and `codex-job-06` themselves get no push. Expect conflicts in two code files, `taxFacts.ts` and `schedule-d-ca/mustFile.ts`, where both sides stay, and in generated files and docs. Then merge `codex-base-09-2` into `codex-job-09`, without a force push, and change the base of pull request #15 to it. `codex-base-09` stays as it is.
