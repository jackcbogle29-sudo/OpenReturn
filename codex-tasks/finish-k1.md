# Task for Codex: finish Schedule K-1

## Goal

A person with ordinary K-1s gets a finished, right return, federal and California. The code is written, on a branch, and it is not ready: 25 known errors are open, 13 of them critical or high. Finish it so that it could go to the maintainer with no silent wrong number behind it.

The need: the public [1040Bench](https://github.com/terminaltax/1040bench) set has 16 returns. On the maintainer's `main`, five of them stop at K-1 boxes: tb-02, tb-05, tb-09, tb-11 and tb-12. On this branch all five finish and match.

A wrong amount on a return is the worst result, and a silent one is worse than a question too many. Each round of fixes so far closed its example, and the next check found the neighbor. So first decide whether the approach should change (see "Why errors keep coming"). You are free to rework it.

## Success

This work must end. It is done when all of these hold:

1. **The floor.** `npm test -- 1040bench` passes 5 of 5, and no line joins a `knownMismatches` list. Today 224 of the 236 lines of the five answer keys match. The other 12 are filing choices without dollars.
2. **The ordinary returns are right,** each figured by hand from the official text before the engine runs, federal and California resident:
   - an employee with a high salary and a few investor K-1s (a fund, a rental partnership, a publicly traded partnership), one of them sold;
   - an owner who works in an S corporation, and one who works in a partnership;
   - a trust's beneficiary;
   - each of these once more after an amended K-1, and after a K-1 leaves the return.
3. **Everything rarer has a named stop:** the return says which K-1 and which item it does not handle, and leaves the total blank. That is a full success. You may narrow what is handled today to get there, but not below items 1 and 2.
4. **Every open error below** ends in the right amount, in a question that the return waits for, or in a named stop. Each has a test that failed before.
5. **The four causes below are closed as a class,** by a test that goes through every answer, form or route, not by one more example.
6. A return without a K-1 gets the same amounts and the same questions as before.
7. The suites under "Setup" were run. What did not run is named.

## How a K-1 reaches the forms

Read `engine/src/federal/passThrough/README.md` first. It has every route.

```text
the paper        ingest-schedule-k1 -> fact k1.<form>.<id>         boxes as printed
the owner        record-k1-holding  -> fact k1.holding.<id>        answers that no K-1 prints, California's amounts
                                          |
federal/passThrough   box tables -> items -> limits -> routes      limits: basis, at-risk, passive, excess business loss
                                          |                        each K-1: allowed, carried, waits, or a gap
federal forms         each form reads its own route                Schedules B, D, E, SE; Forms 4797, 4952, 6251, 8582, 8960, 8995 ...
                                          |
state/ca              the same K-1 in California's amounts,        Schedule CA, Schedule D (540), Schedule D-1,
                      the limits run once more                     FTB 3526, FTB 3801
                                          |
k1Questions           which answer is missing, in words            Cade asks it (openQuestions)
k1Questions/outdated  which answers a changed K-1 takes back       Cade asks them again (askAgain)
```

| Part | Where |
| --- | --- |
| Facts | `engine/src/facts/kinds/scheduleK1.ts`, `k1Holding.ts`, `stockBasisAnswers.ts`, `atRisk.ts` |
| Items, limits, routes, sales | `engine/src/federal/passThrough/` |
| California's view | `engine/src/state/ca/3801/californiaView.ts` and `californiaK1s.ts`; `k1California.ts`, `k1CapitalGain.ts` and `k1SaleBasis.ts` in `state/ca/`; `schedule-d-1/k1Rows.ts`; `schedule-ca/activities.ts` |
| Questions | `engine/src/k1Questions/` |
| Cade's tools | `cade/src/mastra/tools/ingest/ingestScheduleK1.ts`, `tools/entities/recordK1Holding.ts`, `tools/core/k1Questions.ts` |
| Cade's words, and the list of named stops | `cade/src/mastra/skills/scheduleK1.ts`, `scheduleK1Limits.ts` |

## Where it stands

Start from this branch, `codex-k1-task`. Its code is commit `916bcada6`: the maintainer's `main` at `0bf39baf7`, with the K-1 work and other document work merged. The K-1 folders alone are about 8,600 added lines.

What works, and how it was checked:

- Checkers who had not written the code worked returns by hand and ran random ones against calculators of their own. More than 700 random returns with funds, trusts, Form 4952, Form 8960 and Form 461 agree. So do about 590 with Form 8582 and FTB 3801, but for 24, and each of those is E10, E11 or E12.
- E1 to E8, E10 to E15 and E19 to E24 were run again at `916bcada6` with the inputs below. All of them are still there. The others were read or taken from the checks.

What nobody but its author has checked:

- the last fixes to funds and the questions about them (branch `more-docs-fund`), and the K-1 fixes among the commits `272011b5c` to `fa654ef21`: other states' tax, a nonresident's amounts, retirement plans as owners, Form 8582 line 6;
- the merge of all K-1 branches with `main` at `0bf39baf7`.

The fourth check of sales stopped before a verdict, so E19 to E24 may not be all of them.

The branch `more-docs-3801b` (`c164d79c9`) holds an unfinished start on E10 to E12: one California limit for each K-1, in `state/ca/3801/californiaLimits.ts`. It was never run. Use it or drop it.

## Why errors keep coming

Twelve checks found 60 critical and high errors, 22 of them critical. This is each part's first to fourth check, sorted by cause (the sorting is a reading of the reports):

| Cause | First (4 reports) | Second (4) | Third (3) | Fourth (1, sales) | All |
| --- | --- | --- | --- | --- | --- |
| A form's rule was wrong or missing, or the return stopped without need | 8 | 5 | 1 | 0 | 14 |
| a. A needed question was not asked, or asked for the wrong thing | 7 | 3 | 4 | 0 | 14 |
| b. An answer stayed after the K-1 behind it changed or left | 0 | 2 | 9 | 0 | 11 |
| c. California's limits were not applied, or applied in one form only | 2 | 5 | 0 | 0 | 7 |
| d. Two papers were not seen as the same sale or the same K-1 | 5 | 4 | 1 | 4 | 14 |

The forms' rules get better with each check: 8, 5, 1, 0. The other four causes together do not: 14, 14, 14, and then 4 in the one part checked a fourth time. At least 17 of the 38 errors found after the first checks were made by the fixes before them. Random returns can't see causes a, b and d, because they give the engine every answer at once.

So the approach is the reason, in four places that people keep in step by hand:

- **a. Which question is asked.** `k1Questions/` holds written conditions that guess when an answer matters. The engine beside it reads a missing fact as "no" or 0. The 23 rules marked `always: true` are there partly to cover for that (`rule.ts` says so).
- **b. Which answers go stale.** Each question lists by hand what its answer counted (`counted`). `outdated.ts` compares only what is on that list, and only when a K-1 tool runs.
- **c. California.** It is a second view of the same limits. At least five forms read it, and each decides for itself when to use it.
- **d. Is it the same paper?** Names, days and prices are compared, and each comparison has a neighbor that does not match.

A direction, not a plan:

- Every place where a missing answer can change a line waits for that answer, or says so. The questions then follow from what the engine waits for. Keep one test in it: can any answer change a line? Asking and stopping without need were errors too.
- An answer keeps what it was given for: the K-1s, the amounts, the filing status. The engine compares that when it figures the return, and an answer that no longer fits counts as missing. Then it does not matter which tool, screen or status change moved the K-1.
- One place gives California's outcome of each K-1, and every California form reads only that.
- Where a class can't be closed, handle less, with a named stop. For example: a sold interest whose broker rows do not add up to the price the owner told, or a K-1 whose loss a limit cuts while California's amounts differ.

## Open errors

The checkers graded the severity. Critical is a large silent wrong tax in a case that people have. High is a smaller or rarer one, or a return that ends blank with no way on. "Off the return" is `record-k1-holding` with `notOnReturn`. Text ids such as `usc-26-2025::sec::s41::g` are blocks of the text library ("Setup").

### Answers that stay behind (cause b)

Real Cade tools. W-2s are the only other income unless said.

| Id | Severity | Inputs | What comes out | What is right | Where |
| --- | --- | --- | --- | --- | --- |
| E1 | critical | California couple, W-2 300,000, California tax withheld 20,000. His rental partnership, box 2 10,000. Her S corporation, box 1 90,000, with an elective tax credit of 8,000, estimated tax of 3,000 paid for her, and 5,000 of the 5,250 on Form 592-B. All answered on a joint return. Then the status becomes married filing separately and her K-1 comes off the return | `askAgain` is empty. His return keeps her 8,000, 3,000 and 5,000: Form 540 line 64 16,738, refund 11,512, nothing open | Line 64 24,738, payments 20,250, so 4,488 to pay. The credit is the one on "the qualified taxpayer's Schedule K-1" (`ca-3804cr-inst-2025::sec::b-definitions::b03`), and that is her | `outdated.ts` `k1sIn` drops a spouse's K-1 when the return is not joint, from the state before the change too |
| E2 | critical | California couple, W-2 450,000, itemize with a 60,000 cash gift. A fund's K-1: box 5 50,000, box 13 code AE 40,000. `misc_deductions.investment_fees` is 42,000: 2,000 of their own and the fund's 40,000, as the `investments` skill says. Then (1) an amended K-1 with 4,000 in code AE, or (2) the K-1 comes off the return | The 42,000 stays, and nothing asks. (1) Form 540 line 19 468,000, line 64 36,095. (2) 417,000 and 31,352 | (1) Fees of 6,000 are under the floor of 10,000, 2% of line 23 (`ca-540-sched-ca-face-2025::sec::face-part-ii-2::b01`): 488,588 and 38,010. (2) 438,588 and 33,360. A second fund's fees are never asked for | No entry for that answer in `outdated.ts` |
| E3 | high | Single, W-2 400,000. S corporation, box 1 200,000, box 13 code M 30,000, answered in `general_business_credit.k1_research.<K-1 key>`: an eligible small business, and 200,000 of the taxable income is from it. Then an amended K-1 with box 1 20,000 | All 30,000 stays allowed: Form 1040 line 24 82,835, nothing open | The credit stops at the tax on the income from that business (`usc-26-2025::sec::s41::g`): 111,035 x 20,000 / 404,250 = 5,493, line 24 107,342 | `returnRules.ts`, the `k1Research` rule has no `counted` |
| E4 | high | Single Californian, W-2 300,000. A brother's K-1 from the family's rental partnership is read by mistake: box 2 30,000, carried passive loss 12,000 on both returns. It comes off the return. Then the user's own K-1 from the same partnership: box 2 20,000, no carried loss | The brother's California loss counts for the user: California AGI 308,000, FTB 3801 line 2c 12,000, nothing asked | 320,000 on both returns. The tool says "comes off the return with every answer about it" | `recordK1Holding.ts` `offReturn` leaves `ca_passive.prior_year_unallowed_loss.<K-1 key>`, and also the research and biodiesel credit answers |
| E5 | high | California couple, W-2 300,000. Her partnership K-1: box 1 90,000, 4a 12,000, 13 code M 12,000, 14 code A 102,000, and its health plan. Then separate returns, and her K-1 comes off | Schedule 1 line 17 stops: "The plan names a business ... that is not on the return". AGI and both taxes are blank. Nothing is pending and nothing says how to remove the plan | His return without her plan, AGI 300,000 | Same cause as E1; the fact is `se_health_plan.<id>` |
| E6 | medium | The base return of E10. An investor's partnership, box 1 -1,000, column (c) +200, carried loss 8,000 federal and 10,000 California, sold at a gain of 6,000. California's basis answered 497,200, as the question proposed. Then column (c) is corrected to 2,000, or the California loss to 4,000 | `outdatedK1Answers` returns nothing. The old basis stays: California AGI 328,800, or 333,000 | 327,000 both times. The basis is the one "for California purposes" (`ca-540-sched-d-inst-2025::sec::line-1::b02`), so its question must come again | `californiaRules.ts` `basisItems` counts federal items only |
| E7 | medium | Single Californian, W-2 300,000. A publicly traded partnership's K-1 with box 1 920, and a Form 592-B of 5,250 that is from other work. The K-1 proves to be an IRA's and comes off | `askAgain` names Form 592-B, but the return does not wait for it. Line 73 is blank, and the return looks finished: 5,250 of paid tax is gone | "Enter the total of California withholding from Forms 592-B and 593" (`ca-540-inst-2025::sec::line-73-withholding-form-592-b-and-or-form-593::b01`): 5,250, or a question that the return waits for | Only a K-1 with business income asks for the form (`returnRules.ts`) |
| E8 | low | Any change of a trust's or S corporation's K-1, such as a distribution in box 16 code D. Or one amount printed in two rows, 999 and 1 for 1,000 | California's estimated tax answer goes back, and in the second case all of California's answers for that box do | Only amounts that the answer counted take it back | `returnRules.ts` `paidByEntity`; `amountsOf` does not add up rows of one type |
| E9 | low | Form 540NR, column E line 2b answered, then a Form 1099-OID with taxable interest arrives (read in the code) | The answer stays | It is a total over all interest | `ingest1099Oid.ts` `answersCounting` |

### California's limits (cause c)

The base return for E6 and E10 to E18 is the sample return `bethamin` without its K-1 facts: joint, California, wages 330,000, both AGIs 330,000. The owner answers that all is at risk. Basis on January 1 is 500,000, and column (c) and the carried losses are 0, unless said. "Works in it" means material participation. The rule for all: "you must first apply the basis, at-risk, and the passive activity loss limitations before such losses/deductions can be deducted on your California return" (`ca-565-sched-k1-inst-2025::sec::schedule-k-1-565::b01`).

| Id | Severity | Inputs | What comes out | What is right | Where |
| --- | --- | --- | --- | --- | --- |
| E10 | critical | (1) S corporation or partnership he works in: box 1 -60,000, box 2 1,000, column (c) +50,000, basis 20,000. (2) Investor's partnership: box 1 5,000, column (c) -4,000, box 9a -20,000 on both returns, basis 1,000; and another fund with a gain of 30,000. (3) Partnership he works in: box 1 -20,000, box 2 1,000, box 9a 5,000 but 15,000 for California, basis 10,000 | California AGI (1) 360,000, (2) 355,000, (3) 330,000. FTB 3801 does not file, no question, no stop. The federal 310,000, 359,000 and 320,000 are right | (1) 321,000, (2) 359,000, (3) 326,000, or a named stop | `californiaK1s.ts` `withoutForm`: a K-1 with a passive part loses its own stop and its limited amounts when FTB 3801 does not file |
| E11 | high | Investor's partnership, box 1 3,000, box 2 500, column (c) 0, carried passive loss 5,000 for California and 0 federal | California AGI 333,500. Nothing reads the 5,000 | 330,000: the form is for people with "losses (including prior year unallowed losses)" (`ca-3801-inst-2025::sec::b-who-must-file::b01`), and 3,500 is allowed | `californiaK1s.ts` `hasLoss` leaves out California's carried loss when the K-1 has several activities |
| E12 | high | S corporation he works in: box 1 -60,000, column (c) +50,000, basis 20,000, box 9 -10,000 on both returns. The same with the -10,000 in box 8a | California AGI 317,143 both times: Schedule D-1 (or Schedule D) takes the federal limited part of the 10,000, while line 5 uses California's own limit | 310,000 with box 9, 317,000 with box 8a: California's losses are 20,000 in all, and the basis covers them | `schedule-d-1/k1Rows.ts` `rowsOf` and `k1CapitalGain.ts` do not look at the rest of the K-1 |
| E13 | high | Partnership he works in: box 1 20,000, box 2 1,000, no box 10; the California K-1 has a section 1231 gain of 5,000 | California stays blank for good. The question reads "The amount in  is from selling property", with no box name, and no answer ends it | 356,000: a gain adds the same whichever activity it is from | `californiaView.ts` makes an item without a kind, and the wait is on the federal K-1 |
| E14 | medium | Partnership he works in: box 9a -1,000, California's capital loss -3,000, basis 2,500, and 1,000 of ordinary loss that the basis held back earlier | California AGI 326,000: 4,000 of losses on a basis of 2,500 | A named stop, or 2,500 of losses in all. "You may not claim your share of a partnership loss (including a capital loss) that is greater than the adjusted basis" (`ca-565-sched-k1-inst-2025::sec::basis-rules::b01`) | `californiaView.ts` `californiaLimitsOf` answers "not cut" when it can't figure the limit |
| E15 | medium | Partnership he works in: box 1 100,000, column (c) -2,000, distributions of 100,500, basis 1,000. The same as an S corporation | Form 540 is blank from line 17 on, with a reason that is not true of the basis on file. An investor with the same K-1 gets 428,000 | The same for both. No loss is on the K-1 for either return, so 428,000, or a reason that says it is about California's basis | `californiaK1s.ts` `californiaOutcome` passes on the federal limit's reason |
| E16 | low | An investor's K-1 with boxes 1 and 2 and one amount in column (c), next to another K-1 for which FTB 3801 files | A named stop | Line 3 and AGI do not depend on how column (c) is split | `californiaView.ts` `SPLIT` |
| E17 | low | California's carried loss is above the federal one, though both returns counted the same losses | The basis is lowered by the whole difference, so the return can stop without need, and the sale question can propose a basis that is too low | The question should say that it holds only if California counted a larger loss earlier | `californiaView.ts`; `3801/QUESTIONS.md` items 15 and 16 |
| E18 | low | A section 1231 loss that a publicly traded partnership's own passive limit cut | Schedule D-1's stop blames the basis or at-risk limit | Name the limit that did it | `schedule-d-1/k1Rows.ts` `LIMITED` |

### One sale, told twice (cause d)

Real Cade tools. The base for E19 to E22: single, Florida, W-2 420,000, the final K-1 of a publicly traded partnership with box 1 -1,500, basis on January 1 21,500, carried passive loss 6,000. All units are sold for 34,000, and their tax basis is 20,000 (`usc-26-2025::sec::s705::a-2`). Right in all four: a gain of 14,000 (`usc-26-2025::sec::s1001::a`), AGI 426,500, line 24 112,737. The broker's Form 1099-B prints what the units cost, not the tax basis.

| Id | Severity | Inputs | What comes out | Where |
| --- | --- | --- | --- | --- |
| E19 | high | The owner tells the sale of 11/14. Then a Form 1099-B with ten ordinary stock sales of that day, each with a gain of 100, and the units in the middle (33,987.42 less 45,000) | The question names three stocks and "8 more". "Those are stocks" sets all 11 aside, and both sales of the units stand: line 7a 3,987 for 15,000, AGI 416,487 for 427,500 | `saleRules.ts` `whichSale` takes the first three. `brokerSales.ts` knows which row has the partnership's name |
| E20 | high | (1) K-1 of "ProShares Trust II", told as sold 11/13; the broker prints "PROSHARES ULTRA SILVER", 11/14. (2) K-1 of "United States Oil Fund LP", told as 11/14; the broker prints "USO - US OIL FD LP", sold VARIOUS | Nothing is asked, both sales stand: line 7a 2,987, AGI 415,487, line 24 110,838 | `brokerSales.ts` `possibleSalesOf`: the exact day or the name |
| E21 | high | 400 units sold without a broker (14,000 less 8,000) and 600 through one (20,000 less 12,000), told in one call, the second basis first given as 11,000. Then a call that corrects only that: `brokerSales`, 12,000 | The first sale leaves the return without a word. The next question asks to confirm a basis of 20,000, and the true answer gives line 7a 0, AGI 412,500 | `recordK1Holding.ts` `salesOf`: a call with `brokerSales` and no `interestSales` removes every told sale |
| E22 | high | "ProShares Trust II" told as one sale of 34,000 on 11/14. The broker has two rows named "PROSHARES ULTRA SILVER": 20,000 on 11/12 (cost 27,000) and 14,000 on 11/14 (cost 18,000) | Only the second row is asked about. "Yes, basis 20,000" gives line 7a -3,000, AGI 409,500 | Nothing compares the broker's total with the price told (`recordK1Holding.ts` `gainFieldsOf`) |
| E23 | low | Half of the units sold, a carried loss of 6,000, item J not read, and the broker prints "500 sh. SALTGRASS PIPELINES LP", the K-1 "Saltgrass Pipelines LP" | Nothing is asked, and the broker's basis stands (AGI 417,000). It should ask | `brokerSales.ts` `nameWords` keeps "500" and "sh" |
| E24 | low | The owner's own sale, no broker, `priceLeavesOutDebts` true, then an amended K-1 | Right amounts, but the question says "because the broker's price leaves it out" | `saleRules.ts` `whichBasis` |

### Tests that miss a rule

E25, low. With these rules taken out, every test that names them still passed: `basisItems` without the sale's basis, `outdated.ts` without the tax-exempt interest, `paidByEntity` without S corporations, California's carried loss under another total than the federal split, and `basisNotInOneAmount`.

### Left open, not graded

The authors or a checker named these. Most were read in the code, and none was run.

| What | Effect |
| --- | --- |
| An owner who works in a partnership that trades securities with a section 475 election, and whose K-1 has no other sign of it, is not asked whether it trades | Too little net investment income tax, silent (`usc-26-2025::sec::s1411::c-2`). Asking every partner of an operating business with bank interest was thought too much |
| An LLC member who works in the business, with a capital gain on the K-1 and nothing in boxes 1 to 3, is not asked about that work. Item G has one box for limited partners and other LLC members | Too much net investment income tax, silent |
| The owner of a publicly traded partnership with nothing in boxes 1 to 3 is not asked about work there for Form 8960 | The same |
| Whether a fund trades is not asked for Form 461 alone | The excess business loss can be off |
| California's stated basis of a sale is not compared with the federal one | A slip in the answer stays |
| `state_local_tax.allocable_to_investment_income` (Form 8960 line 9b) is a total that a K-1 can move, and nothing takes it back | A stale answer |
| Facts for Forms 8865, 7217 and 8082, and the partnership carryforwards of Form 8990, name a K-1 by its key and stay when it leaves or changes its form | A stale answer |
| `record-tax-facts` can write a sale's `.correct_basis`, and a document removed on the desktop takes back no total | A stale answer |
| `ca_disregarded_entity.tax_on_income` is waited for, and no question names it | A return that stays open |
| A K-1 with rentals only and a carried passive loss waits for work in the "business" | One question too many |
| A section 1231 loss that a publicly traded partnership's own limit holds back loses its kind for next year | Next year's return |

Three named stops that ordinary investors meet. They may stay, or go if the work is small: Form 1116 line 3e, when a fund has more than $300 ($600 joint) of foreign tax and another partnership on Schedule E sent no Schedule K-3; a part of the units of a publicly traded partnership sold; and a K-1 that covers more than one activity.

## What must not change

- **Decisions.** A row in a `DECISIONS.md` settles two texts that conflict. The K-1 rows are `passThrough-1` to `-8`, `4952-1` and `-2`, `6251-3`, `8960-2`, `qbi-2`, `schedule-d-7`, `schedule-e-4`, `schedule-d-ca-2` and `3801-2`. If a text says that one is wrong, say so in the pull request and leave the choice to a person. A person should look at these six anyway:

  | Id | Decided | Why |
  | --- | --- | --- |
  | `passThrough-8` | A trust's rental or business income frees no passive loss | The IRS has not said how. The deduction can be too low this year, never too high |
  | `8960-2` | A payment for a partner's capital (box 4b) is net investment income unless box 14 code A holds it | The regulation is reserved. The tax can be too high, never too low |
  | `4952-1` | A trading fund's gains go on line 4d and its losses on line 5 | The K-1 gives losses and expenses in one amount. Line 8 can be too low this year, never too high |
  | `4952-2` | When line 8 allows only a part, a fund's interest and other interest share it in proportion | Rev. Rul. 2008-38, which is not in the library. Its text should be read once by a person |
  | `6251-3` | A passive activity's depreciation and depletion items go on line 2m | The form's own instructions for lines 2l and 2m |
  | `qbi-2` | A partner's QBI takes off the whole deduction for self-employment tax, guaranteed payments included | 26 CFR 1.199A-3(b)(1)(vi) |

- **Two choices of the maintainer's `main`:** every covered sale is listed on Form 8949 (`schedule-d-1`), and a QBI loss carryforward alone files no Form 8995. They are the 12 lines without dollars. A person decides whether to change the second.
- **The other finished work on this branch:** Forms 3922, 1099-OID and 1099-S, repeated and corrected forms, dropped sales, estimated payments. Touch it only where a K-1 error needs it.
- **Expected values of sample returns,** unless you worked out the new one by hand and say why. Never copy an engine amount into an expected value.
- **What the engine does when it does not know:** it asks or stops. No default hides a missing answer.
- `AGENTS.md`, this branch, `main`, and every branch with an open pull request.

## Rules for the work

- `AGENTS.md` holds the house rules. Follow it.
- This repository is public. Use only made-up people and numbers that can't be real.
- Do not copy the answer keys or documents of the 1040Bench returns anywhere outside their folders. Each has a notice against training on it.
- Plan and order of work are yours.

## Setup

Node 24 and, for the desktop app, Rust. `.github/workflows/gates.yml` lists the Linux packages the app needs.

```bash
npm run install:all
npm run corpus -- fetch          # the IRS and California texts, about 500 MB
npm run corpus -- law fetch      # the Code and the regulations, about 1 GB
npm run corpus -- search "<words>"
npm test -- 1040bench            # the five returns against their answer keys, under a minute
npm test                         # every sample return, about 2 minutes on 4 cores
npm run test:unit ; npm run test:integration ; npm run test:inputs ; npm run test:pdf
npm run typecheck ; npm run lint ; npm run format:check ; npm run decisions -- --check
npm --prefix desktop test ; npm --prefix desktop run e2e     # e2e on Linux needs xvfb-run
```

- **The 1040Bench comparison.** Each return is a folder `engine/tests/scenarios/1040bench-tb-*`: `docs/` has the papers, `facts.ts` what they say, `expected.ts` the answer key, `knownMismatches.ts` the lines that differ and why. `engine/tests/helpers/bench1040.ts` is what they share. This branch has the five. All sixteen are on the branch `1040bench-scenarios`, with what stops them on `main`.
- **To try a return in the engine,** use `scenarioHarness` (`engine/tests/helpers/scenarioHarness.ts`). `californiaK1Return.ts` next to it builds California returns with K-1s, on another base return than the tables here.
- **To try a talk through Cade's tools without a model,** start from `cade/tests/unit/mastra/tools/k1StaleAnswers.test.ts` and `k1Identity.test.ts`.
- **The tests that guard the questions** are `engine/tests/integration/k1*.test.ts` and `engine/tests/unit/k1OutdatedAnswers.test.ts`.

## Known already

**Confirmed at `916bcada6`**

- `npm test`: 374 of 374 sample returns. `npm test -- 1040bench`: 5 of 5, 12 known lines. `npm run typecheck`: clean.
- The engine tests on K-1s, Form 8960, FTB 3801 and Schedule CA: 104 files, 2,479 tests, all pass. All of Cade's unit and integration tests: 75 files, 952 tests, all pass. None of them fails on E1 to E24.
- `npm run decisions -- --check` fails. The table in `engine/src/state/ca/schedule-d-ca/DECISIONS.md` has "(R&TC)" in its last heading where the script wants "(26 U.S.C.)". `docs/rule-decisions.md`, `docs/coverage.md` and the other generated files were not made again.
- When a corrected Form 1099 took back California's answer on other states' bond interest, the return used to go on without it. Now it waits. The last commit fixed this. It was replayed for Forms 1099-INT and 1099-OID and for a K-1. Nothing else of that commit was checked.
- `main` moved on to `931975ae6` (three desktop changes). It merges with this branch without a conflict.
- The branch `s-corp-owner-health-plan` also has a decision named `qbi-2`, about another question. One of the two needs a new number when both land.
- A linked `node_modules` makes `@openreturn/*` point at the other checkout, and the tests then run the wrong code. Give each worktree its own install.
- GitHub runs the test workflow by itself only for pull requests into `main`. Yours has another base, so run the tests yourself.

**Said by the authors, not confirmed**

- The whole engine unit folder, about 1,090 files, takes about two hours on 4 cores. It last ran on `fa654ef21`, before the last merges.
- Not run on this commit: `test:inputs`, `test:pdf`, the desktop's tests, and any talk with a real model.
- Forms 8865 and 3801-CR, Schedule P with K-1s, and the Form 540NR side of California were checked little or not at all.

**Guesses**

- E1 to E9 look like one repair, not nine: answers that know what they were given for.
- E10 to E15 look like one repair too: one California outcome for each K-1.
- For sales, telling whether two rows are one sale may never be sure. Comparing totals and showing the owner every row that fits may do better than one more rule about names.

## How the work comes back

1. Work on a new branch of your own, started from `codex-k1-task`.
2. Open its pull request early, on `jackcbogle29-sudo/openreturn` with the base `codex-k1-task`, so it shows only your changes. **Never open, comment on or push to anything in `captaincole/OpenReturn`.**
3. Your plan goes into that pull request first: whether you change the approach, what you will narrow to a named stop, and why.
4. At the end it says what you did, what you ran with counts, what failed or did not run, each open error by id with its state, and your questions.
