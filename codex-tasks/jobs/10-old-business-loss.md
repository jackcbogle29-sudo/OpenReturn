# Job 10: people who still have an old business loss

**Marker line:** `Queue job: 10`. **Branch:** `codex-job-10`. **Waits for:** nothing.

**Owns:** `engine/src/federal/schedule-1/nolDeduction.ts`, `engine/src/federal/172`, `engine/src/evaluateForms.ts`; a new Cade skill for the old loss.

## Goal

Someone lost money in a business in 2018 or later and still has part of that loss (a net operating loss, NOL). It may take off at most 80% of taxable income, figured without the loss. When the return itemizes, has taxed Social Security, or has another item that depends on income, the engine can't figure that limit, and the return stops with no total from Form 1040 line 8 on. Those are ordinary returns. Finish them.

## Success

All 2025. "Limit" is 80% of taxable income figured with every item worked out again without the loss.

| # | Case | By hand |
| --- | --- | --- |
| 1 | Couple under 65, wages 40,000, Social Security 24,000, a 20,000 loss from 2022, standard deduction | Without the loss: 12,800 of the benefits are taxed, AGI 52,800, taxable income 52,800 - 31,500 = 21,300, limit **17,040**. Schedule 1 line 8a is 17,040. With it: taxed benefits (22,960 + 12,000 - 32,000) x 50% = **1,480**, AGI **24,440**, tax 0. Left for 2026: 2,960 |
| 2 | Couple under 65, wages 100,000, itemizes: medical 17,500, state and property tax 10,000, mortgage interest 30,000; a 60,000 loss from 2022 | Without the loss: medical 17,500 - 7,500 = 10,000, itemized 50,000, taxable income 50,000, limit **40,000**. With it: AGI 60,000, medical 17,500 - 4,500 = 13,000, itemized 53,000, taxable income **7,000**. Left: 20,000 |
| 3 | Single, 67, wages 90,000, a 60,000 loss from 2022, the 2025 deduction for seniors | Without the loss: 6,000 - 6% x 15,000 = 5,100, taxable income 90,000 - 17,750 - 5,100 = 67,150, limit **53,720**. With it: AGI 36,280, the full 6,000, taxable income **12,530**. Left: 6,280 |
| 4 | An IRA deduction; student loan interest; a rental with Form 8582 | Work one of each out |
| 5 | Case 1 with a 2016 loss of 20,000; and one loss of each kind | 2016 counts in full, as today. The older loss is used first and lowers the base of the limit |
| 6 | Wages 60,000 and nothing that depends on income, losses of 20,000 and 60,000 | As today: 20,000 and 22,800 |
| 7 | No loss from an earlier year | The same to the dollar, and no second run of the forms |
| 8 | The loss given as one amount, `20000` | The return asks for the year of each loss. Not blank and "ready" |

The return also names its papers: a Form 172 for each loss, and a statement of how the 80% limit was figured and what is left for 2026.

A check that needs no calculator: the engine already deducts a loss from before 2018 in full. So case 1 with 17,040 from 2016 must give the same return as case 1 itself, and so on.

**Enough:** 1 to 8. Where the second run itself stops, line 8a stays a named stop and passes on that reason. California takes the loss back and has its own form (FTB 3805V): say in the pull request what the return does there, and build nothing.

## How it fits together

The loss is the fact `nol.carryovers`, a list of rows with a year and an amount. `line8a` in `nolDeduction.ts` splits it at 2018 (`172/carryforward.ts`), adds up income by hand in `taxableIncomeBeforeNol`, and gives up when `agiItemsGap` finds an item that depends on income. Schedule 1 line 9, Form 172 line 23 and, for California, `schedule-ca/nolDeduction.ts` read the result.

## Direction, not a plan

Figure the return once without the loss, and read the limit from it. `federal/172/QUESTIONS.md` calls that a change of pattern, but the pattern is there: `engine/src/deductions/whatIf.ts` runs `evaluateForms` again on changed facts, for the comparison of the deductions. The same run without `nol.carryovers` has every item right, whatever the items are. Then `AGI_ITEMS_GAP` and the hand-made sum can both go, and an item added next year needs no new rule. That is the class to close. It is no circle: the limit depends only on the run without the loss. Rejected: work out each item again inside `nolDeduction.ts`, a copy of the rules of seven forms and worksheets.

If the second run costs more than you can defend, write the design and what you measured at the top of the pull request, add `Waiting for an answer: yes`, and deliver case 8 and the papers as finished code.

## Start and limits

Start from the maintainer's current `main`. The form's own list of papers belongs in `federal/172`, as other forms do it (`requiredAttachments.ts` explains how). Pull request #5 owns `skills/priorYearReturn.ts`: put Cade's words in a skill of your own.

## Traps

- Take the limit before the 20% business deduction, but after the standard or itemized deduction and Schedule 1-A (Form 1040 line 13b). Today's sum leaves 13b out. Don't read line 15: it stops at zero and has the business deduction in it.
- The run without the loss must keep the person's choice to itemize or not.
- The deductions comparison runs the forms again too. It needs its own limit, and the two runs must not start each other for ever.
- The benefits worksheet and the medical floor on the real return use income **with** the loss.
- Each paper adds a question (`facts/kinds/attachedDocument.ts`), so the samples with an old loss will wait for one more answer. That is meant. Their amounts must not move.

## Known

**Confirmed by running, on `main` at `d8d60ed3`:** cases 1, 2 and 3 stop. In case 1 Form 1040 lines 6b, 8, 11a, 15, 16 and 24 and Form 540 line 17 are blank behind `AGI_ITEMS_GAP`, nothing is pending, and the return says ready. Without the loss, and with the amount of the limit entered as a 2016 loss, the engine agrees with every hand figure of cases 1 to 3. Case 6 gives 20,000 and 22,800. Case 8 is blank and says ready.

**Confirmed by reading:** the list of items in `agiItemsGap`; `whatIf.ts`; the reader of last year's return writes the rows of `nol.carryovers`, but no skill tells Cade their shape when a person states the loss in the chat.

**Not this job:** that "ready" can stand over blank lines. A fix waits with the maintainer (`not-ready-while-blank`).

Texts: 26 U.S.C. 172(a)(2); Form 172 instructions, "How To Carry an NOL Back or Forward" and line 10.
