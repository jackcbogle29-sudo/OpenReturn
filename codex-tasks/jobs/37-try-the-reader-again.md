# Job 37: the document reader in the built Windows app, after the settings and the start moved

**Marker line:** `Queue job: 37`. **Branch:** `codex-job-37`. **Waits for:** nothing. **Take it on the Windows computer.**

**Tries:** the maintainer's draft pull request #1207 at `ddbaa7de2`. The same commit is on this fork as `redact-uploads-on-main`.

**Compares with:** the maintainer's `main` at `5ae08f8c7`, for the switch turned off only.

**Read first:** [try-in-the-app.md](try-in-the-app.md) for the rules, and [job 32](32-try-the-reader.md) with [its result](https://github.com/jackcbogle29-sudo/openreturn/blob/004ae9e81/codex-tasks/results/reader-windows/README.md), which is the model for this one. The result's folder is `codex-tasks/results/pr-1207/`.

## Goal

Job 32 saw the reader work at `c7cfce9d6`. Since then the maintainer moved the settings, the start of the app and every screen's state into one place (#1237 to #1245), and two files were merged by hand: the Settings screen and the start. See in the built app that it still holds, and above all that **reading on this computer never turns off without a word**.

## What to see

**A. The six rows of job 32 again,** each once, on the built page and not the dev window: the default, the switch off on `main` and on the branch, `fw2.pdf`, `photo.jpg`, the two screens that refuse, and the restart.

**B. The settings and the start.** On the branch, with the scripted stand-in as the model, on copies of a data folder in which the switch is on:

| What you do | What should be seen |
| --- | --- |
| Turn the switch on, change another setting (the theme), close the app, open it again. Then give Cade `fw2.pdf` before you open Settings | The switch is on. The request holds text and stand-ins, no file and no private value |
| Turn the switch off, restart | It stays off |
| Settings that can't be read. With the app closed, make the read fail in a copy of the database, for example `ALTER TABLE desktop_settings RENAME COLUMN value TO unreadable` | The app does not open its screens. It says "Could not open the local database" and why. It never opens with the switch off, and nothing reaches the stand-in |
| The same copy, with the column named back | It opens, and the switch is on |
| A setting that can't be saved. With the app closed and the switch off, add a trigger to a copy that refuses every write to `desktop_settings`. Open it and turn the switch on | Settings says "The settings were not saved" and why. From that moment files are read here all the same. After a restart the switch shows off, as it was last saved |

**If a private value reaches the stand-in in any row, or the switch is off when the person left it on,** put it first in the result. That is the most important thing this job can find.

**Enough:** both parts, each row once. Leave out the 40-page packet, the damaged pages and the test suites: the maintainer's checks ran them on this commit.

## Start

- **#1230 is still needed.** `main` at `5ae08f8c7` still compares backslash paths, so neither side builds on Windows. Merge `desktop-build-on-windows` (`5bd45f4d1`) into both sides **locally** and don't push that. It merges without a conflict. Don't copy its `cadeBundle.ts` over the file, as earlier jobs did: the maintainer has changed that file since.
- **Install again on both sides.** The maintainer removed a large library (#1238), and old `node_modules` hide mistakes.
- `main` and the branch each need their own build of the kernel, because the branch changes `tauri.conf.json`. Keep the one of `main`: job 38 uses it for every branch.

## Known

**Confirmed by reading** at `ddbaa7de2`: `loadSettings` throws when the read fails, and the start then ends in the message above. A save takes effect in the window before it is stored, and a failed one leaves the notice. `desktop/tests/settingsScreens.test.ts` holds these, with a made-up kernel. **Not run by anyone:** the window on Windows since those changes, and either kind of damage in a real database. The two ways to cause it are suggestions: use a better one if you know it.
