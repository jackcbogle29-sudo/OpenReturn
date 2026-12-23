# Form 8995 — open doubts

## Two texts conflict

None. No two official texts point different ways on this form, so the form has no `DECISIONS.md`.

## Should we do this now

### Line 7 holds two parts — done

- The form face: "Qualified REIT dividends and qualified PTP (loss) carryforward from the prior year" (`irs-8995-face-2025::sec::face-page-1::b02`). Last year's line 17 "must be carried forward to next year" (`irs-8995-inst-2025::sec::line-17::b01`).
- The instructions add: "Include here the qualified portion of PTP (loss) carryforward allowed in calculating taxable income in the current year" (`irs-8995-inst-2025::sec::line-7::b01`).
- Done: one stated answer, `qbi.reit_ptp_loss_carryforward` (`facts/kinds/qbiCarryforward.ts`), holds last year's line 17 and the PTP part of a PTP with no K-1 this year.
- Done (2026-12-23): the PTP part of a PTP with a K-1 comes from the K-1. When a loss carried from an earlier year is allowed this year, its qualified part is the holding's `carriedPassiveQualifiedBusinessLoss` in proportion to the part allowed (`qbi/resolveInfo.ts`); while the holding does not state it, line 6 is a gap. Dollars: 20% of the qualified part.

### A stated amount of 0 or less — done

- The fact is a loss, stated as a positive amount (the box prints in parentheses).
- Done: 0 or a negative number gives a blank line 7, the same as no answer. Dollars: none, unless a person records a loss as a negative number. Cade's tool text should say "positive".

### A carryforward alone does not file the form — done, no change needed

- Line 17's loss carries "regardless of whether the qualified PTP(s) that generated the loss is still in existence" (`irs-8995-inst-2025::sec::line-17::b01`).
- The must-file rule stays `qbi/whichForm.ts`. With no QBI and no REIT dividends, Form 8995 does not file, and the loss waits for a year with REIT dividends or PTP income. The taxpayer states the same amount next year. Dollars: none for 2025: lines 8 and 9 would be 0.

### Absent answer means no carryforward — done

- The answer is optional (`tests/integration/optionalInputs/federal-8995.ts`): Cade records it only when last year's line 17 (or Form 8995-A line 40) held a loss.
- Dollars: a taxpayer who has a carryforward and does not say so gets a deduction 20% of the carryforward too large, up to line 6.

### More than five businesses — not now

- "If you have more than five trades or businesses, attach a statement with the name and taxpayer identification number of the trade(s) or business(es) and include the income and loss from those trade(s) or business(es) in the total for line 2" (`irs-8995-inst-2025::sec::line-2::b01`).
- The engine: line 2 includes every business; rows i to v print the first five; row v's name is `unsupported` with a reason when there is a sixth (`bindings.ts`, `MORE_THAN_FIVE`). A second copy of the form would count lines 2 to 17 twice, so the copies mechanism does not fit.
- Not now: the engine writes no attached statements (see "Pattern change").

## Pattern change

### Proposals for a discussion

- **Line 3, the prior-year business loss — done.** One stated answer, `qbi.prior_year_loss_carryforward` (`facts/kinds/qbiLossCarryforward.ts`): last year's Form 8995 line 16 or Schedule C (Form 8995-A) line 6. Form 8995 line 3 and Schedule C (Form 8995-A) line 2 both read it with `carryforwardFromPriorYears` (`8995-a-schedule-c/lines.ts`), which adds a K-1's carried basis loss. Absent means none, so line 3 is blank.
- **An attached statement.** Before: a form with more rows than it prints marks the overflow `unsupported` (Form 8995 row v, FTB 3885A). After: the engine writes a statement page (name, TIN and amount for each extra business) next to the form, so a sixth business needs no manual edit.

## Confidence

| Field group | Confidence |
| --- | --- |
| Header, line 1 rows, lines 2, 4, 5 | stated rule (earlier work) |
| Line 3 | stated rule (stated answer and a K-1's carried loss) |
| Line 6 | stated rule (REIT dividends and qualified PTP income); a PTP loss held back in part is a gap |
| Line 7 | stated rule (stated answer, face and line-7 text) |
| Lines 8, 9, 17 | stated rule (form arithmetic) |
| Lines 10 to 16 | stated rule (earlier work) |

No published example with numbers covers lines 7, 8 or 17.
