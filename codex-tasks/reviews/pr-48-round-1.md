# Pull request #48, education credit for students on the return: round 1

Reviewed at `bd0633cdf`, branch `education-credit-for-students-on-the-return`. Push the fix to that branch. This answers the question under "Fork only".

**Close with:** `Review answered: pr-48 round 1`

Both of the maintainer's points hold, and so does everything else in the first review. Your question is right, and the answer is your first choice: a yes needs the whole number.

1. **A masked yes can give the credit under another person's number, in silence.** The sample `lini`: Dara's answer holds `studentSsn` `XXX-XX-8873`, as her Form 1098-T prints it, and Mira's number is changed to 400-01-8873. With both on the return it asks. Take Dara off the return: ready, no question, line 29 of $1,000 and Schedule 3 line 3 of $1,500, "Dara Thornbury" with 400-01-8873. With the whole number in her answer, the same return asks and gives no credit. Main gives the credit too, but leaves line 21 blank.

   Two people with the same last four digits are rare. But the maintainer's review is about just this kind of match. Nothing in the skill asks for the whole number either: "The student's answers" in `cade/src/skills/form1098T.ts` names `studentSsn` and no more, and what Cade sees on the statement is the masked one. Form 8863 line 21 takes the number "as shown on page 1 of your tax return".

   **Success:**
   - A yes counts only with the whole number of a person on the return. A masked one asks, and the skill says to record the number from page 1 and to leave the statement as printed.
   - The case above asks, before and after Dara leaves.
   - A masked number on the **statement** works as now, and so do the no answers, the confirmed mismatches and the three-record cases.
   - No sample return changes a line or a question, or the description names the one that does.

2. **The description.** Take out "a masked answer can still put the wrong number on the form" and "One high-risk student identification issue remains" once that is so. The rest of the part above "Fork only" stays as it is.

**Before the marker line goes in:** run the self-review again on the new diff and bring its receipt up to date, as "The pull request" in [QUEUE.md](../QUEUE.md) says. Under "Fork only", take out the question and `Waiting for an answer: yes`.
