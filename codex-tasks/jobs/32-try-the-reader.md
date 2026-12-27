# Job 32: the document reader in the desktop app, on Windows

**Marker line:** `Queue job: 32`. **Branch:** `codex-job-32`. **Waits for:** nothing. **Take it on the Windows computer.**

**Tries:** pull request #29 on this fork, branch `codex-job-26`, at `c7cfce9d6`. It has passed its review. Its own window has only been open on Linux.

**Compares with:** the maintainer's `main` at `ab6820b9b`, for the switch turned off only.

**Read first:** [try-in-the-app.md](try-in-the-app.md). It holds the rules, and where the result goes. The result's folder is `codex-tasks/results/reader-windows/`.

## Goal

A person on Windows turns on **Read documents on this computer**, gives Cade a W-2, and the file never leaves the computer. See that in the real window, and in what the app sends to the model.

## What to see

The model is a scripted stand-in on this computer that keeps every request it gets. `desktop/e2e/specs/readHere.e2e.ts` on the branch has one, and does the "on" part of this table in the real window. If it runs on Windows, use it. The files are made up and in the repository, under `cade/tests/fixtures/halvorsen_ng_2024/`: `pdfs/fw2.pdf` and `pictures/photo.jpg`. Use no other person's data.

| Step | What should be seen |
| --- | --- |
| New, empty data folder. Open **Settings**, section "Your Documents" | The switch is off |
| Switch off. Give Cade `fw2.pdf` in a new made-up return, on `main` and on the branch | The same on both: the file's page goes to the model as before, and no notice about local reading |
| Switch on. A second new return on the branch, with `fw2.pdf` | The request holds the text, with 148,500 and 22,847 and a stand-in such as `[SSN-1]`. It holds no file and no picture, and none of the W-2's names, addresses, employer number or Social Security number. The ledger gets the real number, and the chat shows only its last four digits |
| Switch on, `photo.jpg` | The same. Note how many seconds it takes |
| Switch on. The Documents page and **Analyze a Return**, each with `fw2.pdf` | Both refuse, say why, and nothing reaches the stand-in |
| Close the app and open it again on the same data folder | The switch is still on |

**Use the built page for the "on" steps.** A dev server doesn't apply the app's security policy, and the reader needs a change to it (`'wasm-unsafe-eval'` in `tauri.conf.json`). The README's "Test it" section says how to build it. Its commands are for a Linux shell. If the built page can't be tried on Windows, use the dev window, say so, and say what stopped it. The reader also needs a web view of the Chromium 128 generation or later: give the version of WebView2.

Without the fix of job 27, neither side builds on Windows. Apply `desktop/cadeBundle.ts` from `desktop-build-on-windows` (`5bd45f4d1`) on both sides, say so, and don't commit it.

**Enough:** the six rows, each once. This job is meant to be small. Skip the 40-page packet, the damaged pages and the other test files: they are tested already.

**If a private value does reach the stand-in,** say which kind and from which file. That is the most important thing this job can find.

**Confirmed:** by reading the branch at `c7cfce9d6`: the default, the texts, the two screens that refuse, and what the window test checks. **Not run:** any of this on Windows. A guess: the page's worker and its picture reading behave in WebView2 as they do on Linux.
