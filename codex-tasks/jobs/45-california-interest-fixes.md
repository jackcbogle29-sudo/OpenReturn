# 45: Other states' bond interest, the wait on Form 540NR

Status: ready. Work branch `ca-tax-exempt-interest-asked` at `f95169a40`, with the maintainer's `main` at `454d830da` merged in as an ordinary merge. Base `codex-base-45`, a copy of `454d830da`. Marker `Queue job: 45`. Waits for nothing. Upstream it answers the notes on closed pull request #1221.

## Goal

California taxes the interest on other states' bonds, and no form says how much of it there is. The branch asks. Form 540 waits for the answer. Form 540NR, the return of people who lived in California for part of the year or not at all, asks too, but shows finished amounts that count the interest as $0. After this job every California line that depends on the answer is blank until it is there, and right once it is.

## Success

The merge:

- `cade/src/tools/core/taxFacts.ts` keeps both sides. The branch turns a typed number into an answer tied to the year's interest total (`bindInterestAnswers`). `main` runs its payment check and the write one call at a time (`inTurn`). The binding goes inside that turn, after the payment check and before `recordFacts`. Both imports stay.
- Two calls of `record-tax-facts` in one turn of Cade, the first with the taxed part ($8,000), the second with the California share ($5,000), leave nothing pending. With the binding outside `inTurn`, the share is asked again.
- The desktop test is `desktop/tests/unit/core/ledgerInterest.test.ts`. Only its import paths change. Nothing is left at the old place.

The wait. Every person is made up and single, takes the standard deduction of $5,706, and has $20,000 in Form 1099-INT box 8 unless the row says none. "C" is the part California taxes (`ca_540.schedule_ca.addition.2b`), "E" the California share of it (`ca_540nr.california_amount.2b`).

| Return on Form 540NR | Line 17 | 31 | 32 | 35 | 74 |
|---|---|---|---|---|---|
| **N** Nonresident, $100,000 of wages, $60,000 for work in California, no bonds | 100,000 | 5,209 | 60,000 | 56,576 | 3,031 |
| N, C not answered. Today: the row above | blank | blank | blank | blank | blank |
| N, C 20,000, E not answered (right today) | 120,000 | 7,068 | blank | blank | blank |
| N, C 20,000, E 0 | 120,000 | 7,068 | 60,000 | 57,147 | 3,455 |
| N, C 0 (E is not asked) | 100,000 | 5,209 | 60,000 | 56,576 | 3,031 |
| **P** Part-year: moved in on September 1, $114,000 of wages, $36,000 after the move, no bonds | 114,000 | 6,510 | 36,000 | 34,198 | 2,007 |
| P, C not answered. Today: the row above | blank | blank | blank | blank | blank |
| P, C 20,000, E 5,000 | 134,000 | 8,370 | 41,000 | 39,254 | 2,512 |
| **S** Sample `nildra` (part-year, share sales, $3,700 on Schedule CA line 7a column B), no bonds | 113,400 | 6,454 | 33,800 | 32,099 | 1,877 |
| S, C not answered. Today: 117,100, 6,798, 33,800, 32,153, 1,917 | blank | blank | blank | blank | blank |
| S, C 20,000, E 5,000 | 133,400 | 8,314 | 38,800 | 37,140 | 2,373 |

By hand, row N with C 20,000 and E 0: line 19 is 120,000 - 5,706 = 114,294. Line 31 is 3,201.97 + 9.3% x (114,294 - 72,724) = 7,068. Schedule CA (540NR) Part IV: 60,000 / 120,000 = .5000, 5,706 x .5 = 2,853, line 35 is 57,147. Line 36 is .0618, line 37 is 3,532, line 39 is 153 x .5000 = 77, line 74 is 3,455. California taxes none of the bond interest itself, but the rate rises: $424 more. The settled rows were worked by hand from the form and then run. Work them again yourself.

While C is not answered:

- Blank: Form 540NR lines 14 to 17, 19, 31, 32, 35 to 40, 42, 63, 74, 101, 103, 104 and 125. Schedule CA (540NR) line 2b columns C, D and E, lines 10 and 27 columns B to E, Part IV lines 1 and 3 to 5.
- Still there: Form 540NR lines 7 to 13, 18, 81 and 88, every column A, and columns D and E of the wages.
- With $1,000 in box 1 as well, lines 32, 35 and 74 are blank today but 17, 19 and 31 are not, and line 2b column D prints 1,000. All of these are blank after the change.
- The question for C is on the list and the one for E is not. No line is marked as a gap because of the wait.

Everything else:

- A return with no such interest has the same lines, questions and forms as before. All 362 samples stay the same, field by field.
- The other answers that Schedule CA Part I waits for now hold Form 540NR too. Example: sample `malenarin` with $2,000 of stated business depreciation and no California amount shows line 74 as $166 today, and must be blank.
- FTB 3526: sample `tcb-ca-005` with a $20,000 bond statement and no answer. Its $5,200 of other investment income covers the $1,900 of interest paid whatever the answer is, so the deduction is $1,900 in the end. Today, while line 4a waits, lines 4f and 8 show 0 and Form 540 line 18 shows 39,959 in place of 41,859. After: lines 4f, 6, 7, 8 and 10 are blank with line 4a, and line 18 shows 41,859.
- Schedule P: while line 15 waits, lines 19 to 24 are blank, on both the 540 and the 540NR schedule. Today they count the taxable income as 0. Some returns get the schedule only once the answer is in. That is right: its own test for who files needs those lines.

## Structure

One notion, not two. `partIWaits` (`engine/src/state/ca/schedule-ca/partIWaits.ts:70`) already says whether an amount of Part I is unknown, and already has the bond interest. Schedule CA (540NR) runs the same Part I rules, and Form 540NR borrows Form 540's lines 14 to 19 through `fromForm540`. Only the question "which Schedule CA files?" is wrong. Do not add a second test that knows only the bond interest: health account earnings, a treaty exemption and depreciation leak the same way.

1. `scheduleCaWaits` in `engine/src/state/ca/540/taxableIncome.ts:77` counts Schedule CA or Schedule CA (540NR), whichever files. This settles lines 14 to 31 and, through line 36, line 74.
2. `totalLine` in `engine/src/state/ca/schedule-ca-540nr/columns.ts:166`: line 10 column E waits while `partIWaits` is true. A named gap still comes first. Line 27, Part IV and Form 540NR lines 32 and 35 follow by themselves.
3. Column D of lines 10 and 27 waits in the same way, and column D of line 2b waits with its own column B or C (`bindings.ts:121` in that folder). The FTB says line 27 column D "should be the same as the amount on Form 540NR, line 17", so the two may never differ.
4. Two readers one step on still count the blank as 0. `engine/src/state/ca/3526/bindings.ts:112`: line 4f waits with line 4a. `engine/src/state/ca/schedule-p/bindings.ts:383`: line 19 waits with line 15. The 540NR schedule uses that same rule, and its comment in `schedule-p-540nr/partI.ts:86` already promises it.

That is about ten lines of engine code. Correct the comments that say only Schedule CA (540) holds these lines.

## Traps

- Waiting only in column E does not help lines 17, 19 and 31. Waiting only in `scheduleCaWaits` leaves 32 and 35 wrong. Test both sides.
- The bond-only return is the hard one. Its line 2b has no amount in any column, so column E reads as "nothing here", not as "waits".
- A wait is not a gap. Keep it `undefined` with the key asked.
- `lawAudit.test.ts` of Schedule CA (540NR) calls `columnDOf(form, "c27")` and Part IV line 3 with only a few fields. If you change that signature or make Part IV read the printed line 27 column D, those tests break for no reason. Part IV line 3 already stops when line 1 is blank.
- Line 27 column D must still print 0 for a real total of $0.
- Schedule CA decided not to file stays as it is: no question, no wait.

## Confirmed

Run with a prototype of points 1 to 4 on the merged tree, without the real test runner:

- Every settled row of the table, and today's wrong amounts.
- All 362 samples: no field, question or filed form changed.
- The bond statement added to the 9 samples that file Form 540NR and compared with C 0 and C 20,000: today 158 lines show an amount too early. With the prototype 11 are left: three that hold only a contribution, and eight on a Schedule P (540NR) that joins two business owners' returns for its own question (both under Leave out).
- The question always ends: C is asked whenever Schedule CA (540NR) files, a 0 counts as an answer, and E is asked only after C and only when there is interest to share.
- The desktop test fails to load at the old place and passes at the new one. The Cade tests for this interest (3) and for estimated payments (17) pass with the merge as described. The two-calls case fails with the binding outside `inTurn`.
- Form 540 2EZ is already ruled out by any such interest. FTB 3853 waits through Form 540 line 17. Cade's and the app's summaries read Form 540 only, so they never show the wrong 540NR amounts. The PDF prints what the lines hold.
- 883 California unit tests: Form 540, Form 540NR, both Schedules CA, both Schedules P, FTB 3526 and FTB 3853.
- The first, second and fifth points under Leave out were also run on plain `main`.
- Open pull request #1232 merges with the branch without a conflict (`git merge-tree`). It gives the same category, `state_local_tax`.

Maintainer's points: 1 right. 2 right for all five lines. Its cause is two places, not one, and both can ask `partIWaits`.

## Not checked

The filled PDF, the full required-inputs run, the typecheck, lint and the app's window. The quote on line 27 column D comes from the FTB's 2025 Schedule CA (540NR) instructions through a web reader: check its wording in the library. The FTB's line by line text for column E past the general rule ("all income from all sources while a resident of California and income from California sources while a nonresident") was not read again.

## Owns

`cade/src/tools/core/taxFacts.ts` (the merge), `cade/tests/integration/caExemptInterest.test.ts`, `desktop/tests/unit/core/ledgerInterest.test.ts`, `engine/src/state/ca/540/taxableIncome.ts`, `engine/src/state/ca/schedule-ca-540nr/`, `engine/src/state/ca/3526/bindings.ts`, `engine/src/state/ca/schedule-p/bindings.ts`, and their tests.

**Overlaps:** none expected with 42 to 44, 46 and 47. Job 49 may touch the California form registry, not these files.

**Leave out**, and name in the pull request:

- Form 540NR line 7a while the California loss carryover is not stated. `partIWaits` knows Schedule D (540) but not Schedule D (540NR), so sample `nildra` without that answer shows line 17 as 117,100 and line 74 as 1,917. This is on `main` too and has nothing to do with bonds.
- "Amount you owe" that holds only a contribution while the tax waits (Form 540 line 111, Form 540NR line 121). Also on `main`.
- While any California answer is open, a business owner on Form 540NR can be asked for the minimum tax exclusion (`ca_amt.amti_exclusion`), and the question goes away with the answer. This is how a form that files by its own lines works today, on Form 540 too.
- A return that also needs a form the engine figures for Form 540 only stays blank behind that named gap. Before, it printed a number.
- Schedule CA Part II takes a blank FTB 3526 line 10 as no difference, so Form 540 line 18 shows the deduction before that difference while FTB 3526 waits for any answer. Also on `main`.
- A child's interest on FTB 3803.

## Check

Fail first: the 540NR rows N, P and S with C not answered, the box 1 case, the depreciation case, the FTB 3526 and Schedule P cases, the two calls in one turn, and the desktop test after the merge. Put the 540NR cases in `engine/tests/unit/state/ca/schedule-ca/taxExemptInterest.test.ts`, which already runs `nildra` and `malenarin`. Assert at least `form-540nr.1.line.17_agi_all_sources`, `form-540nr.1.line.32_ca_agi` and `form-540nr.2.line.74_total_tax` as `undefined`, and the settled amounts after the answer.

Then the California unit tests, all samples, the Cade and desktop tests, and the required-inputs and PDF runs for `nildra`, `malenarin`, `jisao`, `annoura` and `tcb-ca-005`. Merge the maintainer's `main` first and make the merge its own commit, so the fix reads alone.
