# Job 63: shared income of couples who file separately, in four small pull requests

**63a is done:** #57 is reviewed and fit at `9fea707bd`. **63b to 63d are on hold** ([why](../texas-paused.md)). 63c and 63d open later, each with a note in the queue: don't start them before. This brings back closed pull request #1219. The maintainer wants it back on the Texas track after the split by state. It had 32 files and nearly 2,000 lines, so it comes back in four parts, each with one purpose.

| Part | What | Branch | Base | Marker line | Waits for |
| --- | --- | --- | --- | --- | --- |
| **63a** | Three lines that still ignore a split Form 8958 has made | `codex-job-63a` | the head of `codex-job-49`, pushed as `codex-base-63a` | `Queue job: 63a` | nothing |
| **63b** | A person who files separately is asked whether income is shared. Shared pay is worked out, anything else stops by name | `codex-job-63b` | `9fea707bd`, the head of `codex-job-63a`, as `codex-base-63b` | `Queue job: 63b` | nothing |
| **63c** | The same for single and head of household filers with a spouse or registered partner in the year | `codex-job-63c` | the head of 63b, as `codex-base-63c` | `Queue job: 63c` | 63b reviewed as fit |
| **63d** | Cade: a Texan who files separately is no longer turned away | `codex-job-63d` | the head of 63c with `codex-job-61` merged in, as `codex-base-63d` | `Queue job: 63d` | 63c, and [job 61](61-texas-cade.md) part 61a, both reviewed as fit |

**The old branch** `community-income-of-separate-filers` (`e0485cb90`) is a source to copy from. Don't merge it and don't push to it. Its notes: `reviews/pr-7-round-1.md`, `pr-7-round-2.md`, and the try in the app, job 18. Issue #1227. **Must it wait for jobs 60 and 61?** 63a, 63b and 63c don't: the engine already finishes a Texan's return. Only a Texan's conversation needs 60 and 61a, so 63d waits. 63b goes to the maintainer after jobs 48 and 49 are merged.

## The rule

- "You must report half of all community income and all of your separate income" (Form 8958, page 3). The regulation says the same (`cfr-26-2025::sec::s1.66-1::a`). State law decides what is shared: *Poe v. Seaborn*, 282 U.S. 101.
- "each of you is entitled to credit for half the income tax withheld on those wages" (Form 8958, page 4).
- **Texas:** all that either spouse acquires in the marriage is shared, "other than separate property" (Family Code 3.002). Separate is what they owned before, or got by gift or inheritance (3.001). Income is not on that list, so dividends on inherited shares are shared (3.102 names "revenue from separate property"). A gain on them is the owner's.
- **California:** "income from separate property is income of the spouse/RDP who owns the property", and shared income ends when a couple separates for good (FTB Pub. 1031).
- **Apart all year:** IRC 66(a) with 879(a) leaves pay, a business and income from separate property with each spouse. It has four conditions: apart all year, no joint return, **at least one had earned income that is shared**, and none of it passed between them.

# Part 63a: three lines that ignore the split

**Goal.** Where Form 8958 splits pay today, every line that depends on it follows, or says that it can't. No new question. The first three rows are wrong on `main` today for anyone with Form 8958 items.

| Case (items stated, married filing separately) | Expected, by hand | Today (ran) |
| --- | --- | --- |
| California. Own pay $60,000, spouse's $300,000, own separate interest $5,000 | Wages $180,000, AGI $185,000, $60,000 over the $125,000 limit. Form 8960: 3.8% of $5,000 = **$190**. Tax $33,657 | $33,467. No Form 8960, no word |
| California, any split of pay, $2,000 of California tax on the own W-2 | Named stop on Form 540 line 71 and 540NR line 81, and on 540 2EZ line 22 for an unmarried filer. Nobody has stated the spouse's withholding, and no FTB text that we read says how to divide it | $2,000, all of it (ran for 71 and 81) |
| A pay item that lacks an answer | Lines 1a, 9, 11a and 24 all blank | Line 1a blank, **tax $0** |
| Texas, pay $60,000 and $120,000, interest $12 each | No Form 8960 and no Schedule 2 | As expected |

**Structure.** `magiUpperBound` in `federal/8960/mustFile.ts:116` counts only the filer's own W-2s. Add the most that Form 8958 can bring in: half of the spouse's stated pay. With all of it, the last row files an empty Schedule 2 (ran). `federal/1040/income.ts:345`, `line1zWaits`, must know that the pay waits. `dividedPayGap` and its three callers come from the old branch (`state/ca/540/payments.ts:45`, `540nr/payments.ts:18`, `540-2ez/credits.ts:78`), with their tests and with the flag `hasSplit` in `federal/8958/shares.ts`. Without that flag equal pay looks undivided, and line 71 is $2,000 again (ran). Partners with a joint California return don't stop, and neither do spouses under the apart rule.

# Part 63b: the question, and shared pay

**How this meets #61 (job 67).** #61 goes to the maintainer first, then #57, then 63b. #57 and #61 conflict in one place, `magiUpperBound` in `engine/src/federal/8960/mustFile.ts`. The merge is small and is done by hand when #57 goes up:

```ts
sumW2Box(inputs, "box1"),
pay.additional,
communityWagesInLine1a(allocation),
```

`additionalWagesForMagi` leaves that sum. Then nothing reads it, so it also leaves `8958/shares.ts` and `8958/resolveInfo.ts`.

- **In 63b:** leave `mustFile.ts` alone and build nothing on `additionalWagesForMagi`. Don't merge #61 in.
- **Before you hand in:** try the three together in a local merge that you don't push, and run these. Texas, all pay shared. Each return in the first two rows has $2,000 of its own interest, and $5,000 in box 10 with $3,000 of care costs, so $2,000 is taxable on line 1e. Write the result under `## Fork only`.

| Return | Right | #57 without #61 |
| --- | --- | --- |
| Head of household, own pay $215,000, spouse's $179,000 | AGI $201,000, Form 8960 **$38**, tax **$33,851** | No form, $33,813, ready |
| The same, own pay $179,000, spouse's $215,000 | Form 8960 **$38**, tax **$33,716** | No form, $33,678, ready. `main` too |
| Separate return, own pay $60,000, spouse's $180,000, household pay $3,000 | The bound of `magiUpperBound` is **$123,000** | $123,000. A wrong merge gives $126,000 |

**Goal.** Nobody who files separately and may share income gets a finished return without being asked. A couple who share only pay get the right numbers. Everybody else sees nothing new.

The base return is `careane` with only her identity and filing answers, one W-2 of $60,000 with $6,000 withheld, and a spouse with $120,000 and $15,000 withheld. "Old" is the old branch merged with `83985b948`. Both were run. Today rows 1 to 3 in Texas are ready, with $60,000 of wages, tax $5,075, refund $925 and no question.

| # | Return | Expected, by hand | Old branch |
| --- | --- | --- | --- |
| 1 | Texas or California, nothing said | One new question: is income shared | As expected |
| 2 | The answer is no | Ready. $60,000, tax $5,075, refund $925 | As expected |
| 3 | Yes, no more | Asks the state of the permanent home, both people's pay, and whether the spouse had other shared income. Wages, AGI and tax are blank meanwhile | Doesn't ask the last. **Still shows the $925** |
| 4 | Yes, both pays stated, nothing else shared | Line 1a **$90,000**, 25a **$10,500**, tax **$11,255**, owed **$755** | The same, but **ready without asking about the spouse's other income**. Half of $40,000 of interest can be missing in silence |
| 5 | Equal pay, $60,000 and $6,000 each | $60,000, $6,000, tax $5,075, refund $925 | As expected |
| 6 | The spouse had no pay | $30,000, $3,000, tax $1,475, refund $1,525 | As expected |
| 7 | Rows 4 to 6 in California | The same federal lines. The California return stops by name (63a) | As expected |
| 8 | Apart all of 2025, the filer had pay, none passed on, nothing owned together had income | The answer is no: row 2, in both states | As expected |
| 9 | Apart all of 2025, both retired, no pay or business. Texas, $4,000 of dividends on inherited shares | 66(a) doesn't apply. The answer is yes, half of $4,000 is the spouse's: named stop | Cade's text leads to **no**, and $4,000 is taxed |
| 10 | California, FTB Pub. 1031, example 1: pay $15,000 and $30,000, own dividends of $5,000 on inherited shares | $22,500 + $5,000 = AGI $27,500, tax $1,178 | As expected |
| 11 | Row 10 in Texas | $22,500 + $2,500. Named stop on line 3b, which names the $2,500 | As expected |
| 12 | California, example 2: separated June 30, own pay $30,000 before and $30,000 after, spouse $10,000 after | $45,000. With 10% withheld: $4,500, tax $3,275 | As expected |
| 13 | Yes, and own pay with no W-2 ($3,000, line 1b) | With a pay item for it: the right amount, or the named stop of #57 when line 1a would be below 0. With no item for it: asked for the item. Lines 1c to 1h the same | **Ready.** All $3,000 taxed to the filer |
| 14 | Yes, and own interest of $1,200 on file that no item states | Named stop on line 2b | As expected |
| 15 | Pay items on file, the question never answered, own interest of $1,200 | The question is asked | **Ready.** All $1,200 taxed to the filer |
| 16 | Home in Florida, a W-2 with CA in box 15 | Not asked. Box 15 is where they worked, not where they live | **Asked** |
| 17 | The state written "Texas", not "TX" | Asked | **Ready, not asked** |
| 18 | Home and W-2 in any of the 41 other states or D.C. | Not asked | As expected |
| 19 | Joint, surviving spouse, single, head of household | Exactly as today | |
| 20 | Yes, own pay stated as $60,000, and the Forms W-2 on file hold less or more, or there is none | The return asks. Lines 1a, 25a, 25d, 33, AGI and tax are blank, none of them $0 or negative | Asks. **25d and 33 show $0** |
| 21 | Yes, and no own pay at all: no item above 0, no W-2 | Column B alone: $60,000 and $7,500, tax $5,075 | As expected |
| 22 | California, yes, row 4, and the filer's own separate business with $30,000 of profit, no wages, no property | Form 8995. Line 13a **$5,576**, tax **$20,399** | |
| 23 | Row 22 with $600,000 of pay for the spouse | The shared pay lifts income over the limit: Form 8995-A, line 13a **$0**, tax **$93,531** | |
| 24 | Row 22 or 23 with the business shared | Named stop on line 8. Line 13a is blank too, not $0 | |

**Who is asked.** Married filing separately, no decision on Form 8958, and a community property state in the stated home state, or without one in the home address or box f of a W-2. A state the engine can't read counts as one, so it asks. Leave out box 15 and the California residency: a move between states is the maintainer's issue #1235.

**California's answers never settle it.** The question comes also when Form 540 is answered no, with or without the answer on California income, and when that answer is no and nothing else is open. Test both on a Texan. Without this question such a return is ready today.

**On a yes, one rule for everything that is not pay.** The filer's own items for a line, added up, must equal the line within a dollar. If not, the line stops and names both amounts. It covers lines 2b, 3b, 5b, 6a, 7a, 8 and 25b. Lines 1b to 1h belong to the pay check. Itemized deductions always stop. An IRA (4b) never needs an item. The form wants the items in any case: each payer on a line of its own, separate income too. The line keeps the amount of the filer's papers, so the dollar can't change a return.

**This replaces the old branch's largest part.** Drop `scheduleOne.ts`, `matchesOwnItems`, `documentTotal`, `capitalGainTotal`, `hasSource` and most of `communityDocuments.test.ts`. They follow cents through Schedules B, C, D and E to compare what was said with the papers. In the rare case where the simple rule is stricter, it names both amounts and Cade corrects the item. A prototype of 63a and 63b adds 246 lines in `engine/src`, the old branch 670.

**Structure**
- `facts/kinds/communityProperty.ts:133`: the keys of the old branch, and one for the spouse's other shared income. An item of the spouse on another line answers it too. A yes to it with no item stays open.
- `federal/8958/question.ts`, new and about 40 lines, called from `federal/1040/resolveInfo.ts:192`. The states come from `federal/8958/lines.ts:74`, the one table. This job adds **no list of states** anywhere, in Cade's text either.
- `federal/8958/resolveInfo.ts:143`: a yes files the form, a no keeps it off. #57 works out one number, `difference` in `matchedPay` (`8958/shares.ts`): what is left of the filer's pay on file, lines 1a to 1h, when the own pay items are taken off. It asks when the number is below 0. Take that one number and widen the question: after a yes it has to be 0, with the same $0.50 for each item, and the same for withholding. `payNotStated` of the old branch shows the cases. Don't build a second check beside it.
- `federal/1040/communityProperty.ts`: the rule, beside `checked` (line 98). `shares.ts` keeps the code of 63a, but an IRA gets a group of its own.
- Numbers 10, 15, 16 and 17 of `8958/QUESTIONS.md`, rewritten for this.
- **Samples:** `careane` says yes, `carter` and `tcb-ca-007` say no, with the old branch's reasons. No line of theirs moves. Keep the canary notice.
- **Cade:** `cade/src/skills/communityProperty.ts` and its entry in `skills/index.ts`. Take the old text with four changes. Its description names only the `community_property.*` keys on the pending list. The apart rule gets its missing condition, and says that a posting or a job away is not living apart (26 CFR 1.66-2(b)). It asks about the spouse's other shared income. When the filer's own pay and the Forms W-2 differ, he asks for the missing W-2 first, and only then for the item again. The pending list names the item alone, although it has a value, so the skill says what that means: add the W-2, or correct the item. A royalty for oil or gas from land that one of them owns alone is stated as `separate_property`, which stops in Texas. Don't let Cade decide it: a court case treats it as the owner's, and that is number 10 of the Texas list.
- **What is on file and no check can see,** two rare cases that the review of #57 found. Both are right on `main`, and both now ask for something that the person can't give. An own item states the withholding of a Form 1099-R whose pay is on line 1h (a disability pension), and the check reads only box 2 of the Forms W-2. An own item states a Form 2106 excess reimbursement, which line 1a takes and the pay on file leaves out. **Success:** the right amount, or a named stop, and never an open question without an answer. Widening the check makes both more common, so do them here. Don't count the 1099-R's withholding on line 25a and on 25b.
- **Tests for line 1h:** excess deferrals, disability pay and moving reimbursements each come out right today and no test holds them.
- `cade.instructions.ts` is **not** touched. That is the merge conflict: `main` rewrote the row for `must_file_federal`, since a W-2 now puts Form 1040 on the return by itself (decision 1040-5). Keep `main`'s two rows. The old sentence listed nine states in everybody's prompt.

# Part 63c: filers who are not "married filing separately"

A person divorced in 2025, a married head of household and a registered partner share income too. The engine asks them only with a sign on file: the answer that they were married in the year, a joint or separate 2024 return, a former spouse's number on line 26, a lived-apart answer, or a California partner status with a home in California, Nevada or Washington. The cases are in the old `splitsIncome.test.ts`. The base return below is the one of 63b: pay of $60,000 with $6,000 withheld, and a spouse with $120,000 and $15,000. Every amount was run on the old branch and worked by hand.

| # | Return | Expected | Old branch |
| --- | --- | --- | --- |
| 1 | Texas, head of household, nothing else said | Asks once whether the filer was married at any time in 2025 | **Ready**, tax $4,025, refund $1,975, no question |
| 2 | Row 1, never married in the year | Ready, $4,025 and $1,975 | As expected |
| 3 | Row 1, married, or an answer that they lived apart for the last six months | Asks whether income is shared | As expected |
| 4 | Row 3, yes, both pays stated, nothing else shared | Line 1a **$90,000**, 25a **$10,500**, tax **$7,778**, refund **$2,722**. Also in California, on the federal lines | As expected |
| 5 | Row 3, but apart only for the last six months of 2025, and the filer says "so it's a no" | The apart rule needs the whole year: the answer is yes, row 4 | Rests on Cade's text |
| 6 | Single, divorced June 30, 2025. Own pay $30,000 before and $30,000 after, the spouse's $60,000 with $7,500 withheld all before | Line 1a **$75,000**, 25a **$8,250**, tax **$7,955**, refund **$295** | As expected, once the marriage is on file |
| 7 | Single, nothing that points to a marriage | Exactly as today. Cade asks (63d), not the engine | As expected |

Three things change:

- **A head of household is asked.** It is the one unmarried rate that a married person can use, so the status is a sign of its own. With a home in a community property state, and no answer from FTB 3532, ask `community_property.married_during_year`. A California return asks through FTB 3532, as below: one question, not two. Four samples have such a return: `porter`, `ellorien`, `maigan` and `takima`. Read what each says about a marriage, and give it the answer that fits. Rows 1 and 3 hold with the same two sets of California answers as in 63b: an old no on Form 540 alone, and a no on California income. The review of #56 confirmed that a married Texan is ready at $4,025 in both, and that only Cade's words stop it. Don't do the same for single filers: 247 of the 362 samples are single with a home in one of the nine states. Name that gap in the pull request.
- **Partners get one question.** Today and on the old branch, a partner who files separately in California is asked `ca_rdp.community_income_split`. They say yes, and the federal return keeps their own pay in full, $5,075, with no word (ran). Ask the federal question, and let Schedule RDP read its answer. California reads federal, never the reverse.
- **No new California key in federal code.** The old branch read FTB 3532's marital answer there, and so asked people who divorced years ago. Let FTB 3532's own resolver (`state/ca/3532/resolveInfo.ts:101`) ask `community_property.married_during_year` when its answer names a marriage. The federal question follows from a yes.

**In Cade's `community-property` skill, two sentences.** A head of household who is married lived apart for the last six months at least, which is not the whole year that the apart rule needs. In Texas shared income runs until the divorce, and moving out doesn't end it. In California it ends when the couple separates for good (row 12 of 63b).

Samples: `annoura` and `reanne` say no too. Pull request #49 changes `annoura` too.

# Part 63d: Cade

Remove from `cade/src/skills/texasResident.ts` the stop for separate returns, and the two that the review of #56 adds: a head of household who was married in 2025, and a single filer whose marriage ended in 2025. Each of the three now gets the questions of 63b and 63c instead. None may be removed before the engine asks: today a married Texan who files as head of household gets $4,025 in place of $7,778. In the Texas skill and in California scoping, add one clause to the filing status question of a single or head of household filer: were they married or in a registered partnership at any time in 2025? Record `community_property.married_during_year`. Job 61b moves California scoping word for word, so whichever comes second carries this line along. No list of states, nothing in the shared rows.

## Law: cite now, cite later

**Now:** `usc-26-2025::sec::s66::a`, `::s879::a`, the regulation above, Form 8958 and Pub. 555 by block id, and for 63a `usc-26-2025::sec::s1411::a`. Name the Family Code sections in words, with no block id.
**Later,** once #46 is merged and the maintainer has published the Texas library: block ids for 3.001, 3.002, 3.005 and 3.102, and a `DECISIONS.md` row, because Form 8958 says that income from separate property is "Generally" the owner's and Pub. 555 names Texas as an exception. California's Family Code is in no library, so FTB Pub. 1031 stands for it.

## Traps

- A blank line 1a doesn't stop the total: AGI and tax become 0. Test line 24, not line 1a.
- Line 6b works from the raw benefits. When 6a stops, 6b and the tax must stop too.
- Compare a loss with Schedule D line 16, before the $1,500 limit on line 7a. A loss carried over from last year may stop: it can belong to both.
- Earned income for Schedule 8812, the earned income credit and Form 2441 leaves the spouse's pay out already (`communityWagesInLine1a`). Keep it so.
- The spouse's W-2 is never read in as a document. All of it would be taxed here.
- "Not sure" leaves the question open. Never a default.

## Confirmed and not checked

**Ran:** every amount above, each also worked by hand from the law or the form. The merge with `83985b948` conflicts only in `cade.instructions.ts`. On the merged tree the old branch's 176 nearest tests and the import, cycle and field name tests pass. All 362 samples keep every line and question there, and also on the prototype of 63a and 63b. Without the new answer only `carter`, `tcb-ca-007`, `annoura` and `reanne` are asked. The prototype gives all of 63a (540 2EZ was read only) and rows 1 to 7 and 10 to 18 of 63b (row 13 on line 1b). Rows 8 and 9 rest on Cade's text: with that answer the engine gives them. Rows 20 to 24 ran on the prototype too: all as expected but lines 25d and 33 of row 20. Rows 1 to 4, 6 and 7 of 63c ran on the merged tree, and with job 60 merged in for both sets of California answers: the question comes in all but row 1, where nothing asks yet. The question to every head of household is a decision of this file and has no prototype.
**Read:** Form 8958 with its instructions (the blank in `sources/`), IRC 66 and 879, 26 CFR 1.66-2, the Texas sections and FTB Pub. 1031, the last four as extracts.
**Not checked:** Pub. 555 and the Form 8959 instructions themselves. Today Form 8959 takes the filer's own Medicare wages only, and no part changes that: read it. *Seaborn* and the royalty case, from memory or an older note. R&TC on withholding. PDFs, typecheck, lint, the full input suite, the app, any model.

## Owns, overlaps, leave out

**Owns:** the files named in each part. **Overlaps:** 63b with job 61a and #50 on `skills/index.ts`, and with #49 and #50 on `topicSkills.test.ts`: keep all lines. 63c with #49. 63d with 61a and 61b. Jobs 60 and 62, and #46, #47, #48, #51, #52 and #53, share no file with it.
**Leave out, and name in the pull request:** carrying shared interest, rent, a business or a pension to the schedules (number 7 of the Texas list, best done by an item that names its document); dividing California withholding; two older lists of the nine states for Form 8379 (`facts/kinds/injuredSpouse.ts:109`, `federal/8379/lines.ts`), which should read the one table one day; attached statements; moves (#1235).

## Check

- **Fails first:** 63a its first three rows. 63b rows 1, 3, 4, 13, 15, 17 and 20 on `main`, and row 16 as a test that must stay quiet. 63c rows 1, 3 and 4, the partner and the FTB 3532 case. 63d one test for each of the three stops: the question comes, and no total before the answer. Whole returns through `pendingInputs` and `readyToFile`, line 24 included.
- **Must not move:** all samples but the named ones, and rows 16, 18 and 19.
- **Run** what the queue lists, `npm run test:inputs` in full, and for 63b and 63d Cade's tests. Write "no real model has been asked" under Not run.
