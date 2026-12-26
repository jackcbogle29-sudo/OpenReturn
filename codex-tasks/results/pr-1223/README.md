# Check child care costs with employer benefits in the desktop app

**Works in the app.** The branch withheld both credits when the children's amounts included the employer benefit. **The window did not explain the conflict.** It asked again for three answers already present in Ledger.

| Mateo / Ines / whole cost | Main | Branch |
| --- | --- | --- |
| Sample, 4,300 / 3,000 / 9,500 | Ready. Credits 760 federal and 258 California. Refunds $4,014 federal and $1,628 California. | Same. |
| 3,000 / 2,000 / 5,000 | Ready. Same credits and refunds as the sample. | In progress, three answers needed. Both credit lines absent. Federal refund $3,254, California refund shown as a dash. |
| 2,300 / 500 / 5,000 | Ready. Credits 560 federal and 190 California. Refunds $3,814 federal and $1,560 California. | Same. |

## What the person sees

The middle case has $5,000 in total costs and $2,200 in plan benefits on Form 2441 lines 16 and 28. That leaves $2,800 for the children's combined amounts. The window still showed a federal refund on Form 1040 line 35a and Summary while the branch waited for answers. California tax and refund were dashes.

Summary said “Cade still needs 3 answers for this return.” The **Still Needed** panel in Talk to Cade listed `dependent_care.expenses_incurred`, `dependent_care.qualifying_person.ines-varela` and `dependent_care.qualifying_person.mateo-quintana`. Both child labels ended in ellipses at this window width. I read the full text from the rendered list and found all three entries under Ledger → Tax Facts. I saw no prompt pointing out the double count or explaining how to correct it. The other cases had no Still Needed list.

- Sample on [main](sample-main.png) and [the branch](sample-branch.png), with the [federal](sample-federal.png) and [California](sample-state.png) credit lines on main.
- Full cost on [main](full-main.png) with the [760 credit](full-credit.png). Compare the [branch summary](full-branch.png) and [three questions](needed.png).
- Net costs on [main](net-main.png) and [the branch](net-branch.png), with the [federal](net-federal.png) and [California](net-state.png) credit lines on the branch.

## How I checked

December 26, 2026 on Windows 11 Home build 26300. I compared main at `d8d60ed365797d32fc52abb577d435bee2514000` with `care-costs-and-employer-benefits` at `dd3dbe4fd5c7f88ab30ac336c5701a7ce54d4f54`. The check used separate worktrees with their own dependencies. The only local source difference on each side was the documented Vite path normalization in `desktop/cadeBundle.ts`. It stays outside the report.

I checked each revision and the matching Rust tree before opening the native debug app. Only one window ran at a time. Vite started in the selected checkout on an unused strict port 1420. I verified the Vite and app processes owned ports 1420 and 4445, confirmed Tauri at `http://localhost:1420` in the WebView, and checked both ports were free after each run. Each launch used a new data directory and WebView profile with the keychain disabled. I skipped model setup and used no keys.

I loaded three separate copies of the synthetic Ottilie sample through the running app's filing store, varying the expense fields as in `engine/tests/integration/careCosts.test.ts`. I read back 34 facts and 11 decisions each. Using WebDriver in the native window, I checked Summary, the inspector and the populated rows in Forms & PDFs, including Form 2441 line 11, FTB 3506 line 12 and Form 1040 line 35a. I also filtered Ledger by dependent care in the middle case. All three cases matched the job. I did not test a model's explanation.

## Verified

I checked all three child care cases in the Windows app. The branch cleared both credits when the children's costs included the employer benefits and kept both valid cases unchanged. It asked again for three recorded facts without explaining the double count.
