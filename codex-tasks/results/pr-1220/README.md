# Education credits for an extra student in the desktop app

**works in the app** with the local Windows workaround described below.

On main, adding a student outside the return raised Lini’s refund by $1,000. The branch waited for an answer and returned to the original refund after I excluded Soren.

| Return and answer | Filing Readiness | Form 1040 line 29 | Schedule 3 line 3 | Federal Refund |
| --- | --- | ---: | ---: | ---: |
| Lini alone, both versions | Ready for review | $1,000 | $1,500 | $9,228 |
| With Soren, main | Ready for review | $2,000 | $2,825 | $10,228 |
| With Soren, branch | In progress, one answer needed | Absent | Absent | $6,903 |
| No credit for Soren, branch | Ready for review | $1,000 | $1,500 | $9,228 |

The summary made the unfinished return clear with an amber **In progress** indicator and a message about the missing answer. The green $6,903 figure carried no provisional label and also appeared on line 35a. Still Needed listed `education.credit_student.soren`. Both credit rows were missing from the populated line tables until I answered. The five observations matched the requested comparison.

## Window evidence

[Main summary](before.png) · [Main line 29](before-credit.png) · [Pending summary](pending.png) · [Still Needed](question.png) · [After the answer](excluded.png) · [Corrected line 29](credit.png)

## How I checked

- Before · `main` at `d8d60ed365797d32fc52abb577d435bee2514000`
- After · `education-credit-for-students-on-the-return` at `a3691c14be4c128932b7a269b3a3b78a6be03018`

I used the synthetic `lini` sample and a copy with Soren’s Form 1098-T and student record as in `engine/tests/unit/federal/8863/studentsOnReturn.test.ts`. I did not add Soren as a dependent. On each side I opened Summary, Forms & PDFs → Line Values and the inspector in Talk to Cade. On the branch I entered `false` for Soren through Ledger → Add Fact, verified that answer was saved and reopened the summary and forms. I did not give main the branch-only answer.

**Windows x64 desktop, December 26, 2026.** I used the actual Tauri debug window with WebView2. The Rust sources were identical on both sides. I built that kernel once with `cargo build --locked --offline --jobs 4` from `desktop/src-tauri` and served each page from its own detached checkout and install.

I verified the commit and local diff, started with ports 1420 and 4445 clear, then matched the listening process IDs to that checkout’s Vite server and my native app. The window reported Tauri and `http://localhost:1420`. I closed only those processes and rechecked both ports between runs.

Every launch used a fresh temporary profile and empty `OPENRETURN_DESKTOP_DATA_DIR`, with `OPENRETURN_KEYCHAIN=off`. I chose **Skip for now**, loaded synthetic facts and decisions through the app’s FilingStore, read back the saved inputs and reopened the returns. No model or API key was used.

**Windows limits.** Both pristine frontends failed `npm.cmd --prefix desktop run build` with `ENOENT` for `nodeFsStub.ts/promises` from Cade’s `db/blobStore.ts`. I applied the same temporary Vite path normalization in `desktop/cadeBundle.ts` to both local copies. It covers resolved paths, importer comparisons and module lookups. This comparison uses those development windows. No workaround or product code is in this report. I did not test installers, PDF export or model responses.

## Verified

In the native Windows window, including Soren on main raised the displayed refund from $9,228 to $10,228. The branch waited for an answer and restored the $9,228 refund after I declined the credit for Soren. I checked both credit lines in the app.
