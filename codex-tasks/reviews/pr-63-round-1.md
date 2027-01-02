# Pull request #63, a partner's self-employment tax and QBI: round 1

Reviewed at `6000dd7a8`, branch `codex-job-68`. Push the fix to that branch.

**Close with:** `Review answered: pr-63 round 1`

The arithmetic is right. The job's table matches a hand calculation, 2,327 random returns change only where they should, and `codex-job-67` joins cleanly. What is left is the record of the choice and one small stop.

1. **`qbi-3` states the choice as if it were the rule.** The maintainer sent `qbi-2` back for this.
   - "The rule allocates by business, as in qbi-2, even when a receipt is outside QBI." The regulation doesn't say the last part, and `qbi-2` rests on an IRS answer about its own case (Q39). There is none here.
   - Nothing says that every text is silent on the tax caused by guaranteed payments.
   - Text B leaves out the strongest texts against us. 26 CFR 1.199A-3(b)(2)(ii)(I): a guaranteed payment for services is "not taken into account" as a qualified item. The first sentence of (b)(1)(vi): deductions count only "to the extent that the requirements of section 199A and this section are otherwise satisfied".
   - Text A leaves out the best text for us, also in (b)(1)(vi): "to the extent that the individual's gross income from the trade or business is taken into account in calculating the allowable deduction".

   **Success:** the row quotes both sides, says that no text settles it and calls the choice our reading. The last column says "silent" for section 199A, and that section 164(f)(2) doesn't say which income the deduction follows. The code comment and the pull request agree with it. If Q35 is named, it says that it is not law.

2. **The dollars in `qbi-3` can't be reproduced.** "$2,287 instead of $2,400" needs $60,000 of wages. With none it is $737 both ways. The $150,000 example leaves out the other result.
   **Success:** both places say: single, $60,000 of wages, $2,287 or $2,400, tax $22 higher. Single, no wages, $150,000 guaranteed, $5,000 QBI: no deduction and a $5,597 loss carried forward, or a $1,000 deduction and no carryforward, tax $240 higher this year.

3. **A printed 0 counts as not printed.** $60,000 of wages, one K-1 with code A $50,000 and code C $90,000, a second with a code A loss of $4,000 and code C 0 (no sales yet). Line 13a and the tax go blank because the K-1 "prints no gross income", which is false, and recording the 0 again changes nothing. `main` gave $9,200, too high.
   **Success:** a printed B or C of 0 is a gross income of 0. The first K-1 carries all $3,250 and line 13a is $8,550. A K-1 with no B or C stays the named gap.

**From the queue, for point 3, read and not run:** the 0 seems to get lost in `engine/src/federal/schedule-se/partnerships.ts`, where each K-1's gross income is read. The optional methods of Schedule SE read the same figure, so check that they stay right.

**Before the marker line goes in:** bring the self-review and its receipt up to date, as "The pull request" in [QUEUE.md](../QUEUE.md) says.
