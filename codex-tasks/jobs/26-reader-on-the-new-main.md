# Job 26: the document reader, on the maintainer's new `main`

**Marker line:** `Queue job: 26`. **Branch:** `codex-job-26`. **Waits for:** nothing. Any computer will do for the code.

**Owns:** every file that pull request #5 changes. No other open job changes code.

## Goal

Pull request #5 (`reader-in-desktop-app` at `b5346de5`) passed review: with the setting on, the app reads a W-2 as a PDF, a scan or a photo on the computer, and the model gets text with tokens in place of private values. Since then the maintainer deleted Cade's and Canon's servers (his #1216), and changed what several calls send and how they stop (his #1217). Bring the reader onto that `main`, `c291e3e9`, so that it fits an app that has no server.

The result goes to the maintainer later, as an update of his open #1207, which this branch holds in full. So write it for a person who has just deleted all of that code, and wants none of it back.

## Success

1. **It works as it did.** With the setting on: a PDF, a picture and a turned photo are read, the hostile files are refused, tokens come back as values on the screen, and no file and no value of the vault leaves the app. With it off, requests are the same as on `main`.
2. **Nothing that he deleted comes back:** no file, no route, no environment file, no server-only branch, no package that only the servers needed. No text of ours speaks of a server that is gone.
3. **His changes are kept.** Compare each conflict with what he meant, not only with what compiles: the addresses that a key may go to, the stop when a return is deleted, the time limit that stops the judges, a studied return's Social Security numbers, the years a filed return can have.
4. **Each way out is looked at again.** List every call that gives a model something, as `main` is now, and say for each: covered, refused with its reason, or holds nothing private. A test holds each one.
5. **Smaller than before.** What only a server used goes, with its tests. The description says how many lines the change had against `d8d60ed3` and has now, apart from fixtures and the lock file.
6. The suites pass that run without a window. `readHere.e2e.ts` passes in the real window where one can open. Where none can, say so, and leave it ready to run: a reviewer has a window.

**Enough:** 1 to 6. No new kind of private value, no new document type, no new wording of the setting.

## Where to look first

- **The switch has lost its home.** `isReadHere`, `setDesktopRedaction` and the guard of running reviews live in `cade/src/mastra/models.ts`, which he deleted. The setting is now the app's alone, so `REDACT_IDS` and the second answer for a server have no reader left. Give what is left one small home.
- **A guard that he may have made needless.** `duringCanon` holds calls back after a timeout, because the judges went on in the background. His Canon client stops them now. If that is so, the guard and "reopen the app" get simpler, or go.
- **The reader's Node half.** `documents/apart.ts`, `readerProcess.ts`, `install.ts` and their like start a process on a server. The app swaps in a Web Worker and what a browser has. Does anything but a test still use the Node side? If not, the swap in `cadeBundle.ts` may go too.
- **Tests that go through a server.** `attachmentHarness.ts`, `scriptedCade.ts` and others import the deleted agents, storage and routes. Keep what they prove about the reader and the tokens, by way of the code that the app runs. Drop what they prove about routes and logs.
- **Analyze a Return** now sends the model a studied return's tax facts with each question, no longer the file. The names and addresses are still in them. Today it is refused while the setting is on. Keep that, and check that the reason it gives is still true: it says that the model gets "the file itself".

## Git

Start `codex-job-26` from `reader-in-desktop-app`, and merge the maintainer's `main` into it, so that the history of #1207 stays. Push `c291e3e9` as `codex-base-26`, and open the pull request against it: it then shows the whole change as he would see it. If his `main` has moved on when you start, take the newer one for both, and say which. Leave out `codex-tasks/`, which has no place in his repository. Don't push to `reader-in-desktop-app` or to `redact-uploads-on-main`, the branch of #1207.

## Known

**Confirmed, by a trial merge of `b5346de5` with `c291e3e9`:** 25 files conflict. He deleted ten of them: `cade/.env.example`, and under `cade/src/mastra` `agents/cade.ts`, `agents/cadeDeductions.ts`, `db/resetUserData.ts`, `index.ts`, `models.ts`, and four in `server/`. The other conflicts are in files that both sides changed. A clean merge proves little here: new files of ours that import deleted ones don't show up as conflicts. About a dozen test files do, and five source files import `models`.

**Against `d8d60ed3`, before this job:** 162 files and 18,742 added lines without tests, fixtures and the lock file.

**Guesses, to check:** that the Node half has no user left, and that the review guard is no longer needed.
