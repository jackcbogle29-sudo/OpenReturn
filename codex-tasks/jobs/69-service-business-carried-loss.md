# Job 69: a specified service K-1's old loss is dropped when income is above the range

**Branch:** `codex-job-69`, from the maintainer's current `main` (`0884612d2` when this was written), with `codex-base-69` as its base on this fork. **Marker line:** `Queue job: 69`. **Risk:** high, a silent wrong number. **Issue:** #1253. **Owns:** `engine/src/federal/8995-a-schedule-c/carryforward.ts` and its two callers in `bindings.ts`, `qbi/resolveInfo.ts`, one slot in `qbi/filingInfo.ts`, fact wording (below), tests.

## Goal

Above the phase-in range a specified service business (SSTB) is not in Form 8995-A Part I, and Schedule C line 2 looks for carried losses in Part I only. So an SSTB's loss from an earlier year, allowed this year, disappears: the deduction is too high, and nothing is carried to next year.

## What is right

Single, W-2 $300,000, standard deduction. SSTB S corporation: box 1 $50,000, no basis at the start, $10,000 of carried loss, all allowed now. Other S corporation: QBI $12,600, wages $50,000. All run, worked by hand:

| The SSTB's loss | Right, line 13a | `main` |
| --- | --- | --- |
| Qualified part $10,000 | 20% of $2,600: **$520**, tax $88,163 | **$2,520, tax $87,463, ready** |
| $6,000 (that year's percentage was 60%) | $1,320 | $2,520 |
| $0 (that year was above the range too) | $2,520 | $2,520. Must stay |
| $20,000 carried, all qualified | $0, Schedule C line 6 $7,400 | $2,520, line 6 $0 |
| $10,000, no other business | $0, lines 2 and 6 $10,000 | $0, line 6 $0 |
| $10,000, a third business with $37,400 | $8,000, shares $2,520 and $7,480 | $10,000 |
| Passive partnership, sold, $10,000 released, qualified part not stated | A gap by name | **$2,520, ready** |
| Statement with wages and no QBI amount, qualified part not stated | Ask for the holding | **$2,520, ready** |
| The same statement, nothing carried | $2,520 | $2,520. Must stay |

**Law:** 26 CFR 1.199A-3(b)(1)(iv)(C)(2): the income of the year the loss arose decides. At or below the threshold all of it counts, within the range the applicable percentage, above it none. Example 2 in (D): the $60,000 then counts "regardless of the amount of taxable income and how rules under § 1.199A-5 apply in the year the loss is taken into account". Nothing from before 2018 counts, and the oldest goes first (`cfr-26-2025::sec::s1.199a-3::b-1-iv-A`). The instructions agree: `irs-8995a-inst-2025::sec::determining-your-qbi-deduction::b18`, `::b19`, `::line-2::b01`. No conflict, no decision row. Look up the ids of (C) and (D).

## Shape

- **The amount:** line 2 adds the carried part of every business on the return, as Form 8995 line 3 already does.
- **The unknown part:** keep "the carried part is not known" apart from `qbiGap`, which is about this year's QBI. Only the first may reach line 2 from a business outside Part I.
- **The question:** ask for a missing qualified part for every K-1 that is a QBI business, also when its statement gives no QBI amount.
- **The fact's wording:** the issue leaves out that the $10,000 must be the part that counted in its own year. The engine can't know that, and these people were often above the range then, where the answer is $0. Say so in one sentence at the three qualified amounts in `engine/src/facts/kinds/k1Holding.ts` and `cade/src/tools/entities/recordK1Holding.ts`.
- Update items 4 and 5 of the schedule's `QUESTIONS.md`.

## Traps

- **Changing only the amount** leaves the passive case silent.
- **Sending every `qbiGap` to line 2** blocks returns that are right today (the last row).
- **In the range** the engine stops by name (`SSTB_CARRIED_LOSS_GAP`). Keep it.

## The formal check

`formal/dafny/irs/irc-199a/sweep.ts` (header) and `formal/dafny/irs/REPORT.md` call #1253 open. Take it out of both. Nothing turns red if it stays: no case is pinned to it, and the checker takes line 2 as given, so it can't see this bug. Only the unit tests can hold it.

## Not for this job

- The stop in the range looks removable: with it off in both schedules, W-2 $180,000 gives $6,610, as by hand.
- A K-1 with no section 199A statement drops its stated carried loss in silence, on Form 8995 too ($2,520, not $520).
- A decision that Schedule C does not file still drops the loss.

## Overlaps

Job 68 (#1252) changes the same sentence in both formal files and another slot in `qbi/filingInfo.ts`. Work from `main`, not from each other: whichever goes up second takes the whole sentence out. #61 shares no file.

## Confirmed and not checked

**Ran,** on `main` and a prototype: the table, a joint return, five businesses, a loss part from 2017, all 362 samples (none changes), 1,041 unit tests, and a join with #61 and the #1252 sketch. **Not checked:** typecheck, lint, PDFs, required inputs, the formal checks, desktop.

**All three together** (68, 69 and 70) and #61 joined as prototypes: no conflict, all 362 samples unchanged, 468 nearest unit tests pass.
