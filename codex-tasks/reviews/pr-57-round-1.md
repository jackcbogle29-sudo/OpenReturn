# Pull request #57, Form 8958 wage shares: round 1

Reviewed at `74b6add5f`, branch `codex-job-63a`. Push the fix to that branch.

**Close with:** `Review answered: pr-57 round 1`

All four rows of the 63a table are right. So are the $125,000 and $200,000 limits on both sides, a filer who earns more than the spouse, and pay left with the earner. All 362 samples keep every line, question and ready state. One silent case and the description are left.

1. **The filer's own pay is an item, but its W-2 is not on file. Silent, and the return is "ready".** Line 1a takes the W-2s, less the filer's own items, plus column B. Nothing checks that the W-2s hold that pay.
   - California, own item $60,000, spouse's $300,000, no W-2, own interest $5,000: line 1a blank, AGI $5,000, tax **$0**. Right is $180,000 of wages. Same on `main`.
   - Texas, own item $60,000, spouse's $0, one W-2 of $5,000: line 1a **-$25,000**, line 25a -$2,500. Same on `main`.
   - California, own item $60,000, spouse's $0, no W-2, own interest $140,000: `main` files Form 8960 with $570 (line 24 $23,237), this branch files none ($22,667). `magiUpperBound` takes $30,000 off an AGI that never held it. **New here.**

   **Success:** when the filer's own pay items come to more than the Forms W-2 behind line 1a (rounding aside), the return asks, or lines 1a and 25a stop by name. Nothing from line 1a to line 33 then shows a false $0 or a negative amount. Lines 25d and 33 also stay blank while a pay item waits (today $0). A filer with no pay still gets column B alone. 63b needs the same check, so build it once, for both.

2. **The business income deduction moves too, with no test and no word.** The same income bound picks Form 8995 or 8995-A. California, own pay $60,000, spouse's $600,000, the filer's own separate business with $30,000 of profit, no wages, no property: `main` gives line 13a $5,576 and line 24 $91,580. This branch gives $0 and $93,531, which is right (section 199A(b)(2), income over $247,300).
   **Success:** one test, and one row in the description. Say there that Forms 8960 and 8995-A can now ask their own questions.

3. **The description promises more than the person sees.** "Gets a specific CPA warning" sounds like a stop. The line is blank with a named reason, and `readyToFile` stays true. Only Form 540's reason reaches the hand-off summary, not that of 540NR or 540 2EZ.
   **Success:** one sentence above "Fork only" says so. Keep the engine format and 250 words. Write "stopped at lint (137)" and "the same Analyze a Return wait" in plain words.

**Not for this round:** `#1227` without backticks, so that it links. Item notes at line 60 of `8958/QUESTIONS.md` are out of date: fix them here or in 63b.

**Before the marker line goes in:** bring the self-review and its receipt up to date, as "The pull request" in [QUEUE.md](../QUEUE.md) says.
