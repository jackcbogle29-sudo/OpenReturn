# Trying a change in the desktop app: the rules for jobs 17 to 25, 27 to 29, 32, 37 and 38

The maintainer asked that every open pull request be tried in the desktop app, and that its description says what was seen. Eight open ones have not been: their tests ran, the app's window did not. Each job tries one of them. **These jobs change no product code.**

## Success

Someone who reads the result knows, without running anything, whether a person who uses the app would see the right thing.

1. **The real window.** The desktop app itself runs from the pull request's branch, at the commit that the job names. If the branch has moved, use the newer commit and say so. A test run, a page in an ordinary browser or rendered HTML does not count. The app's real window on a virtual display does count: say that it was one.
2. **A made-up return that reaches the change.** The job names one that the tests use already. No real person's documents or returns, and never the app's normal data folder: use a new, empty one (`desktop/README.md` and `desktop/scripts/sandbox.ts` show how).
3. **Before and after.** The same return in the app from the maintainer's `main` at `d8d60ed3`, which has moved on since, and from the branch. Jobs 27 to 29, 32, 37 and 38 name a newer `main`: use the one that the job names. One build of `main` can serve several jobs.
4. **What the window showed,** in plain words, screen by screen: the summary, what is still needed, and the form lines the job names. Give the amounts as shown. Then what differs from the job's table, if anything.
5. **Pictures** of the main moments, before and after, where the computer allows it. Look at each one before you push it: made-up data only, and no other window, account name or key in sight.
6. **What could not be tried,** and why.

**Enough:** the job's table, once on `main` and once on the branch. Don't test the rest of the app.

## Getting the return into the app

How is yours to choose. The app's window tests (`desktop/e2e`) put facts and decisions into the running app through its own store, and that is fine here: these jobs are about what the app then shows. Say which way you took. What a person can do by hand in the window, such as answering a question with yes, no, an amount or a word, do in the window if you can.

**No model is needed,** except where a job says so. Use no model key that you find on the computer, and buy nothing. A model that runs on the computer already is fine, and so is a small scripted stand-in. If you use one, say so, because a stand-in shows only that the path works, not what a real model would say.

## Where the app runs

**Take these jobs on the Windows computer.** Job 17 got the real window open there, on both sides, with nothing left to install. [Its result](https://github.com/jackcbogle29-sudo/openreturn/blob/68a1e20f8/codex-tasks/results/pr-1224/README.md) says how, and is the model for the others. The Linux cloud machine can't run the app: it has no Rust. Don't install it there. An agent on that machine leaves these jobs alone.

The Rust side is the same at `d8d60ed3` and on the branches of jobs 17 to 24, so one build of it serves them all. Jobs 25 and 27 to 29 have a newer one, the same for all four and for `f93a302f3`: build it once more for them. Job 32 needs its own build on the branch. Jobs 37 and 38 need a new one again, and say so.

## One app at a time on one computer

The app's debug build loads its page from a dev server on a fixed port, and `desktop/scripts/sandbox.ts` uses a server that answers there already. So a second worktree on the same computer can show the **other branch's** code without a word. Before you write down what a window shows, make sure that its page comes from your worktree at your commit, and say in the result how you know. If two jobs share a computer, only one has its app open at a time: the other gets its facts ready, or waits. Close only what you started yourself.

## Windows

At `d8d60ed3`, `desktop/cadeBundle.ts` compares paths with backslashes to Vite's paths with forward slashes, so the app doesn't build on Windows. The same is true of `f93a302f3` and of `5ae08f8c7`. That is confirmed by reading, and was seen in an earlier run on Windows. The local fix that worked then is in `windows-validation-handoff.md` on `codex-windows-validation-handoff-20261225`. Use it to run the app, on both sides, and say so in the result. Job 27 alone goes without it. **Keep it out of every pull request branch.**

If the computer lacks system software that the app needs, don't install it. Name it in the result: that is a person's choice.

## If something is wrong

Describe it: what you did, what the window showed, what you expected and why. Check the same steps on `main`, so it is clear whether the pull request caused it. Then stop. Don't fix it in this job, and don't touch the branch.

## Where the result goes

- Branch `codex-job-<number>`, from the maintainer's `main`, with `codex-base-<number>` as its base on this fork. It holds only `codex-tasks/results/pr-<number of the maintainer's pull request>/`, or the folder that the job names: a `README.md` and the pictures.
- A pull request **on this fork**, not a draft when done. Its description holds the marker line `Queue job: <number>` and starts with one of three verdicts: **works in the app**, **wrong in the app**, or **could not be tried**.
- The `README.md`: the verdict, the computer and system, the date, the commits on both sides, any local change, the steps, a table of what the window showed before and after, the pictures, what could not be tried. Last, two or three plain sentences that could stand under "Verified" in the maintainer's pull request.
- **Nothing goes to `captaincole/OpenReturn`:** no comment, no edit of a description, no push. A person passes the result on.

The list of test runs under "The pull request" in [QUEUE.md](../QUEUE.md) does not apply here, since no code changes.
