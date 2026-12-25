# Queue for Codex

This branch, `codex-queue`, holds work for Codex on `jackcbogle29-sudo/openreturn`. It holds no code. Fetch it again before each job: jobs and review notes are added and reordered here.

## What to do each time

1. `git fetch origin` and read this file from `origin/codex-queue`.
2. Count what is taken (see "Taking work"). If three are taken by others, do nothing.
3. Take the first open **review note**. If there is none, take the first open **job** that isn't taken and doesn't wait for another. Read its file in full.
4. Finish it: code, tests, a pull request on this fork that is not a draft, with the marker line.
5. Go back to 1. Don't ask whether to go on.
6. When nothing is open, stop and say so in one line. A later check starts at 1 again.

**At most three at once, each finished before its slot takes a new one.** If you run low on your usage limit, finish the work in hand and start nothing new. Two finished jobs are worth more than ten started ones.

## Review notes, in this order

| Note | Pull request | Owns | Marker line that closes it |
| --- | --- | --- | --- |
| [reviews/pr-3-round-1.md](reviews/pr-3-round-1.md) | #3, student credit | `federal/8863`, the Form 1098-T skill | `Review answered: pr-3 round 1` |
| [reviews/pr-6-round-1.md](reviews/pr-6-round-1.md) | #6, care costs | `federal/2441` | `Review answered: pr-6 round 1` |
| [reviews/pr-7-round-1.md](reviews/pr-7-round-1.md) | #7, community income | `federal/1040/communityProperty.ts`, `federal/8958` | `Review answered: pr-7 round 1` |

The three are on separate branches and can run together.

## Jobs, in this order

| Job | File | Marker line that closes it |
| --- | --- | --- |
| 03 California tax on other states' bond interest | [jobs/03-ca-municipal-interest.md](jobs/03-ca-municipal-interest.md) | `Queue job: 03` |

More jobs are being added below 03.

## When something is open or done

The state lives in the pull requests on this fork. Nobody ticks anything here.

- **A review note is done** when the description of its pull request has the note's marker line and the pull request is not a draft.
- **A job is done** when a pull request on this fork that is not a draft has the job's marker line in its description. A closed or merged one counts too.
- **Waiting for a person:** if a choice is not yours to make, write the question and the options at the top of the description, add the line `Waiting for an answer: yes` beside the marker line, and go on to the next job. It counts as done until a review note answers it.
- If the work of a note turns out to be done already, check it against the note, add the marker line, and go on.

## Taking work

Several agents may work from this queue at the same time. The first push wins.

- **A new job** is taken by its branch, `codex-job-<number>`. Before you write code, commit something on it, push it, and open its pull request as a draft with the marker line.
- **A review note** is taken by an empty commit on the pull request's own branch, "Take review pr-<number> round <round>", pushed before you write code.
- **If the push is refused, or the branch is already there, someone else has it.** Never force it. Fetch again and take the next one.
- **It stays yours while you push.** Push at least once an hour. Work that is not done and has had no push for three hours is free again: take it over with a commit that says so, and go on from what is there. Never start it over.
- **Each agent has its own worktree and its own install.** A linked `node_modules` runs the tests on another agent's code.
- **Stay in the files that the job owns.** Its file lists them. If you need a file that another open job owns, make the smallest change there and name it in the pull request.
- Generated files (`docs/coverage.md`, `docs/form-graph.md`, `desktop/src/data/form-graph.json`, `docs/rule-decisions.md` and the like) may differ between jobs. Make them again on your own branch and expect to make them again later.

## Rules for every job

- **Only this fork.** Never open, comment on or push to anything in `captaincole/OpenReturn`. Fetching its `main` is fine.
- **Never write to** `codex-queue`, `main`, or a branch that a job names as a source. A review note's own pull request branch is yours to push to.
- **New branches.** A new job starts from the maintainer's current `main`, unless its file says otherwise. This fork's own `main` is old. Push the commit you started from as `codex-base-<job number>`, and use it as the base of the pull request, so the pull request shows only the job's changes.
- **Hands off.** Pull requests #4 (Schedule K-1) and #5 (reading documents in the desktop app) are being written in other chats. Don't change a file that `git diff --name-only origin/codex-k1-task...origin/codex-finish-schedule-k1` or `git diff --name-only origin/codex-reader-desktop...origin/reader-in-desktop-app` lists. If a job can't be right without one, leave that part out, and write in the pull request what has to change there. A job's file names the exceptions.
- **`AGENTS.md`** holds the house rules. Follow it and don't change it. A choice in a `DECISIONS.md` stays: if the official text says it is wrong, say so in the pull request.
- **The rule comes first.** Work it out from the official form, instructions or law before you read the code's reasoning, and quote it. Work expected amounts out by hand before the engine runs. Never copy an engine amount into an expected value.
- **A test that fails first,** for each fault, then the fix.
- **No silent wrong number.** What the engine does not know, it asks or names as a stop. No default that hides a missing answer. No needless question or stop either: people the job is not about get the same return and the same questions as before.
- **Public repository.** Only made-up people, and numbers that can't be real. Name no user, reviewer or other private person.
- **Small.** The smallest change of the same quality. An error outside the job goes in the pull request as a note, not in the code.
- **What the job files say is a lead, not a fact,** unless it is under "Confirmed". Check it on the code you start from.

## The pull request

Written for a maintainer who has five minutes: **Before** and **After** in plain words with one worked example, what changed, what you ran with counts, **what did not run**, what you left out, and the marker line. End with a verdict: right, right after changes, or not finished and why.

Run: the new tests, every sample return (`npm test`), the unit and integration tests your change can reach, `npm run test:inputs` and `npm run test:pdf` for the samples it touches, `typecheck`, `lint`, `format:check`, and `npm run decisions -- --check`. Setup is as in [check-tax-fixes.md](https://github.com/jackcbogle29-sudo/openreturn/blob/codex-check-tax-fixes/codex-tasks/check-tax-fixes.md#setup).
