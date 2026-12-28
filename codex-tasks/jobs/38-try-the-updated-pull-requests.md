# Job 38: eleven updated pull requests, one look at each in the desktop app

**Marker line:** `Queue job: 38`. **Branch:** `codex-job-38`. **Waits for:** 37, because both need the one app window. **Take it on the Windows computer.**

**Read first:** [try-in-the-app.md](try-in-the-app.md). The result's folder is `codex-tasks/results/updated-pull-requests/`: one `README.md` with a short section for each pull request, and one or two pictures for each.

## Goal

The maintainer rebuilt the desktop app's screens (#1237 to #1245), and our open pull requests were updated to fit. Their tests pass. Nobody has seen the new versions in the app's window. For each one: does the thing that it is about still show?

## The least work

- One build of the kernel, from `main` at `5ae08f8c7`. None of these branches changes the Rust side or the packages, so only the page differs. **Make sure each time that the page comes from the commit you mean.**
- Merge `desktop-build-on-windows` (`5bd45f4d1`) into each **locally**, as in job 37, and don't push that.
- One made-up return and one main case for each, by the table. `main` once, for the first five rows. The others were seen on `main` before.
- The dev window is enough here. Say which one you used.
- **Push after each pull request,** in this order. If your limit runs low, stop after a finished one, hand in what is there and name what is left.

## What the window should show

The branches are on this fork under these names, at the same commits as the maintainer's pull requests.

| | Pull request, branch, commit | What to do | `main` | The branch |
| --- | --- | --- | --- | --- |
| 1 | #1204 `not-ready-while-blank` `0c6f069f7` | Open the sample `nesta`, then `alex`. On the branch, make `nesta`'s Form 1040 PDF | `nesta` "Ready for review", with no refund and no amount owed | `nesta` "Unfinished" on Home and Summary, with the reason, and the PDF's pages are marked. `alex` "Ready for review" on both |
| 2 | #1201 `count-large-gifts` `330464149` | `alex` without his decisions `itemize_vs_standard` and `must_file_schedule_ca`, and with `charitable.cash` 20000 (category `charitable`). Then `charitable.all_to_fifty_percent_organizations` true | The deductions say standard: 4,035 against 15,750. The gifts are left out without a word | No comparison until the second fact is there. Then itemize: 24,035 against 15,750. With the choice made, line 35a is 2,411 |
| 3 | #1203 `ask-estimated-payments` `1bec1f361` | `alex`. In **Ledger → Add Fact**, category `estimated_payments`, key `estimated_tax.payment.q1`, value `4000` | The engine stops with an error. Write down what the window says | Line 26 is 4,000, the refund goes from 585 to 4,585 |
| 4 | #1202 `keep-every-sale` `77446fea3` | `alex` without his decisions `must_file_schedule_d` and `must_file_8949`. Call `ingest-1099-b` in the running app with one long-term sale, basis reported, of 10.5 shares and a gain of 20,000. Call it twice | The sale is in the ledger and not on the return: refund 585 | On the return once: 2,415 owed |
| 5 | #1199 `form-8962-dependents` `490782088` | The branch's sample `vayelle` without `health_coverage.ptc.dependents_modified_agi`. Then answer it with `17240` | Ready, with the tax and the refund blank | Asks for that answer. Then tax 3,156 on line 24 and a refund of 44 |
| 6 | #1232 `ledger-answer-category` `9836774fb` | The first row of [job 28](28-try-ledger-category.md): `nesta`, `1180`, the category left alone | Seen before | The question is gone, line 24 is 224,891 |
| 7 | #1221 `ca-tax-exempt-interest-asked` `f95169a40` | The row `20000` of [job 25](25-try-1221-ledger-again.md) | Never asks | The question is gone. Form 540 line 17 is 470,000, line 64 is 35,220 |
| 8 | #1219 `community-income-of-separate-filers` `e0485cb90` | [Job 18](18-try-1219-community-income.md): the return as it stands, then answer no | Seen before | It asks whether the couple splits its income. After no: ready, tax 5,075, refund 925 |
| 9 | #1220 `education-credit-for-students-on-the-return` `a7c59f7ec` | [Job 19](19-try-1220-student-credit.md): `lini` with Soren, then answer `false` | Seen before | It asks about Soren. Then ready, refund 9,228 |
| 10 | #1222 `old-business-loss-limit` `0b606639d` | [Job 21](21-try-1222-old-business-loss.md), wages of 40,000 | Seen before | Line 8a 17,040, line 11a 24,440, tax 0, and two attachments are asked for |
| 11 | #1223 `care-costs-and-employer-benefits` `ed5d48555` | [Job 22](22-try-1223-care-costs.md), 3,000 and 2,000 for the children, 5,000 in all | Seen before | Three amounts are asked for again, and no credit shows |

**If one is wrong:** describe it, look whether `main` does the same, and go on to the next. Fix nothing.

**The verdict** at the top names each pull request: works in the app, wrong in the app, or not tried.

## Known

**Confirmed by running the engine** at these commits, and at `main` for the first five, on Dec 27: every amount and question in the table except row 4. Rows 6 and 7 were run with the fact stored as the app should store it. **Row 4** is the pull request's own text. By hand: 15% of 20,000 is 3,000, and 585 less 3,000 is 2,415 owed. **Not run:** the window.
