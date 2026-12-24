# Task: finish the document reader in the desktop app

OpenReturn is a tax app that runs on the user's own computer. Its only app is `desktop/` (Tauri: a Rust kernel and a React page). Draft pull request 1207 on the upstream repository adds a reader that turns a PDF or a photo into text on that computer. The model gets the text, with a token such as `[SSN-1]` for each private value that was found. That reader needs Node, and the app's window has none.

This branch holds a first version that runs in the window. Nobody but its author has reviewed it. **Judge it, replace what is wrong, and finish it. Do not start again from nothing.** The plan, the interfaces and the order of work are yours.

## 1. Goal and success

A person turns on "Read documents on this computer" in Settings and gives Cade, the app's tax agent, a W-2. The app reads it and Cade records the right numbers. Neither the file nor a private value that was found leaves the computer.

Test with made-up documents and a scripted model server on localhost. `desktop/e2e/specs/readHere.e2e.ts` has both.

| Check | Done when |
| --- | --- |
| A W-2 as PDF, as a picture and as a phone photo with a turn tag, in the real window, with no network but localhost | Cade answers. The requests hold the amounts, no file and no private value of the W-2. The tool stores the real SSN |
| Hostile files: the two in `cade/tests/integration/hostileFiles.test.ts`, and a small picture of a huge size | Only that page or file is lost. The window answers all the while. A test in the window proves it |
| Setting off | Requests are the same as on upstream `main`, and no reader starts |
| Setting on: Documents page, Analyze a Return, last year's return | Each refuses with its reason and sends nothing |
| Packaged app, with the page inside and no dev server | It opens and reads the same three files under its own content security policy (CSP). **Nobody has tried this** |
| Every command in section 4 | It passes, with no test skipped or made weaker |

## 2. Structure

| Part | Where |
| --- | --- |
| Reader: bytes in, words with their places out, or a refusal | `cade/src/mastra/documents/`, entry `read.ts`, result type `page.ts` |
| Its work, apart from the caller: a process on a server, a Web Worker in the app | `readerJob.ts` there |
| Stand-ins for the three modules that need Node | `apart.ts`, `canvas.ts`, `ocrEngine.ts` in `desktop/src/cadeHost/`, swapped in by `desktop/cadeBundle.ts` |
| Setting; it sets `REDACT_IDS` in the page, and Cade's code follows | `desktop/src/core/readHere.ts` |
| Way in: the unread bytes, and whose return it is | `documentAttachment.ts`, `agent.ts` in `desktop/src/core/` |
| Gate: files become text, values become tokens, then a last check | `streamModelTurn` in `llm.ts`, then `redactRequest.ts` there |
| Way back: real values for the tools, and for the person in the chat | `cade.ts` (`withIdTokens`), `readHere.ts` (`valueShower`) there |

Andrew, the maintainer, plans to design document reading himself, with a provider of its own. Keep the reader easy to swap: one function (`readDocument`), one caller (`forModel.ts`), one plain result type.

## 3. What must not change

- Cade on Node keeps its behavior and its tests. Keep Node out of the shared reader modules.
- The setting is off by default.
- What can't be read is refused. The app never sends the file in its place.
- Reading fetches nothing but files of the app. The CSP gets no wider than on this branch (OCR needs `'wasm-unsafe-eval'`).
- A model call with a person's data goes through `streamModelTurn`, or Cade's own code covers it (Ask, Canon's judges).
- Logs name a fault or a count, never words of a document.
- No new dependency without a reason in the pull request.

Andrew asked for this on December 24. The app is desktop only, and nothing of the deleted `web/` comes back. The reader has to work in the app's window. Merge `main` in, and try the change in the real app with made-up data.

## 4. Where to start

The start is the head of `codex-reader-desktop`: commit `5b469c71f` plus this file. You need Node 24, Rust and about 10 GB of disk. On Ubuntu:

```bash
git clone https://github.com/jackcbogle29-sudo/OpenReturn && cd OpenReturn
git switch --no-track -c reader-in-desktop-app origin/codex-reader-desktop
git fetch https://github.com/captaincole/OpenReturn main     # read only; then merge FETCH_HEAD
sudo apt-get update && sudo apt-get install -y build-essential libwebkit2gtk-4.1-dev librsvg2-dev libxdo-dev libdbus-1-dev xvfb
npm run install:all
npm --prefix desktop run build                               # the Rust build reads the built page
(cd desktop/src-tauri && cargo test --locked && cargo build --locked)

npm run typecheck && npm run lint && npm run format:check
npm -w cade run test:unit && npm -w cade run test:integration
npm --prefix desktop run typecheck && npm --prefix desktop test
xvfb-run --auto-servernum npm --prefix desktop run e2e       # the real window; pictures in desktop/.scratch/e2e

OPENRETURN_DESKTOP_DATA_DIR=$(mktemp -d) OPENRETURN_KEYCHAIN=off npm run desktop    # by hand
```

- After the merge, the app opens the person's own returns unless `OPENRETURN_DESKTOP_DATA_DIR` names another folder. **Always set it.**
- If your machine loses the network after set-up, do all installs and the first `cargo build` in set-up.
- First read `desktop/README.md`, and of `AGENTS.md` "The desktop app", "ID redaction" and "Pull requests".
- `npm --prefix desktop run e2e:intake` needs a model key. List it as not run.

## 5. What is known

**Confirmed by reading the code**
- Upstream `main` at `931975ae6` conflicts with this branch in `agent.ts` and `returnStudy.ts` (`desktop/src/core/`). In `agent.ts` keep the new trace around the call, and still pass `userId` and the system text as a list. Without `userId`, every request is refused while the setting is on.
- The new trace and app log (`trace.ts`, `appLog.ts`) send nothing: they write to the app's own database. The trace keeps a typed message as typed, as the chat table already does. The rest of it holds tokens while the setting is on. No change is needed.
- `cadeHost/canvas.ts` decodes a whole picture before it checks the pixel limit. Node checks first.
- No test covers the window's limits on the parts and canvases of a page, or a phone photo in the window. `desktop/tests/readHere.test.ts` uses a made-up worker.
- The window tests load page modules from the dev server (`/src/...`). A packaged app has no such paths: use the screen, the `invoke` helper, and the pictures in `cade/tests/fixtures/halvorsen_ng_2024/pictures/`.
- A pull request on the fork starts no checks: `gates.yml` runs for base `main` only. What you do not run, nobody runs.

**Seen once by the author on Linux (WebKitGTK 2.52), not repeated**
- The PDF, the picture and a 12-megapixel photo (8 seconds) worked, with 2 requests each.
- The window's decoder is not Node's, so OCR text differs in some letters. On 21 pictures, 494 numbers of three or more digits agreed, but for one "$". One fax is refused that Node reads.
- Two hostile PDFs of 3 to 4 KB first filled 9 GB and ended the page. With the limits: 2 to 5 seconds, 1.3 GB, one page lost.

**Guesses: test them**
- The reader needs Safari 16.4 or later (a canvas in a worker, WebAssembly SIMD). The build target says `safari16`.
- The window tests may not run under the app's CSP, because the dev server gives them the page.
- `npm --prefix desktop run tauri:build -- --debug --no-bundle` should make an app with the page inside that a test can still drive. It writes over the binary of `e2e`: run `cargo build --locked` again after it.

| Open problem | Part of this job? |
| --- | --- |
| Merge upstream `main` | Yes, first. Name the commit |
| Packaged app never run | Yes, on Linux at least |
| Pixel limit after decoding; the missing window tests | Yes |
| Private values are found on the page's own thread, and the time was never measured | Yes. Measure a 40-page PDF. If the window stops for more than half a second, fix it |
| A web view too old for the reader | Yes: a clear refusal, no hang. Make the build target and the docs agree |
| Plan titles and tool rows of the chat show tokens | Yes, last |
| macOS and Windows never tried | Only if you have one. Else list them as not run |
| A page can't limit a worker's memory | No. Add a limit only for an attack that you can show |
| Documents page, Analyze a Return and last year's return refuse | No. Refusing is safe, and Andrew designs that step |
| The built page grew by 8 MB, to 46.8 MB | No. Report it if it grows more |
| Values that are missed: names and employers most of all, digits with no label, misread scans (`cade/README.md`, "What is not covered") | No. Leave the rules that find them as they are. Report a new kind of miss |

## 6. Hand in

- Work on your own new branch. Open one pull request on `jackcbogle29-sudo/OpenReturn` with base `codex-reader-desktop`.
- **Never open a pull request, an issue or a comment on `captaincole/OpenReturn`.** Do not link to its pull requests or mention anyone there: a link shows up on the other side.
- Put your plan in the pull request first, then go on without waiting. If a question blocks one part, finish the others.
- At the end it holds the plan, what you kept and replaced and why, what you ran with results, what failed, what you saw in the app, what you did not run, screenshots, and questions for the owner. It may be longer than the 250 words of `AGENTS.md`.
- Never use a real tax document, real personal data or a real model key.
- Leave this file as it is. It is removed before anything goes upstream.
