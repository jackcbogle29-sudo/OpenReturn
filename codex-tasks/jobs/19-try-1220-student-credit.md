# Job 19: try #1220 in the desktop app, a student whom the return leaves out

**Marker line:** `Queue job: 19`. **Branch:** `codex-job-19`. **Waits for:** nothing. Job 17 ran the app on the Windows computer: take this one there.

**Tries:** the maintainer's pull request #1220. The same branch is on this fork: `education-credit-for-students-on-the-return` at `a3691c14b`.

**Read first:** [try-in-the-app.md](try-in-the-app.md). It holds the rules, and where the result goes.

## The return

The sample `lini`, plus a second student, Soren, with a Form 1098-T and a student record, who is someone else's dependent. `engine/tests/unit/federal/8863/studentsOnReturn.test.ts` holds both facts.

## What the window should show

| | Before, on `main` | After, on the branch |
| --- | --- | --- |
| `lini` alone | Refund 9,228 | The same |
| With Soren | Ready. Line 29 is 2,000, Schedule 3 line 3 is 2,825, refund 10,228: a credit for someone who is not on the return | Not ready: it asks about Soren (`education.credit_student.soren`), and both credit lines are blank |
| The answer: no credit for Soren (`false`) | Not to be tried: `main` can't read this answer | Ready. Line 29 is 1,000, Schedule 3 line 3 is 1,500, refund 9,228 |

While the question is open, the engine still gives a refund figure, 6,903. Write down whether the window makes plain that it isn't final.


**Confirmed:** the engine gives these amounts at both commits, run on Dec 26. **Not run:** the app.
