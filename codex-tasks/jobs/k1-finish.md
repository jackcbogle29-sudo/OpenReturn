# Job K1: finish pull request #4, Schedule K-1

**Marker line:** `Queue job: K1`. **Branch:** `codex-finish-schedule-k1`, the pull request's own. **Waits for:** nothing.

**Owns:** the files under "#4" in `hands-off.txt`, `engine/src/federal/qbi/DECISIONS.md` with its comments, and `engine/src/state/ca/schedule-d-ca/DECISIONS.md` on this branch.

## Goal

The work itself is done, by its own account: the errors E1 to E25 of [finish-k1.md](https://github.com/jackcbogle29-sudo/openreturn/blob/codex-k1-task/codex-tasks/finish-k1.md) are closed or end in a named stop, and the suites passed. But the pull request is still a draft, so nobody reviews it. Close the few loose ends, and hand it in. This is a short job. Go on from the branch. Don't start again, and don't widen it.

## Taking it

Another chat wrote this branch and has let it go. Its last work is `b72aec2b0`, from December 24 at 8:04 PM Central. On top of it is an empty commit, `ad2e8014a`, "Free for the queue", from December 25 at 7:41 AM. So the job is free, and nothing in the code is newer than this file. Right before you take it, fetch again. If the last commit is anything other than a "Free for the queue", someone is on it: leave this job and take the next one, as QUEUE.md says under "K1 and READER". Take it with an empty commit, "Take queue job K1", pushed without force.

## Success

1. **`npm run decisions -- --check` passes.** It fails on the heading of `schedule-d-ca/DECISIONS.md`, which ends in "(R&TC)" where the script wants "(26 U.S.C.)". `codex-job-08` has the right heading for the same table.
2. **One decision, one number.** `qbi-2` is taken twice. Pull request #2 goes to the maintainer first and keeps `qbi-2`, so the row here, on a partner's self-employment tax, becomes `qbi-3`, with every comment and text that names it. That answers the question in the description. No amount moves.
3. **Every error by its id.** The description has one line for each of E1 to E25: right amount, question, or named stop, and the test that holds it. An id with no test gets one, or is named as open. E16 may stay a named stop.
4. **The success list by its number.** One line for each of the seven points of `finish-k1.md`: where the proof is, or what is missing. For point 2, name the test for each kind of household, with its hand-worked amounts.
5. **What is left, in one list:** the held-back section 1231 loss that loses its kind for next year, the app's window, a live model, and the choices in the task file that a person should look at. They are notes for the maintainer. They don't hold this job.
6. The pull request is no longer a draft and has the marker line.

**Enough:** 1 to 6. If going through 3 or 4 shows a wrong amount, fix that one with a test that failed before. A rarer case becomes a named stop.

## Start and limits

- Don't merge `main`. At `d8d60ed3` it merges without a conflict, and the later cut brings it in.
- **Not this job:** cutting the K-1 work out for the maintainer. This branch stands on older versions of the forms that jobs 06, 07, 08 and 15 have finished since. That is a job of its own, after a review of this one.
- Job 15 changes `recordK1Holding.ts` and `documentShelf.ts` on its own branch. Change those two here only for a wrong amount.
- Run again what your changes can reach. The full suites ran on `b72aec2b0`. If you change only texts and numbers of decisions, name that run and don't repeat it.

## Known

**Said in the pull request, not confirmed by a reviewer:** 374 sample returns, 5 of 5 benchmark returns with 12 known differences, 633 filled PDFs, 21,270 engine unit tests and 9,594 input checks pass. **Confirmed by reading:** the heading, and the two rows named `qbi-2`.
