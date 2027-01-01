# Job 67: the 3.8% investment tax is missed when pay with no W-2 lifts income over the limit

**Branch:** `codex-job-67`, from the maintainer's current `main` (`00f9d9271` when this was written), with `codex-base-67` as its base on this fork. **Marker line:** `Queue job: 67`. **Risk:** high, a silent wrong number. **Issue:** none. **Owns:** `engine/src/federal/8960/mustFile.ts`, one new file beside it if you want one, `engine/src/federal/8995-a/resolveInfo.ts` for the answer below, and tests. It waits for nothing. It needs no app: leave the open window of job 64, its checkout and its dev server alone.

## Answer, January 1, corrected: the missing deduction decision (#61, at `570bf4c4e`)

**Take your first option: ask for the decision when it alone picks the form. You may change `engine/src/federal/8995-a/resolveInfo.ts` for it.** The earlier answer here said to change nothing. That was wrong: it leaves the required-inputs check red for the sample `egwene`, and the head of `requiredInputs.test.ts` says what to do then, which is an entry in the form's `missingInputs`.

- **The rule:** `decisions.itemize_vs_standard` is open, and the return would be on Form 8995 with "standard" and on Form 8995-A without it. Then Form 8995-A lists the decision as missing. In every other case nothing is asked.
- **Leave `qbi/incomeBound.ts` and the two expectations in `qbi/whichForm.test.ts` as they are.** Don't put the decision in `optionalInputs/` either: that would take it out of the check for every sample.
- **A W-2 alone asks too now.** `main` has the same hole there: single, W-2 $185,000, a business of $15,000, no decision, and the form changes in silence. Name it in the pull request in one line, as part of the same fix.
- **A test that fails first:** the return without the decision asks for it. With "standard" it files Form 8995 and with "itemized" Form 8995-A, and neither asks.

**Ran,** on a sketch of about ten lines on top of `570bf4c4e`. The decision was taken out of each of the 362 samples:

| | `main` | #61 | #61 with the sketch |
| --- | --- | --- | --- |
| Samples that change in silence | 0 | **1, `egwene`** | 0 |
| Samples that ask for the decision while it is there | 0 | 0 | 0 |

The line 13a amount ($2,368) and the tax ($40,984) of `egwene` don't move, and 294 unit tests of 8960, 8995 and 8995-A pass. `npm run test:inputs` itself was not run here: run it in full.

## Goal

`magiUpperBound` decides whether Form 8960 files. It means to add up every income item, so that it can only be too high. It counts Forms W-2, tips and Forms 1099-R, and leaves out the rest of the pay on Form 1040 lines 1a to 1h. So a person whose household pay lifts income over the limit gets a finished return with no 3.8% tax and no question. The same number picks between Form 8995 and 8995-A for a business, and there the wrong form is silent too.

## What is right

Single. All of it run on `main` and on a prototype, the tax on investment income worked by hand:

| Return | Right | `main` |
| --- | --- | --- |
| W-2 $198,500, household pay $3,000 (line 1b), interest $1,500 | AGI $203,000, $3,000 over $200,000. 3.8% of the smaller, $1,500: **$57**. Tax **$37,844** | **No Form 8960, $37,787, ready** |
| W-2 $201,500, interest $1,500 | $57 | $57. Must stay |
| W-2 $196,500, household pay $2,000, interest $1,500: $200,000 exactly | No Form 8960 | The same. Must stay |
| W-2 $180,000, household pay $30,000, a service business with $20,000 | Form 8995-A, line 13a **$1,753** | **Form 8995, $3,946. Tax $701 too low, ready** |

With $3,000 in place of the household pay, each of these loses the same $57 on `main`: a Form 2106 excess reimbursement (line 1a), Medicaid waiver payments (1d), taxable care benefits (1e), adoption benefits (1f), Form 8919 wages (1g), and on 1h excess deferrals and moving reimbursements. They have one cause and one place, so they belong in this one small pull request.

**Law:** `irs-8960-inst-2025::sec::who-must-file::b01`, `::application-to-individuals::b01` ("3.8% of the smaller of (a) or (b)"), `::line-13-modified-adjusted-gross-income-magi::b01`, `usc-26-2025::sec::s1411::a`, `::b` and `::d`, and `irs-1040-inst-2025::sec::line-1b::b01`. Read them yourself before the code.

## Success

- The four returns above, and one test for each of the eight sources.
- **One test more, added January 1: shared pay with taxable care benefits.** Head of household in Texas, own pay $215,000 and spouse's $179,000, all shared, $5,000 in box 10 with $3,000 of care costs ($2,000 taxable on line 1e), $2,000 of separate interest: AGI $201,000, Form 8960 **$38**, line 24 **$33,851**. It passes on `main` and on #61 today. It is there for the join: #57 alone loses the $38, so this test goes red if somebody merges the two wrongly. With the two pays swapped ($179,000 own) the $38 is still missed on #61 alone and comes back only with #57 joined, so that one is not for this pull request.
- Nothing is counted twice. Tips (1c), and on 1h disability pensions and corrective distributions, are in the bound already, so don't add the total of line 1h.
- No new question and no empty Form 8960 for anybody below the limit. All samples keep every line and question, as they do on the prototype.

## Traps

- **A test on `main` holds the fault in place.** `engine/tests/unit/federal/8995-a-schedule-a/form.test.ts`, "householdEmployeeWages pushing actual taxable income into the phase-in range", expects `false` from the bound. It has to be `true`. That is the one old expectation that changes. Say so in the pull request and why.
- **Lines 1e and 1f** need AGI or earned income to work out what is taxable, so the bound can only take the benefits before the exclusion. That is too high and never too low. On the prototype $5,000 of care benefits, all excluded, at $199,500 filed no form and asked nothing. The same bound also decides whether `claimableAsDependent.ts` may skip a question, so check a person with very low income and such a benefit.
- **The join with #57 counts household pay twice, with no conflict and no failing test.** #57 (`codex-job-63a`) adds `additionalWagesForMagi` to this function for returns with Form 8958. Put your term **directly after `sumW2Box(inputs, "box1")`**, where git then reports a conflict. Whoever joins them takes `additionalWagesForMagi` out and keeps `communityWagesInLine1a(allocation)`. The return that shows it: a separate return in Texas, own pay $60,000, spouse's $180,000, all shared, and household pay of $3,000. The bound must be **$123,000**, not $126,000. Try the join in a local merge with the head of `codex-job-63a`, don't push it, and write under `## Fork only` what to do and that test.

## Not for this job

Name them in the pull request, and change nothing:

- Other income that the bound also misses, each run on `main`: box 10 of a 1099-INT, tax credit bond interest, a casualty gain and REMIC income ($114 on $3,000, since they are investment income too), and an earlier year's Form 8915-F income, a failed HSA testing period and too much employer money in an HSA ($57).
- Household pay alone never brings the questions for the earned income credit (`hasOtherLine1zEarnedIncome` in `schedule-eic/possible.ts`): at $12,000 and age 40 a credit of $542 is missed.

## Confirmed and not checked

**Ran:** the returns above on `main` and on the prototype, the eight sources, the join, all 362 samples with no change, and the tests for 8960, 8995, 8995-A and the claimable question. **Not checked:** joint returns, typecheck, lint, PDFs, integration and desktop tests. Strike benefits have no fact, so they can't be stated at all.
