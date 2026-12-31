# Pull request #49, California tax on other states' bond interest: round 1

Reviewed at `d03fe4997`, branch `ca-tax-exempt-interest-asked`. Push the fix to that branch.

**Close with:** `Review answered: pr-49 round 1`

The tax is right and needs no change. All rows of the job's table match, worked by hand and run. Both of the maintainer's points hold. All 362 samples keep every line and question. Of 104 Form 540 samples turned into Form 540NR returns, none waits with nothing asked. What is left is two tests that run into their time limit.

1. **Cade's interest test times out in the suite the merge gate runs.** `npx vitest run tests/integration` in `cade/`, on 4 shared cores:
   - This branch, twice: 70 of 71 pass. "stores numeric C and E answers against the net total in just this filing" stops at 5.5 and 5.6 seconds, over the default limit of 5.
   - Upstream `main` at `4079b3d58`, same machine and load: 67 of 67 pass, the slowest test at 2.3 seconds.
   - This branch with `--testTimeout=20000`: 71 of 71 pass.

   It failed the same way in a tree with all eight jobs joined, with nothing else running: 377 of 378 Cade tests pass.

   Alone, the test takes 3.7 to 3.9 seconds, so a run of the one file does not show it. "asks again after a direct edit" took 4.4 seconds in the suite and is close too.

   **Success:** no test in `cade/tests/integration/caExemptInterest.test.ts` can fail because its machine is busy. Three runs of the whole Cade integration suite pass, and what the tests check stays the same.

2. **The moved desktop test has the same weakness.** `desktop/tests/unit/core/ledgerInterest.test.ts` takes 2.9 seconds alone. Run with the rest of `tests/unit/core` and `tests/unit/engine` on a busy machine it stopped at 7.5 seconds, over the default limit of 5. The other desktop tests that evaluate a whole return (`engineWorker.test.ts`, `returnBalance.test.ts`) state a limit of 15 seconds and passed in the same run.

   **Success:** the test passes in that run, with a limit like its neighbors'.

**Before the marker line goes in:** the self-review and the description in the maintainer's new form, as "The pull request" in [QUEUE.md](../QUEUE.md) says.
