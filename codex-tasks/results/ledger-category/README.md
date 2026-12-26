# Saving answers with the prefilled Ledger category

**Works in the app.** On main the Ledger displayed the new answers, but the tax calculation ignored all three. The branch saved each in the category its calculation reads.

| Entry | Before entry on both builds | Main after Save Fact | Branch after Save Fact |
| --- | --- | --- | --- |
| Nesta without `additional_taxes.section_409a_interest`, enter `1180` | One question for that key, no Form 1040 line 24 | `identity` 1,180. Same question, still no line 24 | `other` 1,180. Question gone, ready for review, line 24 at 224,891 |
| Fresh Nesta without `additional_taxes.section_4985_stock_compensation`, enter `50000` | Ready for review, line 24 at 214,891 | `identity` 50,000. Still ready with 214,891 and no warning | `other` 50,000. Ready with 224,891 |
| California, `ca_540.schedule_ca.addition.2b`, enter `20000` | Form 540 lines 17 and 64 at 450,000 and 33,360. California owed $29,852 | `identity` 20,000. Both lines and balance unchanged | `state_local_tax` 20,000. Lines 17 and 64 at 470,000 and 35,220. California owed $31,712 |
| Same California return, `identity.occupation`, enter `Teacher` | Three questions including occupation | `identity` Teacher. Two left | `identity` Teacher. Only phone and spouse occupation left, as on main |

The Nesta summary showed dashes for the refund or balance on both sides, as expected for this fixture. I checked the federal amounts in Forms & PDFs. The California summary still listed three missing answers after the addition on each build. All four results matched the job.

## Window evidence

- Interest on main [Ledger](interest-main.png) and [Still Needed](needed-main.png). On the branch [Ledger](interest-branch.png) and [Summary](ready-branch.png).
- Stock compensation on [main](stock-main.png) and [the branch](stock-branch.png), both at Form 1040 line 24.
- California [main summary](ca-main.png), [branch Ledger](ca-ledger.png) and [branch summary](ca-branch.png).
- Questions after entering Teacher on [main](ordinary-main.png) and [the branch](ordinary-branch.png).

## How I checked

December 26, 2026 on Windows 11 Home build 26300. I compared main at `f93a302f32b55ca0f3bdb6b38effee4797a9df02` with `ledger-answer-category` at `25766e8bf96a03b95230138ce09594f0a99f877f`. The check used separate worktrees with their own dependencies. The only local source difference on each side was the Windows path fix from `5bd45f4d1` in `desktop/cadeBundle.ts`. It stays outside the report.

I checked each revision and the matching Rust tree before opening the native debug app. Only one window ran at a time. Vite started in the selected checkout on an unused strict port 1420. I verified the Vite and app processes owned ports 1420 and 4445, confirmed Tauri at `http://localhost:1420` in the WebView, and checked both ports were free after each run. Each launch used a new data directory and WebView profile with the keychain disabled. I skipped model setup and used no keys.

I seeded the same three made-up returns through the running app's filing store and checked them back. The California case was `tcb-ca-006` with one $450,000 W-2, Schedule CA set to yes and no other income. Using WebDriver in the actual window, I opened Ledger → Add Fact, confirmed the category started at `identity`, filled only key, value and source, then clicked Save Fact. I read the row, Summary, Still Needed and the requested live form lines. No requested case was blocked. I did not test model replies or PDF export.

## Verified

In the Windows desktop app I left Ledger's category alone and saved the two Nesta answers and the California addition. Both Nesta returns showed 224,891 on Form 1040 line 24, and California tax rose from 33,360 to 35,220. Entering Teacher cleared just the occupation question on both builds.
