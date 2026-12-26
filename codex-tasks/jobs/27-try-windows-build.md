# Job 27: does the app build and open on Windows without a patch?

**Marker line:** `Queue job: 27`. **Branch:** `codex-job-27`. **Waits for:** nothing. **Take it on the Windows computer.**

**Tries:** `desktop-build-on-windows` on this fork, at its **newest** commit: fetch right before you start, and name the commit in the result. It is not at the maintainer's yet. If the head is still `4d2a16240`, its test is being fixed: take job 28 first and come back.

**Compares with:** the maintainer's `main` at `f93a302f3`.

**Read first:** [try-in-the-app.md](try-in-the-app.md). It holds the rules, and where the result goes. The result's folder is `codex-tasks/results/windows-build/`.

## Goal

Earlier jobs needed a local patch of `desktop/cadeBundle.ts` to run the app on Windows. This branch is meant to end that. Show it with a clean checkout and the commands that `desktop/README.md` gives, as a person who follows it would.

## What should happen

| On Windows, in a clean checkout, nothing changed by hand | `main` | The branch |
| --- | --- | --- |
| `npm --prefix desktop run build` | Stops with an error: quote it | Builds |
| `npm run desktop` | Write down what happens | The app's window opens, and a made-up return shows its summary |
| `npm --prefix desktop test` | Write down the count, and each test that fails | No test fails that passes on `main`, and the branch's own `cadeBundle.test.ts` passes |

A fresh install is part of a clean checkout. A build of the Rust side may be reused if its source is the same. This job uses no local patch at all: if the branch needs one, that is the finding.

Run `cadeBundle.test.ts` by itself too, and quote its result. At `4d2a16240` its case "this system" used the path rules of Linux and Mac on Windows as well, so it would have failed there. The newer commit should have cured that.

If something else stops the app on Windows, such as a script that starts `npm`, name it with its message. It isn't this branch's to fix.

**Enough:** the table. No installer, and no other system.

**Confirmed by reading:** `main` at `f93a302f3` still compares the two kinds of paths. **Not run on Windows:** this branch, at any commit.
