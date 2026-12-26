# Job 29: deleting a return, when it works and when it fails

**Marker line:** `Queue job: 29`. **Branch:** `codex-job-29`. **Waits for:** nothing. **Take it on the Windows computer.**

**Tries:** the maintainer's pull request #1198 in its new version, `fix-delete-filing-order` on this fork, at its **newest** commit: fetch right before you start, and name the commit in the result. It is being brought up to date with the maintainer's `main`.

**Compares with:** the maintainer's `main` at `f93a302f3`.

**Read first:** [try-in-the-app.md](try-in-the-app.md). It holds the rules, and where the result goes. The result's folder is `codex-tasks/results/pr-1198/`.

## Goal

When a delete fails halfway, a person should lose nothing without knowing it, and a second try should finish the job. See that in the window.

## What the window should show

Use made-up returns with a few answers, a document on file and a second return beside it. Start each row from a fresh copy.

| | `main` | The branch |
| --- | --- | --- |
| **A normal delete** | The return leaves the list, with its rows and its files | The same |
| **The database refuses** | An error. The return stays with its answers, but its file is gone | An error. The return stays, with its answers **and** its file. Once the database works again, a second delete finishes |
| **The file is locked** | An error. The answers are still there. See which files are left | A message says that the answers are gone and not all files, and asks to press "Delete this return" again. The return stays in the list, empty, and no screen shows the old answers |
| **Then a second delete,** with the file free | The return is gone | The return is gone, with its files |

After each step, check three places: the list in the window, the rows in the app's database, and the app's folder of files. The other return must be whole each time.

How to make the database refuse, and how to lock the file, is yours to choose. Do it from outside the app where you can, so that the app's own code runs unchanged, and say what you did. Only in the test's own data folder.

The branch may hold an older or a newer `main` than `f93a302f3`. Don't count a difference that comes from there, and build the Rust side again if its source differs.

Without the fix of job 27, neither side builds on Windows. Apply that fix locally on both, say so, and don't commit it.

**Enough:** the four rows on both sides.

**Confirmed by reading:** `main` deletes the files first and the rows after them, the branch the other way round. **Not run:** the window, on this version.
