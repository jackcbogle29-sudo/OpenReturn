# Job 25: try the ledger entry of #1221 again

**Marker line:** `Queue job: 25`. **Branch:** `codex-job-25`. **Waits for:** nothing. **Take it on the Windows computer.**

**Tries:** the maintainer's pull request #1221 at its new commit. The same branch is on this fork: `ca-tax-exempt-interest-asked` at `19e67a689`: the fix, with the maintainer's newer `main` merged in.

**Read first:** [try-in-the-app.md](try-in-the-app.md). It holds the rules, and where the result goes. The result's folder is `codex-tasks/results/pr-1221-ledger/`.

## Goal

Job 20 found that a plain amount typed in the ledger was saved and the app went on asking for it. The branch has a fix. See in the real window whether it holds.

## The return

The one of [job 20](20-try-1221-california-bond-interest.md): the couple `tcb-ca-006` with one W-2 of $450,000, $20,000 in Form 1099-INT box 8, and Schedule CA set to yes. Start each entry from a fresh copy without an answer.

Type the answer by hand in **Ledger → Add Fact**, not through the store: category `state_local_tax`, key `ca_540.schedule_ca.addition.2b`, and the plain number. The form starts with the category `identity`, so change it.

## What the window should show

| Typed | The bond question | Form 540 line 17 | Line 64 |
| --- | --- | --- | --- |
| Nothing yet | Open, 4 answers needed | Blank | Blank |
| `20000` | Gone, 3 answers needed | 470,000 | 35,220 |
| `0` | Gone, 3 answers needed | 450,000 | 33,360 |

The three answers left are two occupations and a phone number, as in job 20. Look at Summary, at **Still Needed**, and at the ledger's own row: what does it show for the amount now?

**Enough:** these three rows on the branch. The rest of job 20's table stands, and `main` never asks this question, so it needs no second run.

The merge brought a newer Rust side too, so build it again for this job.

**Confirmed by reading and by a test in the branch:** the app adds the bond total to the number when it saves it. **Not run:** the window.
