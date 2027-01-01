# Job 68: a partner's business income keeps the half of self-employment tax that has to come off

**Branch:** `codex-job-68`, from the maintainer's current `main` (`0884612d2` when this was written), with `codex-base-68` as its base on this fork. **Marker line:** `Queue job: 68`. **Risk:** high, a silent wrong number. **Issue:** #1252. **Owns:** `engine/src/federal/qbi/lines.ts`, `selfEmploymentShares.ts`, a comment in `filingInfo.ts` and a row in `DECISIONS.md` beside them, `docs/rule-decisions.md` by its script, the formal comments below, and tests.

## Goal

Half of self-employment tax comes off the business income (QBI) that earns the 20% deduction. The engine does it for a Schedule C and a farm, and forgets it for a partnership K-1. The deduction is too high and the return looks finished.

The share each K-1 carries is figured already: `schedule-se/activityShares.ts` counts K-1s by gross income (box 14 code B or C). `withSelfEmploymentShares` then drops it for every K-1. Keep it, and take it off in the K-1 branch of `qbiBeforeExcessBusinessLoss`, which every QBI form reads.

## What is right

Single, W-2 $60,000 unless it says otherwise, line 13a of Form 1040:

| Return | Right | `main` |
| --- | --- | --- |
| General partner, QBI and box 14 code A $14,000 | Half of the tax is $989. QBI $13,011: **$2,602**. Line 24 **$8,921** | $2,800, $8,877 |
| The same with $100,000 | $100,000 less $7,065: **$18,587** | $20,000 |
| Two K-1s of $50,000, gross income $90,000 and $10,000 | QBI $43,642 and $49,294: **$18,587** | $20,000 |
| $100,000 (gross $240,000) and a Schedule C of $10,000 (gross $12,000) | $7,772 shared 240 to 12: K-1 $92,598, Schedule C $9,630: **$20,446** | $21,926. The K-1's part is lost |
| W-2 $150,000, service partnership, $90,000, wages $100,000 | Schedule A (Form 8995-A) line 2 $87,177: **$9,022** | $9,314 |
| Limited partner with no code A, or a loss with no Schedule SE | No change | Right today |

The issue's example needs other income: alone, $14,000 is under the standard deduction and line 13a is $0 both ways.

**Law:** `cfr-26-2025::sec::s1.199a-3::b-1-vi`, `usc-26-2025::sec::s164::f`, `irs-8995a-inst-2025::sec::determining-your-qbi-deduction::b15`. The statement is never net of it: the IRS section 199A questions, Q35, name this deduction among those "not reported on Schedule K-1" that a partner must consider.

## One choice to record: guaranteed payments

Box 14 code A includes guaranteed payments, which are not QBI (`usc-26-2025::sec::s199a::c-4`). Does the tax on them come off? No text says.

Take the whole share off, as decision `qbi-3`. Section 164(f)(2) makes the deduction one of a business the partner carries on, the regulation shares it by gross income "from the trade or business", and `qbi-2` went the same way.

Write the dollars in the row and the pull request: limited partner, $8,000 guaranteed, QBI $12,000: **$2,287**, or $2,400 the other way, as today. With $150,000 guaranteed and QBI $5,000, QBI becomes a loss of $5,597 that carries to next year.

## Success

- The table as tests, and a joint return where the spouse holds the K-1 and the taxpayer has a Schedule C: each takes only their own line 13.
- No sample holds both code A and a QBI statement, so no sample may change.

## Traps

- An S corporation's K-1, or one with no code A, must never wait for Schedule SE. A share of 0 has to answer first.
- Two K-1s with no code B or C give a number that is too high today, and after this the gap that a Schedule C beside such a K-1 already shows. It is rare: the partnership has to enter code C for each individual partner (2025 Instructions for Form 1065, line 14c). Say it in the pull request.
- Don't cap QBI at 0. Schedule C (Form 8995-A) already files when deductions turn a profit into a loss.

## The formal check

There is no `KNOWN_DIFFERENCES` entry on `main`. `formal/dafny/irs/irc-199a/sweep.ts` takes QBI as given, so nothing turns red. Take #1252 out of its head comment and out of `formal/dafny/irs/REPORT.md`, and leave #1253.

## Not for this job

- Church employee income: its tax is shared to the businesses too. Known for Schedule C. A K-1 now joins: $20,000 beside $50,000 of QBI gives $9,011, not $9,293.
- Form 8995-A line 2 keeps cents for a shared amount.

## Overlap

#61 touches none of these files. Job 69 (#1253) edits `filingInfo.ts` too, and the same sentence in both formal files. Work from `main`, not from each other: whichever goes up second takes the whole sentence out.

## Confirmed and not checked

**Ran:** the table on `main` and on a prototype of about ten lines, all 362 samples with no line changed, the nearest unit tests, and a join with #61. **Not checked:** typecheck, lint, the formal sweep, PDFs, desktop tests.

**All three together** (68, 69 and 70) and #61 joined as prototypes: no conflict, all 362 samples unchanged, 468 nearest unit tests pass.
