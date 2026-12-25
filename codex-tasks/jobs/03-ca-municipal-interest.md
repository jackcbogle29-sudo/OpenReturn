# Job 03: California tax on other states' bond interest

**Marker line:** `Queue job: 03`. **Branch:** `codex-job-03`. **Waits for:** nothing.

**Owns:** `statedAdjustments.ts`, `partIStated.ts`, `partIWaits.ts` and `resolveInfo.ts` in `engine/src/state/ca/schedule-ca`; `engine/src/state/ca/schedule-ca-540nr/resolveInfo.ts`; `engine/src/facts/kinds/caScheduleCaAdjustments.ts`; Cade's `ingestShared.ts` and `ingest1099Forms.ts`; in the brokerage skill (`brokerage1099.ts`), only the text on tax-exempt interest.

## Goal

California taxes interest from other states' bonds, and dividends from a fund that holds too little in California and U.S. bonds. No form prints how much of it California taxes. On the maintainer's `main` nothing asks, so a Californian with a New York bond fund gets a finished return with too little tax. The branch `ca-other-states-municipal-interest` (`1b38e5a5`) asks. Judge it, close what is open below, and make it ready for the maintainer.

## Success

| # | Case (2025, made up) | Right result |
| --- | --- | --- |
| 1 | Full-year couple, wages 450,000, standard deduction, Form 1099-INT box 8 of 20,000, all from New York bonds | Waits for one answer. With 20,000: Form 540 line 31 is 35,526. Without the interest it is 33,666. By hand: both taxable incomes, 438,588 and 458,588, are in the 9.3% bracket, and 20,000 x 9.3% = 1,860 |
| 2 | The same, all from California bonds, answer 0 | 33,666, and no second question |
| 3 | A fund's Form 1099-DIV box 12, below 50% in exempt bonds; one above 50% | All of box 12 is taxed; only the part from other states' bonds |
| 4 | Case 1 answered, then the form leaves the return | 33,666. The old 20,000 no longer counts |
| 5 | Case 1 answered, then a corrected form with box 8 of 5,000 | The question comes again |
| 6 | The same form read twice, or a change in box 1 only | The answer stays |
| 7 | A part-year resident on Form 540NR, and a nonresident | Both wait. Column E is asked only when California taxes some of the interest, and it goes stale like column C |
| 8 | No California return, or no tax-exempt interest | No new question, no changed amount |

Enough: cases 1 to 8, with Forms 1099-INT and 1099-DIV and the Schedule K-1 as `main` holds it. A child's interest on FTB 3803 may stay as it is, named in the pull request.

## How it fits together

`ingest-1099-int` or `ingest-1099-div` (`ingest1099Forms.ts`) writes the form. Form 1040 line 2a adds up the tax-exempt interest. `exemptInterestAnswer` in `schedule-ca/statedAdjustments.ts` then requires `ca_540.schedule_ca.addition.2b`, one number for all forms together. Schedule CA line 2 column C, Form 540NR's columns C and E and FTB 3526 line 4a read it. When a form changes the interest, `recordCountedFact` in `ingestShared.ts` sets the answer to null, and Cade asks again.

## Direction, not a plan

The question is right: one number, 0 allowed. The weak part is how an answer goes stale. Each tool must remember to take it back, so every other way to change a form is a hole: removing it in the app, editing a fact, a new tool.

Let the engine decide it. Keep with the answer the tax-exempt total that it was given for, and count it as missing when the total on the return is another one. Then no tool has to know, and later jobs with new forms get it for free. The least that is safe: an answer above Form 1040 line 2a never counts. How the total is stored, and what an older answer means, are yours to decide. Rejected: one answer for each form. People answer from a year-end page that covers many bonds.

Cade's words are part of the job: someone with only the statement in hand must be able to answer, the 50% rule included.

## Start and limits

Start `codex-job-03` from `ca-other-states-municipal-interest`, bring in the maintainer's current `main`, and use that merge, before your own changes, as `codex-base-03`. The author's branch stays as it is.

Exception to "hands off": the branch already changes `state/ca/3526/income.ts` and `state/ca/540-2ez/qualification.ts`, which pull request #4 changes too. Keep what is there. Change them further only where the job fails without it, and name each such change.

## Traps

- California's list has exceptions. It taxes obligations of American Samoa, and of the District of Columbia when issued after December 27, 1973. It does not tax those of the United States and its other territories. Check Cade's list against the instructions for Schedule CA line 2.
- `readCaScheduleCaStatedAmounts` reads the category `state_local_tax` only. The same key under another category counts as no answer.
- A recorded `decisions.scope.must_file_schedule_ca` = false switches off the schedule and this question with it. Name it, don't solve it here.
- A nonresident owes no tax on this interest itself, but it raises the rate on the rest. So the question stays.

## Known

**Confirmed by running, on `main` at `d8d60ed3`:** case 1 without an answer is ready to file, nothing pending, line 31 33,666. With the answer recorded by hand, 35,526.

**Confirmed by running, on `1b38e5a5`:** case 1 waits, and gives 33,666 with 0 and 35,526 with 20,000. Box 12 waits too. Case 4 is wrong: with the form gone and the answer still there, the return is ready with 35,526. The same with box 8 down to 5,000 and the answer left at 20,000. A part-year return (the sample `nildra`) and a nonresident one (`malenarin`) wait as well. In a small runner without PDFs, the 333 synthetic samples match their locked amounts, but for three lines of `laras` and `nesta` that differ in that runner on `main` too.

**Confirmed by reading:** the tools take back the column C answer only, never the column E answer `ca_540nr.california_amount.2b`. The branch merges with `main` at `d8d60ed3` without a conflict.

**Said by others, not confirmed:** 361 of 361 sample returns pass and only `annoura` needed the new answer. **Not run:** filled PDFs, the full engine suites, a real model.

**A note, not work:** nothing asks which part of a fund's ordinary dividends is from U.S. Treasury bonds, which California does not tax.

Texts: instructions for Schedule CA (540), line 2; FTB Publication 1001; R&TC 17143 and 17145.
