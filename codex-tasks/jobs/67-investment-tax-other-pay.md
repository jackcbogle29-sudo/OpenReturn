# Job 67: the 3.8% investment tax is missed when pay with no W-2 lifts income over the limit

**Branch:** `codex-job-67`, from the maintainer's current `main` (`00f9d9271` when this was written), with `codex-base-67` as its base on this fork. **Marker line:** `Queue job: 67`. **Risk:** high, a silent wrong number. **Issue:** none. **Owns:** `engine/src/federal/8960/mustFile.ts`, one new file beside it if you want one, and tests. It waits for nothing. It needs no app: leave the open window of job 64, its checkout and its dev server alone.

## Answer, January 1: the missing deduction decision (#61, at `c9048b321`)

**Neither option. Change nothing in `8995-a/resolveInfo.ts` or in `qbi/incomeBound.ts`.** `main` does the same today with a Form W-2 alone, on purpose: `qbi/whichForm.test.ts` holds it ("the reviewer's case with no deduction decision"), and at or below the limit Form 8995-A gives the Form 8995 result. Household pay now behaves like a W-2, and that is what this job is for. Both returns are single, with a business of $15,000, run at whole-return level:

| Return | Deduction decision | `main` | #61 |
| --- | --- | --- | --- |
| W-2 $185,000 | standard, then none | 8995, then 8995-A. Line 13a $2,960 and tax $36,710 in both | the same |
| W-2 $155,000, household pay $30,000 | standard, then none | 8995 in both. $2,788 and $38,263 | 8995, then 8995-A. $2,788 and $38,263 in both |

No amount moves, so there is nothing to ask the person. Name it in one line under `## Fork only`, take the "Decision needed" paragraph out, and finish. If a sample in `npm run test:inputs` fails on it, say which one and stop there: that would be new.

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
