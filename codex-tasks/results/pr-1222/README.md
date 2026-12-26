# Check a carried business loss in the desktop app

**Works in the app for the cited test.** The expected figures match Wren's original ages. The job also describes a couple over 65, so I checked both. Only the birth dates differed between those two versions at each wage level.

On main every Summary said **Ready for review** and “Every answer is in.” AGI and tax were dashes. No Still Needed list appeared. Schedule 1 line 8a and Form 1040 lines 6b, 8, 11a and 24 were absent from the populated rows. Other Schedule 1 lines, including zero on line 26, remained.

| Couple and wages | Main | Branch Schedule 1 line 8a | Branch Form 1040 lines 6b / 11a | Branch line 24 tax | Branch Still Needed |
| --- | --- | ---: | --- | ---: | --- |
| Sample, $40,000 | Ready, blank tax | 17,040 | 1,480 / 24,440 | 0 | Two PDFs |
| Sample, $200,000 | Ready, blank tax | 151,120 | 20,348 / 69,228 | 21,670 | AMT carryover and two PDFs |
| Same, after answering 200,000 | No prompt | 151,120 | 20,348 / 69,228 | 4,050 | Two PDFs |
| Over 65, $40,000 | Ready, blank tax | 4,880 | 8,652 / 43,772 | 0 | Two PDFs |
| Over 65, $200,000 | Ready, blank tax | 145,718 | 20,400 / 74,682 | 21,684 | AMT carryover and two PDFs |
| Same, after answering 200,000 | No prompt | 145,718 | 20,400 / 74,682 | 2,880 | Two PDFs |

On the branch, line 8a displayed the positive loss amount and Form 1040 line 8 its negative. Summary showed a standard deduction of $31,500 for the sample and $34,700 for the older spouses. The latter also had Schedule 1-A. This checks the display against the cited test. I did not independently establish the older couple's correct tax.

The branch kept each return **In progress**. Under **Required attachments (2)**, Summary offered **Attach PDF** for “Form 172 for the net operating loss carried to 2025” with “2022 loss” beneath it, and “Statement showing the 80% limit and the net operating loss carried to 2026.” At higher wages Still Needed also listed `amt.atnol_carryover`. Answering removed just that item.

## Window evidence

- Sample on main at [$40,000](main-low.png) and [$200,000](main-high.png). On the branch [lower wages](sample-low.png), [higher wages](sample-high.png), [three items needed](sample-needs.png) and [tax after answering](sample-tax.png).
- Over 65 on main at [$40,000](older-main-low.png) and [$200,000](older-main-high.png). On the branch [lower wages](older-low.png), [higher wages](older-high.png), [three items needed](older-needs.png) and [tax after answering](older-tax.png).
- [Required attachments](attachments.png).

## How I checked

December 26, 2026 on Windows 11 Home build 26300. I compared main at `d8d60ed365797d32fc52abb577d435bee2514000` with `old-business-loss-limit` at `ab8511bc089dc4d56efac18d1fa2b8297bf4db1f`. The check used separate worktrees with their own dependencies. The only local source difference on each side was the documented Vite path normalization in `desktop/cadeBundle.ts`. It stays outside the report.

I checked each revision and the matching Rust tree before opening the native debug app. Only one window ran at a time. Vite started in the selected checkout on an unused strict port 1420. I verified the Vite and app processes owned ports 1420 and 4445, confirmed Tauri at `http://localhost:1420` in the WebView, and checked both ports were free after each run. Each launch used a new data directory and WebView profile with the keychain disabled. I skipped model setup and used no keys.

I used the app's filing store and read back 19 facts and eight decisions per synthetic return. The benefits case in `engine/tests/unit/federal/172/limitOnReturn.test.ts` uses Wren's original birth years of 1994 and 1992. I repeated it with 1958 and 1957. Both pairs had $24,000 of Social Security and a 2022 loss of $20,000 at the lower wage or $200,000 at the higher wage. I used WebDriver in the window to read Summary, Cade's inspector and Forms & PDFs. I entered 200000 for the AMT key under `other` in Ledger → Add Fact and checked the saved number. All requested screens were accessible. I left the PDFs outstanding.

## Verified

Main called the returns ready with blank tax. The Windows app on the branch requested both loss attachments and, at higher wages, the AMT carryover. Entering 200,000 gave $4,050 of tax for the sample and $2,880 with both spouses over 65.
