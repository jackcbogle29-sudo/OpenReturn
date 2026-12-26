# Windows build and native launch without a patch

**Works in the app.** A clean checkout of the Windows fix built, opened a synthetic return, and passed all desktop tests. Main stopped before setup.

| Command | Main `f93a302f3` | Branch `5bd45f4d1` |
| --- | --- | --- |
| `npm --prefix desktop run build` | Failed with ENOENT | Built 3,976 modules in 1m 7s |
| `npm run desktop` | Native window opened with a Vite error overlay | Native window opened and displayed [the synthetic Summary](summary.png) |
| `npm --prefix desktop test` | 120 passed, 4 failed in 20 files | 125 passed, 0 failed in 21 files |

## What failed on main

The production build reported the following error. The machine-specific directory prefix is omitted.

```text
[vite:load-fallback] Could not load …\desktop\src\shims\nodeFsStub.ts/promises (imported by ../cade/src/mastra/db/blobStore.ts): ENOENT: no such file or directory
```

The native window opened on main. A Vite overlay stopped setup with `Failed to resolve import "node:fs/promises" from "../cade/src/mastra/db/blobStore.ts". Does the file exist?` The dev log also named `formAssets.ts`. The error screen includes local paths, so I left that screenshot out.

All four failing tests on main passed on the branch.

| File | Test | Main result |
| --- | --- | --- |
| `canon.test.ts` | answers from the library, keeps only quotes that trace to it, and saves the turn | Did not match the expected completed turn |
| `canon.test.ts` | reviews a decision in the background when Cade records it | Received null instead of the expected review |
| `mastraFreeCore.test.ts` | sends an uploaded file again on a later turn | Missing uploaded file blob |
| `returnList.test.ts` | removes every row and file of it, and nothing of another return | Missing uploaded file blob |

Running `npm --prefix desktop test -- tests/cadeBundle.test.ts` on its own on the branch printed `✓ tests/cadeBundle.test.ts (1 test) 27ms` and `Tests  1 passed (1)`. Main has no such file.

## How I checked

December 26, 2026, Windows 11 Home build 26300, Node 24.12.0, npm 11.6.2, Cargo 1.101.0.

- Main was pinned to `f93a302f32b55ca0f3bdb6b38effee4797a9df02`. I fetched `desktop-build-on-windows` immediately before the job and tested `5bd45f4d1b200c3dc66440d90a2529aa711c3dcc`.
- I used clean, separate worktrees and fresh locked installs at root and in desktop from the local npm cache. Each installed 427 and 813 packages respectively. Git hooks were disabled for the isolated installs. Both worktrees stayed clean. No path patch or source edits were applied.
- The Rust sources matched, so the runs shared the Cargo target directory. I ran `npm run desktop` from each root in turn, using a fresh data directory and WebView profile with the keychain off. I checked the listeners on 1420 and 4445 belonged to that checkout's launch process tree, the WebView reported Tauri and `http://localhost:1420`, and the ports were clear between launches.
- On the branch, I chose **Skip for now** and inserted a synthetic 2025 return through FilingStore. I read back 18 facts and 13 decisions, then reopened the return and selected Summary. It showed $450,000 in wages, $85,336 owed federally and $29,852 owed in California, with three answers still needed.
- Main never reached a usable return. I did not try an installer, another operating system, the reference library or live models. No keys were used.

## Verified

The clean Windows branch built and opened the synthetic return's Summary with the documented commands. All 125 desktop tests passed, including the Windows path test in a separate run. The pinned main build failed on `node:fs/promises`, and its window showed an import error.
