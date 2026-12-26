# An S corporation health plan in the desktop app

**works in the app** with the Windows workaround below. The plan now gives Gareth a $134 federal refund. On main the summary called the same return ready while showing dashes for both federal amounts.

| Screen or Form 1040 line | Before · main | After · health plan branch |
| --- | --- | --- |
| Summary without the plan | $9,522 tax, $278 refund | $9,522 tax, $278 refund |
| Summary with the plan | Tax —, Federal Refund — | $9,666 tax, $134 refund |
| Filing Readiness with the plan | Ready for review · Every answer is in. | Ready for review · Every answer is in. |
| 13a · Qualified business income deduction | Absent | 5,400 |
| 15 · Taxable income | Absent | 84,500 |
| 24 · Total tax | Absent | 9,666 |
| 35a · Refund | Absent | 134 |

All four requested lines and the control matched the expected comparison. **Forms & PDFs → Line Values** lists populated rows. On main, the list jumped from 12e to 25a and its last numbered line was 33. It showed 35 populated lines, compared with 44 on the branch. Neither summary requested another answer.

## Window evidence

| Before | After |
| --- | --- |
| [Summary with the plan](before-summary.png) | [Summary with the plan](after-summary.png) |
| [Gap after line 12e](before-lines.png) | [Deduction and taxable income](after-lines.png) · [Total tax](after-tax.png) · [Refund](after-refund.png) |

## How I checked

- Before · `main` at `d8d60ed365797d32fc52abb577d435bee2514000`
- After · `s-corp-health-plan-and-qbi` at `6d0540a78fadd74912cd6de7939f8d49f0f99ffa`

**Windows x64 desktop, December 26, 2026.** I used the actual Tauri debug window with WebView2. The Rust sources were identical on both sides. I built that kernel once with `cargo build --locked --offline --jobs 4` from `desktop/src-tauri` and served each page from its own detached checkout and install.

I verified the commit and local diff, started with ports 1420 and 4445 clear, then matched the listening process IDs to that checkout’s Vite server and my native app. The window reported Tauri and `http://localhost:1420`. I closed only those processes and rechecked both ports between runs.

Every launch used a fresh temporary profile and empty `OPENRETURN_DESKTOP_DATA_DIR`, with `OPENRETURN_KEYCHAIN=off`. I chose **Skip for now**, loaded synthetic facts and decisions through the app’s FilingStore, read back the saved inputs and reopened the returns. No model or API key was used.

I opened **Summary** for the synthetic `gareth` control and again for a copy with the plan. The control has $90,000 in W-2 boxes 1 and 5. Following `w2()` and `plan()` in `engine/tests/unit/federal/7206/sCorporationQbi.test.ts`, I changed box 1 to $96,000 and linked the $6,000 plan to Kore Springs Stables’ W-2. Box 5 stayed at $90,000. Both cases used nine decisions, with 30 facts for the control and 31 for the plan. I opened Form 1040 in the plan return and read the line table. The two checkouts used identical inputs with invented area-666 SSNs.

**Windows workaround.** On both untouched snapshots, `npm.cmd --prefix desktop run build` failed with Vite’s `ENOENT` for `nodeFsStub.ts/promises`, imported by Cade’s `db/blobStore.ts`. Both builds passed after the same local change in `desktop/cadeBundle.ts` to normalize resolved paths, importer paths and resolved IDs with Vite’s `normalizePath`. The screenshots show those locally adjusted builds. The workaround is absent from this report branch.

## Limits

I checked the visible summary and line table, without testing PDF export, model intake or installers. The earlier Debian 13 attempt stopped before opening a window. `npm run sandbox` exited 1 on each commit because `cargo build` exited 127 with Cargo missing. I installed no system software.

## Verified

I tried the same synthetic return in the desktop app on main and the health plan branch, using the same local Windows path workaround. The plan now shows a $5,400 QBI deduction, $9,666 tax and a $134 refund where main showed no amounts. Without the plan both versions showed $9,522 tax and a $278 refund.
