# Updated pull requests in the Windows app

**Works in the app** — #1204, #1201, #1203, #1202, #1199, #1232, #1221, #1219, #1220, #1222, #1223.

## How I checked

Windows laptop, Windows 11 Home build 26300, WebView2 159.0.4402.78, December 27, 2026. I used the real Tauri dev window with WebDriver and a fresh app database and WebView profile for each run. I checked out the fork heads shown below and merged the Windows build fix `5bd45f4d1` locally into each and into main `5ae08f8c7`. No merge is in this report.

Each window used the same main dev kernel. I matched the Rust tree and binary hash, checked the source and merge parents, started Vite in that checkout on an unused strict port, matched the listening processes, and checked the runtime page origin and served source against the worktree. I closed the window and server before switching. I used the running app's filing store for repository samples, then its screens for the answers unless noted. All data were synthetic. No model, key, normal data folder, packaged builds or test suites for this job.

The first five comparisons include fresh main runs. For the last six, I used the earlier main observations linked below, at `f93a302f3` for #1232 and `d8d60ed3` for the other five. Screenshots show the app only.

### #1204 · Readiness and draft pages · `0c6f069f7`

| Return | Main | Branch |
| --- | --- | --- |
| Nesta | Home and Summary said “Ready for review” with dashes for the balances. | Both said “Unfinished” and “OpenReturn cannot figure the result of this return yet.” Summary also said “No result yet” and suggested continuing with Cade. |
| Alex | Ready on both screens, federal refund $585. | Still ready on both, same $585. |

I opened Nesta, then Alex, then used Fill PDF for Nesta’s Form 1040. I read the PDF from the app's preview and found “UNFINISHED DRAFT. NOT FOR FILING.” on both pages.

[main](1204-main.png) · [branch](1204-branch.png)

### #1201 · Large cash gift · `330464149`

Alex had no itemize decision. I removed the Schedule CA decision and added $20,000 cash under `charitable`. On main, Deductions recommended standard ($15,750 against $4,035) without flagging the omitted gift. On the branch it showed dashes and Summary’s comparison said “Not decided”, though Summary still called the return ready.

In Ledger I entered `charitable.all_to_fifty_percent_organizations` as true. Both sides then showed $24,035 itemized against $15,750 standard. On the branch I recorded the itemized choice through the filing store. The window then showed $7,009 tax, $9,420 withheld and $2,411 on line 35a, with nine answers still needed.

[main](1201-main.png) · [branch](1201-branch.png)

### #1203 · Estimated payment · `1bec1f361`

Alex started at $585. In Ledger → Add Fact I set `estimated_payments`, `estimated_tax.payment.q1` and `4000`. The saved value was 4,000 on each side.

| Main | Branch |
| --- | --- |
| The developer log said `[return] could not be read: {}`. Summary still said “Ready for review” and “Every answer is in.” It showed $585 with no visible error there. | Form 1040 showed 4,000 on line 26 and 4,585 on line 35a. Summary showed a $4,585 refund. It labeled the $13,420 total “Withheld”, including the estimated payment. |

[main](1203-main.png) · [branch line 26](1203-branch-line-26.png)

### #1202 · One sale submitted twice · `77446fea3`

I removed Alex’s Schedule D and Form 8949 filing decisions. In the running app I called Cade’s `ingest-1099-b` reader twice with the same basis-reported long-term sale of 10.5 shares ($30,000 proceeds less $10,000 basis). On both sides the store returned two rows with one distinct trade key. After refresh, both Summaries said “In progress” with one answer needed.

| Main | Branch |
| --- | --- |
| Line 7a was 0. Tax stayed $8,835 and the refund $585. | Line 7a was 20,000. Tax rose once by $3,000 to $11,835. With $9,420 withheld, Summary and line 37 showed $2,415 owed. |

[main](1202-main.png) · [branch](1202-branch.png)

### #1199 · Dependent income on Form 8962 · `490782088`

I used the branch’s Vayelle sample on both sides without `health_coverage.ptc.dependents_modified_agi`.

| Main | Branch |
| --- | --- |
| “Ready for review” with dashes for tax and refund. No Still Needed list. | “In progress” with one answer needed. Still Needed contained the missing key, clipped at the right edge. Entering `17240` in Ledger under `health_coverage` made it ready. Line 24 was 3,156 and line 35a was 44. |

[main](1199-main.png) · [answered](1199-answered.png)

### #1232 · Ledger category · `9836774fb`

I removed `additional_taxes.section_409a_interest` from Nesta. It was the only item in Still Needed and line 24 was absent. In Ledger → Add Fact I left the category at `identity`, entered that key, `1180` and a source.

| [Earlier main](https://github.com/jackcbogle29-sudo/OpenReturn/blob/8c5e91af2/codex-tasks/results/ledger-category/README.md) | Branch |
| --- | --- |
| The answer stayed under `identity`. The question remained and line 24 stayed blank. | Ledger showed `other` and 1,180. The question disappeared, Summary became ready and Form 1040 line 24 showed 224,891. |

[ledger](1232-ledger.png) · [line 24](1232-line-24.png)

### #1221 · California bond interest · `f95169a40`

I used `tcb-ca-006` with one $450,000 W-2, $20,000 of interest in box 8 and Schedule CA set to yes. The branch initially needed four answers and omitted lines 17 and 64. In Ledger → Add Fact I changed the category to `state_local_tax` and entered `20000` for `ca_540.schedule_ca.addition.2b`.

| [Earlier main](https://github.com/jackcbogle29-sudo/OpenReturn/blob/cffa157e4/codex-tasks/results/pr-1221/README.md) | Branch |
| --- | --- |
| No bond question. Form 540 lines 17 and 64 were 450,000 and 33,360. | The bond question cleared. Both occupations and a phone number remained. Lines 17 and 64 were 470,000 and 35,220. Summary showed $31,712 owed to California. |

Ledger displayed the answer as `{"amount":20000,"taxExemptInterest":20000}`.

[ledger](1221-ledger.png) · [line 64](1221-line-64.png)

### #1219 · Community income · `e0485cb90`

I kept Careane’s identity, filing, address and decision records and used one $60,000 W-2 with $6,000 withheld. In Ledger I answered `community_property.splits_income` with `false` under `other`.

| [Earlier main](https://github.com/jackcbogle29-sudo/OpenReturn/blob/445d59762/codex-tasks/results/pr-1219/README.md) | Branch |
| --- | --- |
| Ready without asking about the split. | Still Needed showed the split key. Summary already showed a $925 refund, alongside “In progress” and one answer needed. After no, the question cleared and it was ready. Lines 1a, 24 and 35a showed 60,000, 5,075 and 925. |

[before answer](1219-before-answer.png) · [answered](1219-answered.png)

### #1220 · Student outside the return · `a7c59f7ec`

I added Soren’s 1098-T and student record to Lini, then entered `false` for `education.credit_student.soren` under `education` in Ledger.

| [Earlier main](https://github.com/jackcbogle29-sudo/OpenReturn/blob/bdda2b2f4/codex-tasks/results/pr-1220/README.md) | Branch |
| --- | --- |
| Ready with a $10,228 refund including the extra student. | Still Needed asked about Soren. The $6,903 refund appeared beside “In progress” and one answer needed, with both credit lines absent. After the answer, the question cleared. Form 1040 line 29 was 1,000, Schedule 3 line 3 was 1,500 and the ready return showed $9,228 on line 35a. |

[question](1220-question.png) · [answered](1220-answered.png)

### #1222 · Old business loss · `0b606639d`

I used Wren’s original ages for the $40,000 case in `limitOnReturn.test.ts`, with $24,000 of Social Security and a $20,000 loss from 2022. The separate over-65 variant in job 21 has different figures.

| [Earlier main](https://github.com/jackcbogle29-sudo/OpenReturn/blob/c646658f4/codex-tasks/results/pr-1222/README.md) | Branch |
| --- | --- |
| Ready despite blank loss and tax lines. | Schedule 1 line 8a showed 17,040. Form 1040 showed 1,480 on 6b, −17,040 on 8, 24,440 on 11a and 0 on 24. Summary remained “In progress”. |

“Required attachments (2)” offered an Attach PDF button for each of Form 172 for the loss carried to 2025 and the statement of the 80% limit and loss carried to 2026. I checked the requests and left the files unattached.

[line 11a](1222-line-11a.png) · [attachments](1222-attachments.png)

### #1223 · Child care and employer benefits · `ed5d48555`

I set Ottilie’s two child costs to $3,000 and $2,000, with $5,000 in all and the sample’s employer benefit.

| [Earlier main](https://github.com/jackcbogle29-sudo/OpenReturn/blob/49263c055/codex-tasks/results/pr-1223/README.md) | Branch |
| --- | --- |
| Ready, $760 federal and $258 California credits. | “In progress”, three answers needed. Neither the federal credit on Form 2441 line 11 nor the California credit on FTB 3506 line 12 appeared. Summary showed a $3,254 federal refund and a dash for California. |

Still Needed listed total expenses and both qualifying-person keys again. The child keys were clipped. Neither this panel nor Summary explained that the amounts double-counted the employer’s share.

[summary](1223-summary.png) · [questions](1223-questions.png)

## Verified

I checked the eleven named cases in the Windows dev app and compared the first five with main at `5ae08f8c7`. All eleven showed the requested behavior, including the draft stamp on both pages and a single gain after the same sale was entered twice. The care-cost screen asked again for three values without explaining why they conflicted.
