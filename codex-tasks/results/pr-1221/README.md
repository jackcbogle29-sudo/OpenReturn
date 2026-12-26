# California bond interest in the desktop app

**wrong in the app** for plain Ledger entry on the branch. The main Ledger comparison is pending.

**Ledger saves the amount and the return keeps asking for it.** On the branch I entered 20000 for `ca_540.schedule_ca.addition.2b` in Ledger → Add Fact. I saw 20,000 in the saved row. Talk to Cade still listed that key under Still Needed, Summary still showed four missing answers, and both requested California amounts were absent. The window gave no explanation of the additional information needed. A person who saved a valid dollar answer would expect it to settle that question or get instructions to complete it.

| Window state | California summary | Form 540 line 17 | Line 64 | Answers needed |
| --- | --- | ---: | ---: | --- |
| Main before an answer | $29,852 owed | $450,000 | $33,360 | 3, no bond question |
| Branch before an answer | Refund —, tax — | Absent | Absent | 4, including the bond amount |
| Branch after entering 20000 in Ledger | Refund —, tax — | Absent | Absent | Same 4 |
| Branch with $20,000 attributed to other states | $31,712 owed | $470,000 | $35,220 | 3 |
| Branch with $0 attributed to other states | $29,852 owed | $450,000 | $33,360 | 3 |

The figures matched the job’s table. Schedule CA line 2b column C showed $20,000 when the full amount was taxable. The $1,860 tax difference agrees with $20,000 × 9.3%. All summaries were **In progress** because the same two occupations and phone number were still needed. The branch listed the missing amount by its field key. The extra check of plain Ledger entry on main was interrupted by the desktop disconnect. Its outcome is unverified, so I cannot yet attribute the manual-entry difference to this branch.

## Window evidence

[Before, main](before.png) · [Amount saved in Ledger](ledger.png) · [Still Needed after saving](needed.png) · [Summary after saving](pending.png) · [All from other states](all.png) · [Schedule CA line 2b column C](addition.png) · [Explicit zero](none.png)

## How I checked

- Before · `main` at `d8d60ed365797d32fc52abb577d435bee2514000`
- After · `ca-tax-exempt-interest-asked` at `3c69c5d99bc7cd056da3c8c4026a6c45d801dcc6`

I used synthetic `tcb-ca-006` with the single $450,000 W-2, $20,000 in Form 1099-INT box 8 and an explicit yes for Schedule CA, following `taxExemptInterest.test.ts`. I checked Summary, the inspector in Talk to Cade, Ledger and Forms & PDFs → Line Values. The plain Ledger answer was saved as a number. For the two comparison filings I provided the amount together with `taxExemptInterest: 20000` through the filing store. Those records settled the question. I did not test Cade’s model-driven entry path.

**Windows x64 desktop, December 26, 2026.** I used the actual Tauri debug window with WebView2. The Rust sources were identical on both sides. I built that kernel once with `cargo build --locked --offline --jobs 4` from `desktop/src-tauri` and served each page from its own detached checkout and install.

I verified the commit and local diff, started with ports 1420 and 4445 clear, then matched the listening process IDs to that checkout’s Vite server and my native app. The window reported Tauri and `http://localhost:1420`. I closed only those processes and rechecked both ports between runs.

Every launch used a fresh temporary profile and empty `OPENRETURN_DESKTOP_DATA_DIR`, with `OPENRETURN_KEYCHAIN=off`. I chose **Skip for now**, loaded synthetic facts and decisions through the app’s FilingStore, read back the saved inputs and reopened the returns. No model or API key was used.

**Windows limits.** Both pristine frontends failed `npm.cmd --prefix desktop run build` with `ENOENT` for `nodeFsStub.ts/promises` from Cade’s `db/blobStore.ts`. I applied the same temporary Vite path normalization in `desktop/cadeBundle.ts` to both local copies. It covers resolved paths, importer comparisons and module lookups. This comparison uses those development windows. No workaround or product code is in this report. I did not test installers, PDF export or model responses.

## Verified

On Windows, main calculated California tax without asking about the bonds. The branch showed $35,220 tax for all out-of-state interest and $33,360 for none when supplied the amount and the total. I also saved $20,000 in Ledger on the branch, but the question stayed open and the two Form 540 lines stayed blank.
