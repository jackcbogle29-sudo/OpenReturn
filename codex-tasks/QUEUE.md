# Queue for Codex

**First: two short rounds.** They touch different files and can run side by side.

1. **Round 2 on #63** (job 68). Round 1 is closed. A K-1 that prints 0 for both farm and nonfarm gross income now blanks a return that `main` finishes.
2. **Round 1 on #65** (job 70). The tax is right. Left are the record of net against gross income, one stop that gives a false reason, and tests for two inputs.

**Then job 71,** issue #1177: shares from an employer are taxed twice when the broker prints a basis of $0. It waits for nothing and shares no file with the two rounds, except that each regenerates `docs/rule-decisions.md`.

**The three bugs that the maintainer opened** are all handed in, one small pull request for each:

1. **Job 68,** issue #1252: a partner's share of self-employment tax. Handed in as #63, with the first note above.
2. **Job 69,** issue #1253: an old loss of a specified service business. #64 is reviewed and fit, and it is with the maintainer as #1274. Leave it as it is.
3. **Job 70,** issue #1254: the limit on state and local taxes with excluded Puerto Rico income. Handed in as #65, with the second note above.

Each file has the returns with the right amounts and what was run. The issue text leaves something out in all three, and the file says what.

**Texas is paused,** with the split by state and shared income, until the maintainer opens it again: a Texas corpus has to be in place first. 63b is saved. Rows marked "On hold" are not to be taken. Where each piece stands: [texas-paused.md](texas-paused.md).

**Job 67** (#61), the 3.8% investment tax, is reviewed and fit, and it is with the maintainer as #1273. Leave it as it is.

Rows that say "On hold" or "Not open yet" are there so that you can see what follows. Don't start them, even when everything else is done.

**Done:** #46 to #62 are handed in or saved. Leave them and their branches as they are. The question in #52, about `import type x = require(…)`: no code change. The engine uses that form nowhere, and the description names the limit.

**New since December 30: the maintainer's `CONTRIBUTING.md`.** It sets the form of a description and a self-review before each pull request. "The pull request", at the end of this file, says how that works here. It holds for every pull request that is open in this queue.

**Model and effort.** The work is written for Astra 6.3 at Extra High. The files give the goal, the proof and the traps, and leave the detailed solution to you.

If the desktop of the Windows computer has disconnected, don't start the app. Push what is there, say so in the draft, and go on at a later check, when it is back.

This branch, `codex-queue`, holds work for Codex on `jackcbogle29-sudo/openreturn`. It holds no code. Fetch it again before each job: jobs and review notes are added and reordered here.

## What to do each time

1. `git fetch origin` and read this file from `origin/codex-queue`.
2. Count what is taken (see "Taking work"). If three are taken by others, do nothing.
3. Take the first open **review note**. If there is none, take the first open **job** that isn't taken and doesn't wait for another. Read its file in full: it holds the goal, the checks that decide when you are done, and what is known.
4. Finish it: code, tests, a pull request on this fork that is not a draft, with the marker line.
5. Go back to 1. Don't ask whether to go on.
6. When nothing is open, stop and say so in one line. A later check starts at 1 again.

**At most three at once, each finished before its slot takes a new one.** If you run low on your usage limit, finish the work in hand and start nothing new. Two finished jobs are worth more than ten started ones.

## Review notes, in this order

| Note | Pull request | Owns | Marker line that closes it |
| --- | --- | --- | --- |
| [reviews/pr-63-round-2.md](reviews/pr-63-round-2.md) | #63, a partner's self-employment tax (job 68) | the files of job 68, and the gross income of a K-1 in `engine/src/federal/schedule-se/` | `Review answered: pr-63 round 2` |
| [reviews/pr-65-round-1.md](reviews/pr-65-round-1.md) | #65, excluded Puerto Rico income in the state tax limit (job 70) | the files of job 70, a new `engine/src/federal/schedule-a/DECISIONS.md`, and the reason the deductions conversation gives | `Review answered: pr-65 round 1` |
| Closed: [reviews/pr-63-round-1.md](reviews/pr-63-round-1.md) | #63, a partner's self-employment tax (job 68) | | Closed. Round 2 followed |
| Closed: [reviews/pr-54-round-1.md](reviews/pr-54-round-1.md) | #54, a nonresident is asked about California income (job 60) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-56-round-1.md](reviews/pr-56-round-1.md) | #56, Cade guides a full-year Texan (job 61) | | Closed. Round 2 followed the live test |
| Closed: [reviews/pr-57-before-sending.md](reviews/pr-57-before-sending.md) | #57, three lines that ignore a split (job 63a) | | Closed. Reviewed at `9fea707bd` and fit |
| Closed: [reviews/pr-62-pause.md](reviews/pr-62-pause.md) | #62, the question about shared income (job 63b) | | Closed. Saved at `228af7797`, on hold with Texas |
| On hold: [reviews/pr-56-round-2.md](reviews/pr-56-round-2.md) | #56, Cade guides a full-year Texan (job 61) | | Handed in at `45fa852be`, not reviewed. Paused with Texas |
| On hold: [reviews/pr-58-take-in-56.md](reviews/pr-58-take-in-56.md) | #58, California's rules in a skill of their own (job 61b) | | Paused with Texas |
| Closed: [reviews/pr-57-round-2.md](reviews/pr-57-round-2.md) | #57, three lines that ignore a split (job 63a) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-58-round-2.md](reviews/pr-58-round-2.md) | #58, California's rules in a skill of their own (job 61b) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-58-round-1.md](reviews/pr-58-round-1.md) | #58, California's rules in a skill of their own (job 61b) | | Closed. Round 2 followed |
| Closed: [reviews/pr-57-round-1.md](reviews/pr-57-round-1.md) | #57, three lines that ignore a split (job 63a) | | Closed. Round 2 followed |
| Closed: [reviews/pr-48-round-1.md](reviews/pr-48-round-1.md) | #48, education credit (job 44) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-51-round-1.md](reviews/pr-51-round-1.md) | #51, care costs (job 47) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-49-round-1.md](reviews/pr-49-round-1.md) | #49, California tax on other states' bond interest (job 45) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-50-round-1.md](reviews/pr-50-round-1.md) | #50, an old business loss (job 46) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-47-round-1.md](reviews/pr-47-round-1.md) | #47, which state laws are in the Reference Library (job 43) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-46-round-1.md](reviews/pr-46-round-1.md) | #46, the Texas law library (job 42) | | Closed. Reviewed again and fit |
| Closed: [reviews/ready-to-send.md](reviews/ready-to-send.md) | #48, education credit (job 44) | | Closed. The description is ready |
| Closed: [reviews/ready-to-send.md](reviews/ready-to-send.md) | #52, the import test (job 48) | | Closed. The description is ready |
| Closed: [reviews/ready-to-send.md](reviews/ready-to-send.md) | #53, state profiles (job 49) | | Closed. The description is ready |
| Closed: [reviews/pr-44-round-2.md](reviews/pr-44-round-2.md) | #44, the filled Form 709 (job 40), with one line from #43 | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-43-round-1.md](reviews/pr-43-round-1.md) | #43, must a person file a gift tax return? (job 39) | | Closed. Its five points are fixed |
| Closed: [reviews/pr-44-round-1.md](reviews/pr-44-round-1.md) | #44, the filled Form 709 (job 40) | | Closed. Round 2 follows |
| Closed: [reviews/pr-40-round-1.md](reviews/pr-40-round-1.md) | #40, what the split by state has to move (job 36) | | Closed. Reviewed again, and the findings are with the maintainer |
| Closed: [reviews/pr-38-round-1.md](reviews/pr-38-round-1.md) | #38, a nonresident's California return (job 33) | | Closed. Job 60 takes its place |
| Closed: [reviews/pr-37-round-1.md](reviews/pr-37-round-1.md) | #37, no California labels in the app (job 35) | | Closed. The line in the test is in, at `2ad8436c9` |
| Closed: [reviews/pr-39-base-update.md](reviews/pr-39-base-update.md) | #39, Cade and a full-year Texan (job 34) | | Closed. Job 61 takes its place |
| Closed: [reviews/pr-3-round-1.md](reviews/pr-3-round-1.md) | #3, student credit | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-4-round-1.md](reviews/pr-4-round-1.md) | #4, Schedule K-1 (job K1) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-5-round-1.md](reviews/pr-5-round-1.md) | #5, reading documents in the desktop app (job READER) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-6-round-1.md](reviews/pr-6-round-1.md) | #6, care costs | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-7-round-1.md](reviews/pr-7-round-1.md) | #7, community income | | Closed. Round 2 follows |
| Closed: [reviews/pr-7-round-2.md](reviews/pr-7-round-2.md) | #7, community income | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-10-round-1.md](reviews/pr-10-round-1.md) | #10, sales left out (job 04) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-11-round-1.md](reviews/pr-11-round-1.md) | #11, college savings withdrawals (job 05) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-12-round-1.md](reviews/pr-12-round-1.md) | #12, employee stock purchase shares (job 06) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-13-round-1.md](reviews/pr-13-round-1.md) | #13, bond discount from Form 1099-OID (job 07) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-15-round-1.md](reviews/pr-15-round-1.md) | #15, California stock basis (job 09) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-16-round-1.md](reviews/pr-16-round-1.md) | #16, an old business loss (job 10) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-18-round-1.md](reviews/pr-18-round-1.md) | #18, a second Form 1098 (job 12) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-20-round-1.md](reviews/pr-20-round-1.md) | #20, a mover's California amount (job 16) | | Closed. Round 2 follows |
| Closed: [reviews/pr-20-round-2.md](reviews/pr-20-round-2.md) | #20, a mover's California amount (job 16) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-21-round-1.md](reviews/pr-21-round-1.md) | #21, three small finds (job 14) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-22-round-1.md](reviews/pr-22-round-1.md) | #22, Form 1099-C (job 13) | | Closed. Reviewed again and fit |
| Closed: [reviews/pr-17-round-1.md](reviews/pr-17-round-1.md) | #17, error messages in the desktop app (job 11) | | Closed. Reviewed again and fit |

A row that says "On hold" or "Not open yet" is not to be taken, and holds none of the three places either. A row that says "Closed" is finished: don't take it. It holds none of the three places, even when its pull request lacks the marker line.

## Jobs, in this order

| Job | File | Waits for | Marker line that closes it |
| --- | --- | --- | --- |
| 71 Issue #1177: shares from an employer are taxed twice when the broker prints a basis of $0 | [jobs/71-employer-shares.md](jobs/71-employer-shares.md) | nothing | `Queue job: 71` |
| 68 Issue #1252: a partner's business income keeps the half of self-employment tax that has to come off | [jobs/68-partner-self-employment-tax.md](jobs/68-partner-self-employment-tax.md) | nothing | `Queue job: 68` |
| Closed: 69 Issue #1253: a specified service K-1's old loss is dropped above the range | [jobs/69-service-business-carried-loss.md](jobs/69-service-business-carried-loss.md) | nothing | Closed. Pull request #64 is reviewed and fit |
| 70 Issue #1254: the limit on state and local taxes leaves out excluded Puerto Rico income | [jobs/70-state-tax-limit-puerto-rico.md](jobs/70-state-tax-limit-puerto-rico.md) | nothing | `Queue job: 70` |
| Closed: 60 Texas, the engine: a nonresident is asked one thing about California, and a no ends it | [jobs/60-texas-engine.md](jobs/60-texas-engine.md) | nothing | Closed. Pull request #54 is reviewed and fit |
| Closed: 61 Texas, Cade: where the person lived comes first, and a full-year Texan is finished (part 61a only) | [jobs/61-texas-cade.md](jobs/61-texas-cade.md) | 60 | Closed. Pull request #56 is handed in, and its round 2 is on hold |
| Closed: 62 Texas, the app: a return with no California form says nothing about California (Windows computer, for the last step) | [jobs/62-texas-app.md](jobs/62-texas-app.md) | nothing | Closed. Pull request #55 is reviewed and fit |
| Closed: 63a Shared income, part 1: three lines that ignore a split | [jobs/63-shared-income.md](jobs/63-shared-income.md) | 60, 61 and 62 | Closed. Pull request #57 is reviewed and fit |
| Closed: 61b Cade: California's rules in a skill of their own | [jobs/61-texas-cade.md](jobs/61-texas-cade.md) | nothing | Closed. Pull request #58 is reviewed and fit. It goes to the maintainer only after job 65 |
| Closed: 64 A real conversation with Cade about a Texan's return (Windows computer, and a key that a person types into the window) | [jobs/64-texas-real-conversation.md](jobs/64-texas-real-conversation.md) | nothing | Closed. Pull request #59 is reviewed |
| Closed: 66 Cade: what he says about the federal deduction for blindness | [jobs/66-blindness-sentence.md](jobs/66-blindness-sentence.md) | nothing | Closed. Pull request #60 is reviewed and fit |
| On hold: 65 A real conversation with Cade about a Californian's return, and four Texas rows again (Windows computer, and a key that a person types) | [jobs/65-california-real-conversation.md](jobs/65-california-real-conversation.md) | Paused with Texas | `Queue job: 65` |
| On hold: 63b Shared income, part 2: the question, and shared pay | [jobs/63-shared-income.md](jobs/63-shared-income.md) | Paused with Texas | `Queue job: 63b` |
| Closed: 67 The 3.8% investment tax is missed when pay with no W-2 lifts income over the limit | [jobs/67-investment-tax-other-pay.md](jobs/67-investment-tax-other-pay.md) | nothing | Closed. Pull request #61 is reviewed and fit |
| On hold: 63c Shared income, part 3: single and head of household filers | [jobs/63-shared-income.md](jobs/63-shared-income.md) | Paused with Texas | `Queue job: 63c` |
| On hold: 63d Shared income, part 4: Cade and a Texan who files separately | [jobs/63-shared-income.md](jobs/63-shared-income.md) | Paused with Texas | `Queue job: 63d` |
| Closed: 42 Texas: the law library can hold the Texas law we rely on (needs a computer that reaches `tcss.legis.texas.gov`) | [jobs/42-texas-law-library.md](jobs/42-texas-law-library.md) | nothing | Closed. Pull request #46 is reviewed and fit |
| Closed: 43 Texas: a person picks which states' law is in the Reference Library | [jobs/43-library-per-state.md](jobs/43-library-per-state.md) | nothing | Closed. Pull request #47 is reviewed and fit |
| Closed: 44 Education credit, two fixes from the review of #1220 | [jobs/44-education-credit-fixes.md](jobs/44-education-credit-fixes.md) | nothing | Closed. Pull request #48 is reviewed and fit |
| Closed: 45 California tax on other states' bond interest, fixes from the review of #1221 | [jobs/45-california-interest-fixes.md](jobs/45-california-interest-fixes.md) | nothing | Closed. Pull request #49 is reviewed and fit |
| Closed: 46 An old business loss, fixes from the review of #1222 | [jobs/46-old-business-loss-fixes.md](jobs/46-old-business-loss-fixes.md) | nothing | Closed. Pull request #50 is reviewed and fit |
| Closed: 47 Care costs, the fix from the review of #1223 | [jobs/47-care-costs-fix.md](jobs/47-care-costs-fix.md) | nothing | Closed. Pull request #51 is reviewed and fit |
| Closed: 48 Split by state, step 1: a test stops new imports of one state's code | [jobs/48-state-import-test.md](jobs/48-state-import-test.md) | nothing | Closed. Pull request #52 is reviewed and fit |
| Closed: 49 Split by state, step 2: each state hands in its forms through one profile | [jobs/49-state-profiles.md](jobs/49-state-profiles.md) | 48 | Closed. Pull request #53 is reviewed and fit |
| Closed: 41 How projects like this one set their goal and their rules for contributors (research only) | [jobs/41-contributor-rules.md](jobs/41-contributor-rules.md) | nothing | Closed. Pull request #45 is reviewed |
| Closed: 39 Form 709, part 1: must a person file a gift tax return? | [jobs/39-40-form-709.md](jobs/39-40-form-709.md) | nothing | Closed. Pull request #43 is reviewed and fit |
| Closed: 40 Form 709, part 2: the form in the engine | [jobs/39-40-form-709.md](jobs/39-40-form-709.md) | 39 | Closed. Pull request #44 is reviewed and fit |
| Closed: 37 Try the document reader again in the built Windows app | [jobs/37-try-the-reader-again.md](jobs/37-try-the-reader-again.md) | nothing | Closed. Pull request #41 is reviewed: works in the app |
| Closed: 38 Try eleven updated pull requests in the desktop app | [jobs/38-try-the-updated-pull-requests.md](jobs/38-try-the-updated-pull-requests.md) | 37 | Closed. Pull request #42 is reviewed: works in the app |
| Closed: 36 What has to move so that federal code names no state (findings only) | [jobs/36-state-split-findings.md](jobs/36-state-split-findings.md) | nothing | Closed. Pull request #40 is reviewed, and the findings are with the maintainer |
| Closed: 33 Texas, the engine: no California form and no California question without California income | [jobs/33-texas-engine.md](jobs/33-texas-engine.md) | nothing | Closed. Replaced by job 60. Pull request #38 stays as it is, as a source |
| Closed: 35 Texas, the app: no California labels when no California form files | [jobs/35-texas-app.md](jobs/35-texas-app.md) | nothing | Closed. Replaced by job 62. Pull request #37 stays as it is, as a source |
| Closed: 34 Texas, Cade: ask where the person lived first, and accept a full-year Texan | [jobs/34-texas-cade.md](jobs/34-texas-cade.md) | 33 | Closed. Replaced by job 61. Pull request #39 stays as it is, as a source |
| Closed: 32 Try the document reader in the desktop app on Windows | [jobs/32-try-the-reader.md](jobs/32-try-the-reader.md) | nothing | Closed. Pull request #36 is reviewed: works in the app |
| Closed: 31 What is different for a Texan (findings only) | [jobs/31-texas-findings.md](jobs/31-texas-findings.md) | nothing | Closed. Pull request #35 is reviewed, and the findings are with the maintainer |
| Closed: 25 Try the ledger entry of #1221 again, after a fix | [jobs/25-try-1221-ledger-again.md](jobs/25-try-1221-ledger-again.md) | nothing | Closed. Pull request #30 is reviewed: works in the app |
| Closed: 27 Does the app build and open on Windows without a patch? | [jobs/27-try-windows-build.md](jobs/27-try-windows-build.md) | nothing | Closed. Pull request #31 is reviewed: works in the app |
| Closed: 28 Try an answer typed in the ledger under the prefilled category | [jobs/28-try-ledger-category.md](jobs/28-try-ledger-category.md) | nothing | Closed. Pull request #32 is reviewed: works in the app |
| Closed: 29 Try #1198 in its new version: deleting a return | [jobs/29-try-delete-a-return.md](jobs/29-try-delete-a-return.md) | nothing | Closed. Pull request #33 is reviewed: works in the app |
| Closed: 17 Try #1224 in the desktop app: health insurance through an S corporation | [jobs/17-try-1224-health-plan.md](jobs/17-try-1224-health-plan.md) | nothing | Closed. Pull request #23 is reviewed: works in the app |
| Closed: 18 Try #1219 in the desktop app: community income | [jobs/18-try-1219-community-income.md](jobs/18-try-1219-community-income.md) | nothing: 17 is done | Closed. Pull request #24 is reviewed: works in the app |
| Closed: 19 Try #1220 in the desktop app: student credit | [jobs/19-try-1220-student-credit.md](jobs/19-try-1220-student-credit.md) | nothing: 17 is done | Closed. Pull request #25 is reviewed: works in the app |
| Closed: 20 Try #1221 in the desktop app: California tax on other states' bond interest | [jobs/20-try-1221-california-bond-interest.md](jobs/20-try-1221-california-bond-interest.md) | nothing: 17 is done | Closed. Pull request #26 found something in the app. It is fixed, and job 25 tries it again |
| Closed: 21 Try #1222 in the desktop app: an old business loss | [jobs/21-try-1222-old-business-loss.md](jobs/21-try-1222-old-business-loss.md) | nothing: 17 is done | Closed. Pull request #27 is reviewed: works in the app |
| Closed: 22 Try #1223 in the desktop app: care costs | [jobs/22-try-1223-care-costs.md](jobs/22-try-1223-care-costs.md) | nothing: 17 is done | Closed. Pull request #28 is reviewed: works in the app |
| Closed: 23 Try #1226 in the desktop app: whole dollars on Schedule A | [jobs/23-try-1226-whole-dollars.md](jobs/23-try-1226-whole-dollars.md) | nothing: 17 is done | Closed. Not needed: the maintainer merged #1226 |
| Closed: 24 Try #1225 in the desktop app: the renter's credit | [jobs/24-try-1225-renters-credit.md](jobs/24-try-1225-renters-credit.md) | nothing: 17 is done | Closed. Pull request #34 is reviewed: works in the app |
| Closed: 26 The document reader, on the maintainer's new `main` | [jobs/26-reader-on-the-new-main.md](jobs/26-reader-on-the-new-main.md) | nothing | Closed. Pull request #29 is reviewed and fit |
| Closed: 30 The document reader, after the maintainer split his desktop files | [jobs/30-reader-after-the-split.md](jobs/30-reader-after-the-split.md) | nothing | Closed. Pull request #29 is reviewed and fit |
| Closed: 15 Two forms from one company, cut for the maintainer | [jobs/15-two-forms-one-company.md](jobs/15-two-forms-one-company.md) | nothing | Closed. Pull request #19 is reviewed and fit |
| Closed: 03 California tax on other states' bond interest | [jobs/03-ca-municipal-interest.md](jobs/03-ca-municipal-interest.md) | nothing | Closed. Pull request #9 is reviewed and fit |
| Closed: 04 Sales that the return leaves out | [jobs/04-sales-left-out.md](jobs/04-sales-left-out.md) | nothing | Closed. Pull request #10 is reviewed and fit |
| Closed: 05 Withdrawals from a college savings plan (Form 1099-Q) | [jobs/05-form-1099-q.md](jobs/05-form-1099-q.md) | nothing | Closed. Pull request #11 is reviewed and fit |
| Closed: 06 Form 3922, employee stock purchase plan | [jobs/06-form-3922.md](jobs/06-form-3922.md) | 04 | Closed. Pull request #12 is reviewed and fit |
| Closed: 07 Form 1099-OID, bonds bought at a discount | [jobs/07-form-1099-oid.md](jobs/07-form-1099-oid.md) | 03 | Closed. Pull request #13 is reviewed and fit |
| Closed: 08 Form 1099-S, the sale of a home, land or a rental | [jobs/08-form-1099-s.md](jobs/08-form-1099-s.md) | nothing | Closed. Pull request #14 is reviewed and fit |
| Closed: 09 California returns that stop at an adjusted sale | [jobs/09-california-adjusted-sale.md](jobs/09-california-adjusted-sale.md) | 08 | Closed. Pull request #15 is reviewed and fit |
| Closed: 10 People who still have an old business loss | [jobs/10-old-business-loss.md](jobs/10-old-business-loss.md) | nothing | Closed. Pull request #16 is reviewed and fit |
| Closed: 11 Error messages in the desktop app | [jobs/11-desktop-errors.md](jobs/11-desktop-errors.md) | nothing | Closed. Pull request #17 is reviewed and fit |
| Closed: 12 Spare: a second Form 1098, after a refinance | [jobs/12-second-form-1098.md](jobs/12-second-form-1098.md) | nothing | Closed. Pull request #18 is reviewed and fit |
| Closed: K1 Finish pull request #4, Schedule K-1 | [jobs/k1-finish.md](jobs/k1-finish.md) | nothing | Closed. Pull request #4 is reviewed and fit |
| Closed: READER Finish pull request #5, reading documents in the desktop app | [jobs/reader-finish.md](jobs/reader-finish.md) | nothing | Closed. Pull request #5 is reviewed and fit |
| Closed: 16 A mover's California amount that a later document makes wrong | [jobs/16-mover-california-amount.md](jobs/16-mover-california-amount.md) | 08 | Closed. Pull request #20 is reviewed and fit |
| Closed: 14 Spare: three small finds | [jobs/14-small-finds.md](jobs/14-small-finds.md) | nothing | Closed. Pull request #21 is reviewed and fit |
| Closed: 13 Spare: Form 1099-C, canceled debt | [jobs/13-form-1099-c.md](jobs/13-form-1099-c.md) | nothing | Closed. Pull request #22 is reviewed and fit |

Jobs 03 to 16, K1 and READER are closed. A job that waits for another is open once that one's pull request is no longer a draft. Jobs 17 to 49, 60 to 63a, 64, 66, 67 and 69 are closed. 68 and 70 are handed in, each with a review note. 71 is open. 63b to 63d and 65 are on hold.

## When something is open or done

The state lives in the pull requests on this fork. Nobody ticks anything here.

- **A review note is done** when the description of its pull request has the note's marker line and the pull request is not a draft. A pause note is done with the line alone.
- **A job is done** when a pull request on this fork that is not a draft has the job's marker line in its description. A closed or merged one counts too.
- **Waiting for a person:** if a choice is not yours to make, write the question and the options first under `## Fork only`, add the line `Waiting for an answer: yes` beside the marker line, and go on to the next job. It counts as done until a review note answers it.
- If the work of a note turns out to be done already, check it against the note, add the marker line, and go on.

## Taking work

Several agents may work from this queue at the same time. The first push wins.

- **A new job** is taken by its branch, `codex-job-<number>`. First take it with a take branch (below). Then push `codex-job-<number>` with your first real commit, and open its pull request as a draft with the marker line.
- **The take branch** holds the place, so that no "Take" commit ends up in a pull request that goes to the maintainer. Its name is `codex-take-job-<number>` or `codex-take-pr-<number>-round-<round>`. Put one empty commit on it, on top of the branch you will work from, and push it without force before you write code. If the push is refused, or the branch is there already, someone else has the work. Never merge a take branch.
- **K1 and READER** are both handed in, so nobody takes them now, whatever the last commit is. What follows is how they were taken. They go on from a branch and a pull request that are there already. They began in other chats. Fetch again right before you take one, and look at the last commit on its branch:
  - "Free for the queue": it is free at once, however new that commit is.
  - Still a commit that the job's file names: nobody has pushed since, and the three-hour rule below makes it free.
  - Anything else: someone is on it. Leave it and take the next job. It is free again only by a "Free for the queue" commit, or after three hours with no push.

  An empty commit on that branch takes it, "Take queue job K1" or "Take queue job READER", pushed without force. If the push is refused, or a commit that isn't yours lands after it, the other chat is still working: stop, and leave the job to it.
- **A review note** is taken by its take branch. The work goes on the pull request's own branch. The three "Ready to send" rows need no take branch: add `In work: yes` under "Fork only" and take that line out at the end.
- **If the push is refused, or the branch is already there, someone else has it.** Never force it. Fetch again and take the next one.
- **It stays yours while you push.** Push at least once an hour, to the work branch or, if there is nothing whole to commit yet, an empty commit to the take branch. Work that is not done and has had no push for three hours is free again: take it over with a commit that says so, and go on from what is there. Never start it over.
- **Each agent has its own worktree and its own install.** A linked `node_modules` runs the tests on another agent's code.
- **Stay in the files that the job owns.** Its file lists them. If you need a file that another open job owns, make the smallest change there and name it in the pull request.
- Generated files (`docs/coverage.md`, `docs/form-graph.md`, `desktop/src/data/form-graph.json`, `docs/rule-decisions.md` and the like) may differ between jobs. Make them again on your own branch and expect to make them again later.

## Jobs on a branch that exists

Some jobs go on with the branch of a pull request that the maintainer closed for now. The job's file names the branch, and for that job it is yours to push to. A review note on such a pull request works the same way.

1. Fetch, and merge the maintainer's current `main` into the branch as an ordinary merge, a commit of its own. Never rebase, never force.
2. Push the `main` you merged as `codex-base-<job number>`.
3. Push the merge and open a **draft** pull request on this fork, from that branch to `codex-base-<job number>`, with the marker line. The take branch comes first, as for every job.
4. The description covers the whole change, since the maintainer will read it again from the start: what the pull request does, then what the review asked and what you did about each point.

Pushing there changes nothing in the maintainer's repository. Don't reopen, comment on or open anything there.

## Rules for every job

- **Only this fork.** Never open, comment on or push to anything in `captaincole/OpenReturn`. Fetching its `main` is fine.
- **Never write to** `codex-queue`, `main`, or a branch that a job names as a source. A review note's own pull request branch is yours to push to.
- **New branches.** A new job starts from the maintainer's current `main`, unless its file says otherwise. If `main` has moved since the commit that a file names, take the newest and check the file's line numbers again. This fork's own `main` is old. Push the commit you started from as `codex-base-<job number>`, and use it as the base of the pull request, so the pull request shows only the job's changes. A review note may name one more base branch: push that one too, and only under the name the note gives.
- **The document base.** Some jobs start from it. It is `docs-pr-base` with the maintainer's current `main` merged in. It holds the way that forms are matched and corrected (`recordDocument.ts`), which goes to the maintainer before these jobs do.
- **Hands off, for jobs up to 41.** The list is from December 25 and does not bind jobs 42 to 49. Each of those names its own files. Pull requests #4 (Schedule K-1) and #5 (reading documents in the desktop app) belong to jobs K1 and READER, and the reader's own branch, `codex-job-26`, is reviewed and stays as it is. No other job touches their branches or changes a file listed in [hands-off.txt](hands-off.txt). If a job can't be right without one, leave that part out and write in the pull request what has to change there. A job's file names its exceptions. Lists that every new form must join, such as the index files, are not in there: add your lines and nothing more.
- **`AGENTS.md`** holds the house rules. Follow it and don't change it. A choice in a `DECISIONS.md` stays: if the official text says it is wrong, say so in the pull request.
- **The rule comes first.** Work it out from the official form, instructions or law before you read the code's reasoning, and quote it. Work expected amounts out by hand before the engine runs. Never copy an engine amount into an expected value.
- **A test that fails first,** for each fault, then the fix.
- **No silent wrong number.** What the engine does not know, it asks or names as a stop. No default that hides a missing answer. No needless question or stop either: people the job is not about get the same return and the same questions as before.
- **Public repository.** Only made-up people, and numbers that can't be real. Name no user, reviewer or other private person.
- **Small.** The smallest change of the same quality. An error outside the job goes in the pull request as a note, not in the code.
- **What a job file says is a lead, not a fact,** unless it stands under "Confirmed". Amounts in its table marked as worked by hand are the expected ones: work them out yourself too, and if yours differ, say so and show both.
- **"Enough" ends the job.** What a job names as a full success, a named stop included, is done. Don't widen it.

## The pull request

**The description has two parts.** Above the heading `## Fork only` stands exactly the text that the maintainer will read, and nothing else. Below it stands what is only for this queue. When the pull request goes to him, everything from that heading on is cut.

**Above: the maintainer's form.** `CONTRIBUTING.md` on his `main` is the source. Read it and follow it.

- **At most 250 words.** Lists of PDF links don't count. If it doesn't fit, say less. Don't squeeze sentences into fragments: he reads it on a phone.
- **A change in `engine/` or `sources/`** takes his exact form: one or two sentences on what was wrong and what changed, Issue, Risk (`routine` or `high`, with the harm), Authority (Statute, Regulation, Instructions, Decision), a Before / After table, Verified (Ran, Not run, Self-review), and the PDFs if any changed.
- **Anything else** takes the same short shape: headline, Risk, what changed, an example before and after, Verified and Not run, Self-review.
- **Before means the maintainer's `main`,** never an earlier round of the same branch.
- **Issue:** the number of a real issue. Work on Texas and on the split by state belongs to #1227. If there is none, write "None", and name the closed pull request that this one brings back.
- **Authority:** quote only what you read in the library or at the official source, with its id. "None" is a right answer.

**The self-review comes before the marker line.** Run his skills from `.agents/plugins/openreturn/skills/` on your whole diff against the base, with the finder and the skeptic as separate passes: `review-pr` for every pull request, and `review-tax-correctness` with `verify-form` too when `engine/` or `sources/` changes. Fix what stands, and run them again, at most three passes. The receipt is one line: the skills, the model that ran them, the number of passes, and what was fixed. Write only what ran. If a skill could not run, or the law library was missing, say so there. A review by Claude on this fork is not part of that line.

**Below `## Fork only`:** the marker line, `Built with: <model>, <effort>`, what you left out or were unsure of, longer counts, links to pictures, and your verdict: right, right after changes, or not finished and why.

**Commits.** Each commit says what the code does now. No commit that only reports progress ("Verify 439 so far"), and no empty one: those go on the take branch. Commits that are pushed already stay as they are. Never force. Pictures and results stay out of the pull request's files.

Run: the new tests, every sample return (`npm test`), the unit and integration tests your change can reach, `npm run test:inputs` and `npm run test:pdf` for the samples it touches, `typecheck`, `lint`, `format:check`, and `npm run decisions -- --check`. Setup is as in [check-tax-fixes.md](https://github.com/jackcbogle29-sudo/openreturn/blob/codex-check-tax-fixes/codex-tasks/check-tax-fixes.md#setup).
