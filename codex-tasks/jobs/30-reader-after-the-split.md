# Job 30: the document reader, after the maintainer split his desktop files

**Marker line:** `Queue job: 30`, added to the description of pull request #29 on this fork. **Branch:** `codex-job-26`, the pull request's own. **Waits for:** nothing, but it comes after the tries in the app. Any computer will do.

**Owns:** what job 26 owned. No other open job changes code.

## Goal

Job 26 is handed in at `6807635fb`. While it was under way, the maintainer split the desktop's large files into small ones (his #1228 and #1229). Bring his `main`, `ab6820b9b` or newer, into the branch. A reviewer reads the whole change after that, not before.

## Success

1. **His split stays as he made it.** Our lines go to the small file that now holds the part they belong to. No old large file comes back, in whole or in part.
2. **His limits hold for our files too:** 400 lines a file, and 50 lines a function, 100 in a screen. `eslint.config.mjs` now checks that in `desktop/`, tests apart. No switched-off rule.
3. **Nothing else changes.** The reader does what job 26 says that it does, with the setting on and off. The list of the calls that give a model something still holds: his split moved some of them, so go through it once more.
4. The same suites pass as in job 26. The description names the new commit, the new counts, and what did not run. It still holds `Queue job: 26`.

**Enough:** 1 to 4. No new feature and no other clean-up.

## Git

Take the job with an empty commit on `codex-job-26`, "Take queue job 30", pushed without force. Merge `main`, don't rebase. Then push the `main` that you merged to `codex-base-26` too, so that the pull request shows only our change. That is a move forward and needs no force.

## Known

**Confirmed by a trial merge of `6807635fb` with `ab6820b9b`:** five files conflict, all under `desktop/src`: `core/agent.ts`, `core/filingStore.ts`, `core/tools.ts`, `ui/App.tsx`, `ui/ChatWorkspace.tsx`. The settings screen is split as well (`ui/modelSettings/`), and it merges without a conflict: check that our switch is still where a person finds it.
