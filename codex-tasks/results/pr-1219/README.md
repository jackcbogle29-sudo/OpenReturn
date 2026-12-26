# Community income for separate filers in the desktop app

**works in the app** with the local Windows workaround described below.

Main showed a $925 refund as ready for review. With both spouses’ pay supplied on the branch, the same filer owed $755.

| Texas separate return | Main | Branch |
| --- | --- | --- |
| No split answer | Ready for review. No item requested. | In progress, one answer needed. Still Needed listed `community_property.splits_income`. |
| No split | No question to answer | Ready for review, same amounts as main |
| Yes, Texas | No question to answer | In progress, two answers needed. Still Needed listed `community_property.item.spouse_pay` and `community_property.item.taxpayer_pay`. |
| Both wages supplied | No question to answer | Ready for review. Line 1a $90,000, line 25a $10,500, line 24 $11,255, line 37 $755 owed. |

On main and in the first three branch states I saw Form 1040 line 1a $60,000, line 25a $6,000, tax $5,075 and refund $925. The branch’s amber **In progress** status and count made the missing answers clear. The green refund still looked like a settled amount on its own. It had no provisional label. The inspector listed field keys without a conversational prompt. The tax figures matched the requested comparison.

## Window evidence

[Main summary](before.png) · [Unanswered summary](pending.png) · [Split question](split.png) · [Both pay items requested](pay.png) · [Completed summary](complete.png) · [Form 1040 lines 24 and 25a](withholding.png)

## How I checked

- Before · `main` at `d8d60ed365797d32fc52abb577d435bee2514000`
- After · `community-income-of-separate-filers` at `e1968b034cfeb90eba403bb4ecd513b6753f2243`

I used the identity, address and filing-status facts and all 11 decisions from synthetic `careane`. I left out the community property records and used one $60,000 W-2 with $6,000 withheld. I checked Summary, Talk to Cade → Still Needed and Forms & PDFs → Line Values. On the branch I entered `false` through Ledger → Add Fact, then entered `true` and `TX` on a fresh copy. I verified the saved values. A third copy included both structured community wage records, with $120,000 pay and $15,000 withholding for the spouse. Half the combined wages and withholding are $90,000 and $10,500.

**Windows x64 desktop, December 26, 2026.** I used the actual Tauri debug window with WebView2. The Rust sources were identical on both sides. I built that kernel once with `cargo build --locked --offline --jobs 4` from `desktop/src-tauri` and served each page from its own detached checkout and install.

I verified the commit and local diff, started with ports 1420 and 4445 clear, then matched the listening process IDs to that checkout’s Vite server and my native app. The window reported Tauri and `http://localhost:1420`. I closed only those processes and rechecked both ports between runs.

Every launch used a fresh temporary profile and empty `OPENRETURN_DESKTOP_DATA_DIR`, with `OPENRETURN_KEYCHAIN=off`. I chose **Skip for now**, loaded synthetic facts and decisions through the app’s FilingStore, read back the saved inputs and reopened the returns. No model or API key was used.

**Windows limits.** Both pristine frontends failed `npm.cmd --prefix desktop run build` with `ENOENT` for `nodeFsStub.ts/promises` from Cade’s `db/blobStore.ts`. I applied the same temporary Vite path normalization in `desktop/cadeBundle.ts` to both local copies. It covers resolved paths, importer comparisons and module lookups. This comparison uses those development windows. No workaround or product code is in this report. I did not test installers, PDF export or model responses.

## Verified

In the native Windows app, main showed a $925 refund as ready. The branch waited for a split answer and both pay records when applicable. With community wages and withholding entered for both spouses, it showed $11,255 tax and $755 owed.
