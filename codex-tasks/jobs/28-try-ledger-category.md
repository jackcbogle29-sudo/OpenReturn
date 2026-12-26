# Job 28: an answer typed in the ledger under the prefilled category

**Marker line:** `Queue job: 28`. **Branch:** `codex-job-28`. **Waits for:** nothing. **Take it on the Windows computer.**

**Tries:** `ledger-answer-category` on this fork, at `25766e8bf`. It is not at the maintainer's yet.

**Compares with:** the maintainer's `main` at `f93a302f3`.

**Read first:** [try-in-the-app.md](try-in-the-app.md). It holds the rules, and where the result goes. The result's folder is `codex-tasks/results/ledger-category/`.

## Goal

**Ledger → Add Fact** starts with the category `identity`. The engine reads some answers only under another one, so on `main` such an answer is saved and doesn't count. See in the window that it counts on the branch, with the category left as it is.

## What the window should show

Type each answer by hand in Add Fact. Change only the key, the value and the source, and leave the category alone.

| Return, and what to type | `main` | The branch |
| --- | --- | --- |
| The sample `nesta` without its fact `additional_taxes.section_409a_interest`. It is not ready, asks for that key, and Form 1040 line 24 is blank. Type `1180` | The question stays, line 24 stays blank | The question is gone, the return is ready, line 24 is 224,891 |
| `nesta` without `additional_taxes.section_4985_stock_compensation`. It is ready, with line 24 at 214,891. Type `50000` | Still ready, still 214,891: the tax is 10,000 too low, without a word | 224,891 |
| `tcb-ca-006` with one W-2 of $450,000 and Schedule CA set to yes, no other income. Type `20000` for `ca_540.schedule_ca.addition.2b` | Form 540 line 17 stays 450,000, line 64 stays 33,360 | 470,000 and 35,220 |

Look also at the category that the ledger's row shows after each entry. Then type one ordinary answer that needs no special category, such as `identity.occupation`, and check that it counts on the branch as on `main`.

Without the fix of job 27, neither side builds on Windows. Apply that fix locally on both, say so, and don't commit it.

**Enough:** the three rows and the ordinary answer.

**Confirmed:** the engine gives the amounts for `main`, and gives the branch's amounts when each fact has its right category, run at `f93a302f3` on Dec 26. In `nesta` the refund and the amount owed are blank for another reason, on both sides. **Not run:** the window.
