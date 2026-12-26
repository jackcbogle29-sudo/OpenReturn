# California renter's credit in the Windows app

**Works in the app.** The branch told Cade to ask about rent while the return was ready for review. The tool signal cleared after the first answer. Both versions applied the $60 credit once the eligibility answers were complete.

| Check | Main | Branch |
| --- | --- | --- |
| Initial Summary and Forms & PDFs | Ready for review, no Still Needed list. Form 540 line 46 absent, line 64 at 1,040. California refund $2,060 | Same |
| Initial `get-case-state` | Ready, no pending facts, no rent field | Ready, no pending facts, `askAboutRent` true |
| Only the first yes, checked in the tool | No rent field. Not ready, pending `ca_renters_credit.record`, money unavailable | `askAboutRent` false. Same follow-up pending |
| Complete qualifying answer | Ready, no pending facts, no rent field | Ready, no pending facts, `askAboutRent` false |
| Window after reloading the saved answer | No Still Needed list. Line 46 at 60, line 64 at 980. California refund $2,120 | Same |

The initial question about paying rent for at least six months is for Cade. The branch's instructions tell Cade what to ask when the flag is true. The question itself did not appear in the engine's initial list. The pending fact in the middle row concerns eligibility after a yes. The federal refund stayed at $5,545.

## Window evidence

| Build | Before the question | After the complete answer |
| --- | --- | --- |
| Main | [Summary](main-start.png) and [line 64](main-start-tax.png) | [Line 46](main-yes-credit.png), [line 64](main-yes-tax.png) and [Summary](main-yes.png) |
| Branch | [Summary](branch-start.png) and [line 64](branch-start-tax.png) | [Line 46](branch-yes-credit.png), [line 64](branch-yes-tax.png) and [Summary](branch-yes.png) |

## How I checked

December 26, 2026 on Windows 11 Home build 26300. I compared main at `d8d60ed365797d32fc52abb577d435bee2514000` with `ask-about-the-renters-credit` at `fc2235b133b7fb36e8628dc64a94108d5c1485e7`. The check used separate worktrees with their own dependencies. The only local source difference on each side was the documented Vite path normalization in `desktop/cadeBundle.ts`. It stays outside the report.

I checked each revision and the matching Rust tree before opening the native debug app. Only one window ran at a time. Vite started in the selected checkout on an unused strict port 1420. I verified the Vite and app processes owned ports 1420 and 4445, confirmed Tauri at `http://localhost:1420` in the WebView, and checked both ports were free after each run. Each launch used a new data directory and WebView profile with the keychain disabled. I skipped model setup and used no keys.

I used the app's filing store to load the synthetic Alex sample with W-2 boxes 1 and 16 set to $50,000. I read back 16 facts and 13 decisions. Through WebDriver I checked Summary, Talk to Cade and the live Form 540 values. Following `desktop/e2e/specs/cadeTools.e2e.ts`, I called Cade's own tools inside the running WebView. The tool results are reported in the table. They are separate from the screenshots.

I used `record-tax-facts` under `other` for `ca_renters_credit.record`, first with `paidRentHalfYear` true, then with that answer plus `exemptPropertyHalfYear` false and `homeownersExemption` set to `none`. I read the stored answers and called `get-case-state` after each step and again after reload.

**Chat limitation.** I found no running local model on the usual local endpoints or among the supported model processes. The app showed “No model connected.” I could not observe whether Cade would ask the question at the right time or how it would phrase it. I used no scripted reply.

## Verified

In the Windows app the branch signaled Cade to ask about rent while the return was ready, then cleared that signal after the first answer. Both builds showed the $60 credit and $980 of California tax after the full answer. I verified the tool output and form values without a live model.
