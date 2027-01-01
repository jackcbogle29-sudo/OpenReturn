# Pull request #57, Form 8958 wage shares: round 2

Reviewed at `e86bc7f71`, branch `codex-job-63a`. Push the fix to that branch. It needs no app: leave the open window of job 64, its checkout and its dev server alone.

**Close with:** `Review answered: pr-57 round 2`

The three cases of round 1 are right: the return asks, and the W-2 clears it. No line of Form 1040 shows a false $0 or a negative amount meanwhile. The business case is right ($93,531), and all 362 samples are unchanged. The fix brings three faults of its own. Each return below was right at `74b6add5f`, within a dollar.

1. **Pay that never gets a W-2 is asked for one, and nothing true clears it.** The check holds every own pay item against the W-2s alone. Tips (line 1c) and household pay (line 1b) have none.
   - Texas, W-2 $60,000, unreported tips $4,000, own pay items for both, spouse's $0. Before: AGI $32,000, tax $2,021, right. Now lines 1a to 37 wait for both items. Only dropping the tips item clears it, and then AGI is $34,000, tax $2,261.
   - The same with $3,000 on line 1b ($31,500 and $1,655 before), and for separate pay or living apart.

   **Success:** pay on file on lines 1b to 1h gives the right amount or a named stop, never a question without an answer. A short W-2 is still asked. With no W-2 at all, $3,000 on line 1b and $120,000 from the spouse, AGI must not go back to $3,000 (right: $61,500). 63b needs this for its row 13.

2. **Items in whole dollars stop a right return.** Two W-2s of $30,000.60 with $3,000.60 withheld each, items of $30,001 and $3,001 each. The items come to $60,002, the W-2s to $60,001, and the return asks for both items. Withholding alone does the same.
   **Success:** items rounded to whole dollars pass, for pay and for withholding, with three W-2s too. A real shortfall still asks.

3. **Half the credit is lost or doubled, silent, and the return is "ready".** `hasSplit` looks at the item's pay, also for withholding. Spouse's pay $120,000 in one item, and its $12,000 of withholding in a second one with an amount of 0, no own pay: line 25a is $0. Form 8958 line 11 shows $6,000, which is right (26 CFR 1.31-1(a)). An own W-2 with $0 in box 1 and $5,000 in box 2, beside one without withholding, gives $5,000, not $2,500.
   **Success:** line 25a equals column B of line 11 in both, with a test.

4. **Left from round 1.** "Stopped at lint (137)" and "the same Analyze a Return wait" are still in the description. Say what happened in plain words.

**Not for this round:** no test fails when the check stops leaving out Schedule 1 pay or a statutory employee's W-2.

## One calculation in place of three patches

This is the second round on the same check, so don't patch the three faults one by one. They have one cause: the items are held against the Forms W-2 alone, in totals that were already rounded, and then subtracted from the W-2s again in another file. Work out one number instead, once, and let everything use it.

**The number: what is left of the filer's pay on file when the filer's own pay items are taken off.** Pay on file is the Forms W-2 that line 1a takes, and the pay on lines 1b to 1h.

- Work it out in cents, before any rounding. When it is within $0.50 for each own item, it is 0.
- **Below 0:** pay is missing. Ask, as now.
- **Otherwise:** line 1a is that number, less the pay on lines 1b to 1h, plus column B. So lines 1a to 1h together are what is left plus column B, wherever the pay stands. With no W-2 the W-2s count as $0. This is what ends the $3,000 case.
- **Line 1a would be below 0** (almost all own pay is on lines 1b to 1h, and the other person has little): a named stop.
- **Withholding goes the same way,** with box 2 and line 11, and with `hasSplit` taken from the withholding in the item, not from its pay.
- **No split:** the line stays what the papers give, as now.
- Earned income (`communityWagesInLine1a`) takes the same difference, so line 1z less it stays the filer's own pay.

Nothing else compares pay items with papers. The next part of this work widens this check and builds no second one.

**Ran,** on a prototype at `e86bc7f71`, about 35 lines in `shares.ts`, `resolveInfo.ts` and `communityProperty.ts`:

| Return (Texas) | Now | Prototype |
| --- | --- | --- |
| W-2 $60,000 and $4,000 on line 1c | asks forever | AGI **$32,000** |
| W-2 $60,000 and $3,000 on line 1b | asks forever | **$31,500**, tax **$1,655** |
| No W-2, $3,000 on line 1b, spouse $120,000 | asks forever | **$61,500** |
| No W-2, $3,000 on line 1b, spouse $0 | asks forever | named stop on line 1a |
| Two and three W-2s with cents, items in whole dollars, spouse $120,000 | asks | Ready. Line 1a $90,002 and $105,003, which is column B |
| Spouse's withholding in an item of its own | 25a $0 | **$6,000** |
| Own W-2 with $0 and $5,000 | 25a $5,000 | **$2,500** |
| W-2 short by $5, short by $10,000, or none for an item of $60,000 | asks | asks |
| Plain case, $60,000 and $120,000 | $90,000, $9,000 | the same |

All 362 samples keep every line and every question, and the 181 nearest tests pass unchanged. It is a sketch and not clean code, so write your own. It read lines 1b, 1c and 1d only. **Not tried:** lines 1e to 1h, which come from other forms. Where their pay can't be read at that point, a named stop is right. **Known limit:** when a W-2 is missing and pay on lines 1b to 1h that no item states is as large, the two cancel out. Name it in the description. If you find a case where this shape is wrong, say so in the pull request and keep the results above.

**Before the marker line goes in:** bring the self-review and its receipt up to date, as "The pull request" in [QUEUE.md](../QUEUE.md) says.
