# Job READER: finish pull request #5, reading documents in the desktop app

**Marker line:** `Queue job: READER`. **Branch:** `reader-in-desktop-app`, the pull request's own. Its base is `codex-reader-desktop`. **Waits for:** nothing. K1 comes first in line.

**Owns:** the files under "#5" in `hands-off.txt`.

## Goal

The code is written, by its own account, and every suite that runs without a window passed. Two things are left: the maintainer's `main` has moved on, and nobody has seen it work in the app's real window since the changes. Close the first, try the second once, and hand it in. Go on from the branch. The goal, the structure and what must not change are in [reader-in-desktop-app.md](https://github.com/jackcbogle29-sudo/openreturn/blob/codex-reader-desktop/codex-tasks/reader-in-desktop-app.md).

## Taking it

Another chat wrote this branch and has let it go. Its last work is `b791334a3`, from December 24 at 9:15 PM Central. On top of it is an empty commit, `16d5f0917`, "Free for the queue", from December 25 at 7:43 AM. So the job is free, and nothing in the code is newer than this file. Right before you take it, fetch again. If the last commit is anything other than a "Free for the queue", someone is on it: leave this job and take the next one, as QUEUE.md says under "K1 and READER". Take it with an empty commit, "Take queue job READER", pushed without force.

## Success

1. **The maintainer's current `main` is merged in.** At `d8d60ed3` three files conflict: `desktop/README.md`, `desktop/src/ui/App.tsx`, and `desktop/evals/prior-year/inPage.ts`, which he deleted. He moved the evals into a tab of the app: what the branch added to that file has to live where he put it, or go. Every way to start an eval still obeys the saved setting.
2. **With the setting on, nothing leaves as a file.** Look at each call that `main` brought in since `c893d3904`, the evals tab first. It goes through the gate, or it refuses with its reason. A test holds it.
3. **With the setting off,** requests are the same as on `main`.
4. **The real window, tried once.** With `xvfb-run`: a W-2 as PDF, as a picture and as a turned phone photo, the two hostile files, and the packaged app with its own security policy. Measure the longest pause on 40 pages against half a second.
   If the window can't start on your machine, stop after one honest try. Write down the error, the exact commands, and what each check should show, so that a reviewer with a window can run them in ten minutes. Leave the test files ready to run. That counts as done.
5. The suites without a window pass after the merge: both type checks, lint, format, the desktop tests, Cade's unit and integration tests, the Rust tests.
6. The pull request is no longer a draft and has the marker line. Its description says in its first lines what was seen in the real window and what was not.

**Enough:** 1 to 6. No new kind of private value, no new document type, no smaller bundle.

## Two questions in the description, answered

- **Do the Documents page, Analyze a Return and last year's return keep refusing while the setting is on?** Yes. Refusing is safe, and the maintainer designs that step himself.
- **Which web views belong in the release check?** WebKitGTK on Linux. Name macOS and Windows as not run.

## Limits

- Leave `readDocument` as the one way in, the setting off by default, and the security policy no wider.
- Jobs 04 and 15 change `documentAnalysis.ts`, and other jobs add lines to `cade.instructions.ts` and `taxFacts.ts`, on their own branches. Keep your lines there few.
- The rules that find private values stay as they are.

## Known

**Confirmed by reading:** the three conflicts, on `b791334a3` against `d8d60ed3`. **Said in the pull request, not confirmed by a reviewer:** 112 desktop tests, 3,840 of Cade's unit tests and 205 of its integration tests pass; Xvfb could not make its sockets there, and GTK could not start. **Seen once by the first author on Linux, before these changes:** the PDF, the picture and the photo worked in the window.
