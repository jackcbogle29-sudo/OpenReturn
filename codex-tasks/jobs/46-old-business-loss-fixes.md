# Job 46: the limit on an old business loss waits for an answer, and stops for a REMIC (#1222)

**Stands:** the maintainer reviewed #1222 in full, closed it for now, and named two points and two options. Both points are real. **Branch:** `old-business-loss-limit` (head `0b606639d`). Merge the maintainer's `main` at `454d830da` into it first, as an ordinary merge: it is clean. **Base:** `codex-base-46`. **Marker line:** `Queue job: 46`. **Waits for:** nothing.

## Goal

Somebody still has part of a business loss from 2018 or later. The engine works the return out once without the loss, takes 80% of that taxable income, and deducts no more than that. The branch does this right on a finished return. On a half answered one it says "the engine can't do this" where it should say "I am waiting for your birth date", and it puts Form 6251, and sometimes Form 172, on the draft for no reason. After this job a wait is a wait. And the rare owner of a REMIC residual interest gets a named stop in place of a deduction that is too large.

## The rule

- 26 U.S.C. 172(a)(2)(B)(ii): 80% of the excess of "taxable income computed without regard to the deductions under this section and sections 199A and 250" over the losses from before 2018. Form 172 instructions, "How To Carry an NOL Back or Forward", say the same.
- 26 U.S.C. 860E(a)(3)(B): "Any excess inclusion for any taxable year shall not be taken into account" in "determining taxable income for such taxable year for purposes of subsection (a)(2)(B)(ii)(I)" of section 172. So it **must** be left out of the 80% base. It stays in the return's own income, and Form 1040 line 15 keeps it as a floor (860E(a)(1), `line15`).
- `AGENTS.md`: "A line never waits with nothing to ask."

## Success

All 2025, standard deduction. Amounts worked by hand first, then run. "Papers" are the two attachments that the branch already asks for. "Today" is the branch with `main` merged.

| # | Return | Line 8a today | Wanted |
| --- | --- | --- | --- |
| 1 | Single, 67, wages 90,000, loss 60,000 of 2022, SSN missing (the senior deduction needs it) | Stop, "The amount is missing". Form 6251 files, 14 stops, Form 1040 counts 1 unsupported line | Blank and waiting. Pending: `identity.ssn` and the papers. No Form 6251, no Form 172, Form 1040 counts 0 |
| 1b | The SSN given | 53,720 | 80% x (90,000 - 17,750 - 5,100) = **53,720**. Line 15: 36,280 - 17,750 - 6,000 = **12,530** |
| 2 | Single, wages 120,000, a rental with rent 10,000 and costs 40,000, "active participation" not answered, loss 80,000 of 2022 | Stop. **Forms 6251 and 172 both file** | Waiting. The rental is asked. Neither form files |
| 2b | Answered yes | 71,400 | Allowance 15,000: 80% x (105,000 - 15,750) = **71,400**. Line 15 **7,850** |
| 2c | Answered no | 80,000 | No rental loss: 80% x 104,250 = 83,400, so the whole **80,000**. Line 15 **24,250** |
| 3 | Couple, wages 60,000, loss 60,000 of 2022, birth date missing. The same with the filing status missing | Stop, Form 6251 files | Waiting. With the answer: 80% x 28,500 = **22,800**, line 15 **5,700** |
| 4 | Couple with Social Security only, no Form W-2, loss 60,000 of 2022, `decisions.scope.must_file_federal` open | Stop, Form 6251 files | Waiting for that decision |
| 5 | Case 3 with its answers, but Form 1040 decided not to file | Stop, "The amount is missing" | A stop that says Form 1040 does not file. No answer would ever end a wait |
| 6 | Case 3 with its answers, and a canceled debt that names a Form 1099-C nobody recorded | Stop with that reason | The same |
| 7 | Case 6 with the birth date missing too | Stop with that reason | The same: a stop beats a wait, whichever line comes first |
| 8 | Single, wages 60,000, a REMIC with 10,000 of income, all of it excess inclusion, loss 80,000 of 2022 | **43,400**, line 15 10,850, tax 1,088. Wrong: the law gives 80% x (70,000 - 15,750 - 10,000) = 35,400, line 15 18,850, tax 2,027 | A stop that names section 860E(a)(3) and `usc-26-2025::sec::s860e::a-3` |
| 9 | Case 8 with the excess inclusion 0 | 43,400 | **43,400** |
| 10 | Case 8 with the excess inclusion not answered | 43,400 | Waiting. The REMIC is asked, as today |
| 11 | Case 8 with the birth date missing too | Stop, "The amount is missing" | The stop of case 8 |
| 12 | Case 8 with a loss of 50,000 from 2016 only | 50,000, line 15 10,000 (the floor) | The same: a loss from before 2018 has no 80% limit |

Also:

- While line 8a waits, these are blank: Form 1040 lines 11a, 15, 24, 35a and 37, Form 540 lines 17 and 64, Form 540NR lines 17 and 74.
- Every sample keeps every line, form and question. Every settled amount in `limitOnReturn.test.ts` stays.
- A return without an old loss, or with none from 2018 on, runs the forms no more often than before.

## Structure

One reason per line of the first evaluation (Form 1040 lines 11b, 12e, 13b), and one place that sorts them: `engine/src/federal/172/limitIncome.ts`.

| The line without the loss | Line 8a |
| --- | --- |
| An amount | goes into the sum |
| Its own stop, or blank behind one (`behindGap`) | the stop, with the reason of its root, as today |
| Blank with neither | waits |
| No line, Form 1040 waits for its decision | waits |
| No line, Form 1040 does not file | a stop that says so |
| 13b blank and Schedule 1-A does not file | 0, as today |
| Several at once | any stop first, then any wait, then the sum. `gapsOnRead.ts` has the same order |

1. `taxableIncomeBeforeNol` (line 27) returns an amount, a stop or `"waiting"`, as the maintainer proposes. The word is already in use one step on: `line8aHold` returns it, and Schedule 1 lines 9 and 10, Form 172 line 23 and Form 6251 line 2e handle it. So no reader changes.
2. `nolLimitIncome` in `172/filingInfo.ts:41` and the two parameters in `evaluateForms.ts` take the wider type. In `schedule-1/nolDeduction.ts`, `deductionOf` passes `"waiting"` on, and `line8a` turns it into `undefined`. Keep the stop for a `nolLimitIncome` that is missing (line 36): that is a fault of ours, not a wait.
3. The REMIC check goes into the same function as one more part. It takes the pass (`forms` and `filingInfo`) in place of `forms`. Reuse `excessInclusionFloor` from `schedule-e/excessInclusion.ts`: `"waits"` waits, more than 0 is the stop, 0 or `undefined` is nothing.
4. `evaluateForms.ts:64-68`: the first evaluation calls `formsPass(..., [])` once (first option below). `settle` then has one caller and goes back to the shape on `main`.
5. `172/QUESTIONS.md` item 15 and `schedule-e/QUESTIONS.md` item 5: one sentence each on the REMIC stop. The second still says that only Form 172 stops.
6. `cade/src/skills/netOperatingLoss.ts`, last point: see the second option.

**The two options:**

- **`formsPass` for `settle` in the first evaluation: take it.** The further pass exists for forms that file by their own lines. There are 13 (credits, taxes, refunds, Form 172, California), and none feeds lines 11b, 12e or 13b. It saves 13 trial forms on every such return, and a whole run of all forms when one of them files. Say in the comment why one pass is enough.
- **`get-case-state` and Schedule 1: fix the skill, leave the tool.** He is right: the skill says "Read the deduction from Schedule 1 line 8a", and no tool gives Cade that number. Change the sentence: the allowed amount prints on Schedule 1 line 8a of the finished documents, and Cade does not work it out or state it. A summary of Schedule 1 in every turn of every return is a change of its own.

## Traps

- **`amount()` can't tell "missing" from "waiting" by the text.** A plain blank has neither `unsupported` nor `behindGap`. An answer that a line asks for itself (`missingFactKeys`) is such a blank too, and is a wait.
- **Returning at the first line that has no number** hides a stop behind a wait (case 11). Look at all parts first.
- **Don't take the excess inclusion off at the end and go on.** That is right only when nothing depends on income. A couple with wages 40,000, benefits 24,000 and an excess inclusion of 10,000: taken off at the end the base is 28,900, left out of the income it is 21,300, because the taxed benefits fall from 20,400 to 12,800. That is 6,080 of deduction. The law could be computed by a first evaluation without the item, but no form or instruction shows it. The stop he asks for is right, small and enough.
- **The stop belongs to losses from 2018 on.** Inside `taxableIncomeBeforeNol` that comes by itself (case 12).
- **Two tests hold the old behavior.** `limitOnReturn.test.ts:304` expects the stop with "13b" in it: it becomes case 1. Line 266 counts calls of `withFormsFiledByTheirLines` and will see one in place of two. Count runs of all the forms instead: 1, 1, 1, 1 and 2.
- **A circle:** the first evaluation has no `nol.carryovers`, and `formsPass` never calls `evaluateForms`. Keep both. The comparison of the deductions calls `evaluateForms`, never the other way.

## Confirmed

By running, on the merged branch and on a trial of this design:

- Every row of the table, today and after. The maintainer's point 1 is right, for both forms and the count. Form 172 joins only when the return has a loss or a deduction that could make a new one. Point 2 is right. So are both options.
- A wait always has a question. 12,108 returns: each of the 362 samples with a 20,000 loss of 2022 added, whole and with one fact or decision taken out at a time, with only the wait built in. The three lines have amounts in 10,713, a real stop in 73, and a wait in 1,322. No question of the first evaluation is missing on the return, and neither form files because of the wait. Only the sample `ila`, who files no Form 1040, waited with nothing to ask: that is case 5.
- How often it goes wrong today: a quarter of the same returns (2,998) has 370 false stops. 326 of them put Form 6251 on the return for no reason, 21 Form 172.
- One pass and the settled return give the same lines 11b, 12e and 13b on all 362 samples and on every return above that stops or waits.
- All 362 samples: the same lines, forms and questions on the branch and on the trial. Against `main` no line moves, and `galina` and `ulin` ask for the paper that the branch adds.
- Cost: with no loss the return and the comparison run all forms twice, as on `main`. With a loss from 2018 on they run them four times, about 0.7 against 0.4 seconds here.
- The unit tests of Forms 172 and 6251, `filesWhenItsLines` and the excess inclusion pass on the trial, but for the two named above. The engine source of the trial type-checks.

By reading, through a web reader: 860E(a)(3) and 172(a)(2)(B)(ii)(I) at the Legal Information Institute, and the Form 172 instructions, which don't mention REMICs. Check the wording in the library before you quote it. `usc-26-2025::sec::s860e::a-3` is in the repository (`schedule-e/QUESTIONS.md:44`), and `a-1` stands in `line15`.

**Not checked:** the id in the statute file itself, which is not in git. Lint and format, `importCycles.test.ts`, the filled PDFs, the app.

## Owns, overlaps, leave out

- **Owns:** `engine/src/evaluateForms.ts`, `engine/src/federal/172/limitIncome.ts` and `filingInfo.ts`, `engine/src/federal/schedule-1/nolDeduction.ts`, the two `QUESTIONS.md` items, `cade/src/skills/netOperatingLoss.ts`, and `limitOnReturn.test.ts`.
- **Overlaps:** none. Jobs 44, 45, 47, 48 and 49 change none of these files.
- **Leave out, a line each in the pull request:**
  - Some California working lines count a blank Schedule 1 line 9 as 0 while it waits: Schedule CA lines 10 and 27 column A, Schedule CA (540NR) Part IV, Schedule P (540NR) lines 19 to 24. `main` does it for every such wait, for example a canceled debt. Form 540NR line 121, "amount you owe", can then hold a contribution alone. While line 8a was a stop these were blank, now they show until the answer is in. No AGI on all income, total tax or refund does. Job 45 has the cure, `partIWaits`. The loss needs one condition there (`line8aHold(0, info) === "waiting"`), **after** job 45 is in: before it, that condition makes Form 540NR line 35 wrong on one more sample (`nildra`).
  - Form 6251 line 2f takes 90% of an income that includes excess inclusions, and 860E(a)(4)(C) disregards them. Read, not run.

## Check

Fail first: cases 1, 2, 3, 4, 8, 10 and 11, each with its pending keys and `files("form-6251")` and `files("form-172")`. Then the unit tests of Forms 172, 6251, 1040 and Schedules 1 and E, `importCycles.test.ts`, `npm test`, `npm run test:inputs` and `npm run test:pdf` for `galina`, `ulin`, `kairen` and `masema`, the Cade skill tests, and the gates. No generated file changes. Tell the pull request with case 2 before and after.
