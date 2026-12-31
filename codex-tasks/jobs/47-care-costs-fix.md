# Job 47: care costs, let every rounded amount be rounded and ask about every amount

Where it stands: closed pull request #1223, fully reviewed by the maintainer with one point to fix and one optional point. Work branch `care-costs-and-employer-benefits` (head `ed5d48555`). Merge the maintainer's `main` `454d830da` into it as an ordinary merge; it merges with no conflict. Base `codex-base-47`, a copy of that `main`. Marker line: `Queue job: 47`. Waits for nothing. Small job.

## Goal

Form 2441 with dependent care benefits asks a family again when the children's costs plus the benefits used come to more than the whole cost of care (line 16). People state whole dollars, so the check allows for rounding, but not on every amount. A family with right answers can be asked without cause, and can then answer everything it is asked in exact cents and still be held. After this job a true return is never held for rounding, and a real mistake can be corrected wherever it is.

## The rule, worked out

True amounts satisfy: payments + benefits used <= whole cost, where benefits used = W-2 box 10 + partnership K-1 benefits + carried over (line 13) - forfeited (line 14).

50 cents rounds up and 49 cents rounds down (`irs-1040-inst-2025::sec::rounding-off-to-whole::b01`). So a whole-dollar amount can be at most 0.50 too high and at most 0.49 too low. Only the direction that makes the family look over line 16 matters:

| Amount | Sign | Allow | Stated zero |
|---|---|---|---|
| each child's payment | adds | 0.50 | nothing: a zero cannot be too high |
| carried over | adds | 0.50 | nothing: the same |
| K-1 benefits (box 13 code O) | adds | 0.50 | nothing: the same |
| forfeited | takes off | 0.49 | nothing, on purpose (below) |
| whole cost | the limit | 0.49 | does not matter |
| W-2 box 10 | adds | nothing | the form prints cents |
| any amount with cents | | nothing | |

- **The maintainer's 0.50 for the carryover and 0.49 for the forfeited amount are right**, and so are his signs.
- **Forfeited zero.** Under 50 cents left in the plan also rounds to 0, so in strict arithmetic a zero could be 49 cents low. Keep it exact, as the maintainer wrote it. Zero is the answer "none" on nearly every return, and an allowance there would let a real dollar pass on each of them. It would also overturn assertions that are reviewed and right (`[2803]` with 5,002 and `[250.25, 250.25]` with 5,500.49 in `partIII.test.ts`). The rare family with 30 cents left is asked, and can answer once the key is named.
- **The K-1 amount** is the one term nobody named. It has the same fault: a partnership may round its schedules to whole dollars, nobody can restate a printed K-1, and with all other answers in cents the question then never ends. It is one more term in the same sum. Say in the pull request that it goes beyond the review.
- **An allowance counts only where its amount counts.** When a limit applies, the check uses line 28 and not the benefits used, so rounding of the carryover explains nothing there. A flat sum of allowances, as in the note, lets a real $2 through in case 9.

## Success

A test for each row, on Ottilie's sample unless it says "binding" (`partIII.test.ts`). "Asks" means that line 30 waits and five keys are pending: forfeited, carryover, whole cost and both children. All expected results are worked by hand; "today" was run.

| # | Case | Expected | Today |
|---|---|---|---|
| 1 | Sample as it is, whole cost 9,498 | ready, credit 760 | asks |
| 2 | Same, 9,497 | asks | asks, three keys |
| 3 | Payments 1,501 and 0, box 10 2,000, carried 501, forfeited 0, whole cost 4,001 (true: 1,500.50 + 2,000 + 500.50) | ready, credit 300 | asks |
| 4 | Same, whole cost 4,000 | asks: 2 is over 1.49 | asks |
| 5 | Payments 1,000.25 and 499.75, box 10 2,000, carried 501 (true 500.50), whole cost 4,000.50; then 4,000.49 | ready, credit 300; asks | asks; asks |
| 6 | Same payments, forfeited 100 (true 100.49), carried 0, whole cost 3,399.51; then 3,399.50 | ready, credit 300; asks | asks; asks |
| 7 | Same payments, forfeited stated 0, truly 0.30, whole cost 3,499.70; then 0.30 recorded | asks; ready, credit 300 | asks, forfeited not named; ready |
| 8 | Payments 1,000 and 500, box 10 2,000, 600 forfeited but stated as 0, whole cost 2,900; then 600 recorded | asks; ready, credit 300 | asks, forfeited not named; ready |
| 9 | Binding: own business 5,400 (K-1), carried 100, forfeited 100, limit 5,000, payments 600 and 400, whole cost 5,999; then 5,998 | line 30 is 1,000; asks | the same; must stay |
| 10 | Binding: K-1 3,001 (true 3,000.50), payments 3,000.15 and 2,000.10, whole cost 8,000.75; then 8,000.74 | line 30 is 5,000; asks | asks; asks |
| 11 | Every amount in cents and one cent over | asks | asks |

**Case 1 by hand** (the test in `cade/tests/integration/caseState.test.ts`). The most that rounding explains is 2 x 0.50 + 0.50 + 0.49 + 0.49 = 2.48, so $2 passes and $3 does not. The answers 4,300, 3,000, 300, 100 and 9,498 can truly be 4,299.50, 2,999.50, 299.50, 100.49 and 9,498.01, and 4,299.50 + 2,999.50 + (2,000 + 299.50 - 100.49) = 9,498.01. A stated 9,497 is at most 9,497.49, below that sum. So 9,499 becomes 9,498, and 9,498 becomes 9,497. The comment above it changes too.

**How large a real gap goes unasked:** at most 50 cents for each whole-dollar payment, carryover and K-1 amount, and 49 cents for the whole cost and the forfeited amount. In whole dollars that is $1 with one child and $2 with two. At the highest credit rate, 35%, $2 is 70 cents of credit. With cents on every amount nothing passes. The mistake the check is for, costs that still hold the benefits, is the size of the benefits.

## Structure

- `engine/src/federal/2441/partIII.ts`, `costsOverLine16` (lines 216 to 249 with its comment). Replace the count of rounded payments and the `allowance` with two tiny helpers: the least and the most that a stated amount can stand for. Compare the least that was paid and used with the most that the care cost. Take the smaller of line 28 and the benefits **after** the helpers; that gives case 9 with no extra condition. The function gets no longer, and one comment holds the rule.
- Same file, line 278: name `benefitsGracePeriodCarryover` and `benefitsForfeited` in `askAgain`, always, a stated zero too. The allowance alone does not fix cases 7 and 8: there the listed answers are all right, and the one that is wrong or short is never named. Do not name the W-2 or the K-1: they are printed.
- `engine/src/types.ts`, line 80: **take the optional type**, `readonly [string, ...string[]]` for `factKeys`. It makes the compiler hold a rule that `AGENTS.md` states in words: a line never waits with nothing to ask. Copy the tuple into `missingFactKeys`, which stays `string[]`.
- `cade/src/skills/dependents.ts` needs no change. It already asks for the amounts carried over and left unused, in cents.

## Traps

- With the new type, `[...keys, fixedKey]` does not compile, because the first element may be missing. Put the fixed keys first. The order shows nowhere: `pendingInputs` sorts.
- The note names only the Cade test. **Three reviewed assertions elsewhere move too**, each by hand: in `careCosts.test.ts`, `run(2803, 0, 5002)` is $1 against 1.98 and `run(2304, 500, 5002)` is $2 against 2.48, so both now pass and the question starts at 5,001; in `partIII.test.ts`, the K-1 case `[1501]` with 2,500 is $1 against 1.49, so the question starts at `[1502]`. The expected key lists in all three files grow by two. Change nothing else there.
- Round the difference to cents before the comparison, as today. Raw floats break the one-cent cases.
- Keep `line28 === line15 ? used : min(line28, used)`: line 28 alone drops the cents of the benefits.

## Confirmed

Run on the merged tree, with a prototype of this design in place of the lines above:

- Every row of the table, today and after. The flat sum from the note decides rows 1 to 8 the same way, lets the second half of row 9 through, and in row 10 its question never ends.
- The maintainer's point: right that a true return is asked and stays stuck. Partly right that the added allowance fixes both: it ends the rounding cases, not cases 7 and 8.
- 37,790 made-up true returns with random cents, rounded in full or in part. Today 671 are asked when every amount is rounded, and 7,221 are still asked after the three listed answers are given in cents. With this design none are, in either case. Without the K-1 term, 2,213 with a K-1 are still asked after every stated answer is exact.
- The changed tests with all Form 2441 and FTB 3506 tests: 129 pass. All 362 sample returns: identical before and after.
- `askAgain` has one use in the engine and one in `defineForm.test.ts`, a literal list that the new type accepts. The engine source type-checks with the new type.

## Not checked

- The lint, format and full type gates, the desktop, and a real conversation.
- The official text that a W-2 shows cents, and that a partnership may round the K-1 itself; the repository holds that rule for Schedule D (Form 1065) (`irs-1065-schd-inst-2025::sec::rounding-off-to-whole-dollars::b01`). Read both before you rely on them. If a K-1 may not be rounded, drop its term and case 10, and keep `[1501]`.

## Owns, overlaps, leave out

- **Owns:** `engine/src/federal/2441/partIII.ts`, `askAgain` in `engine/src/types.ts`, and the three test files above.
- **Overlaps:** none. The branches of jobs 44, 45 and 46 change none of these files, and jobs 42 and 43 have other folders. Not looked at: what jobs 48 and 49 will touch.
- **Leave out, one line in the pull request:** a barred relative's payment is taken off the one child's cost, and that payment can be rounded too, by up to 49 cents. Also leave out line 26 when separate rounding puts line 15 a dollar over line 16, and FTB 3506, which only reads line 31.

## Check

First see cases 1, 3, 5, 6, 7, 8 and 10 fail on the merged branch. Then the three test files, the Form 2441 and FTB 3506 tests, `npm test`, and `npm run test:inputs` and `npm run test:pdf` for `ottilie` and `tcb-ca-003`, the two samples with these benefits. No sample changes and no generated file changes. Tell the pull request as one family: case 3 before and after.
