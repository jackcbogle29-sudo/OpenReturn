# Pull request #11, college savings withdrawals: round 1

Reviewed at `e4443f039`, branch `codex-job-05`. Push the fix to that branch.

**Close with:** `Review answered: pr-11 round 1`

Cases 1 to 7 come out right, and so does everything else that I tried but one thing. Confirmed by running the code on the `eira` family.

1. **Two answers about one student can contradict each other. Silent.** The student's Form 8863 answers hold the tax-free aid of each term, and the 1099-Q answers hold it again as `taxFreeAssistance`. Nobody compares them. With 8,000 of aid in the credit's answers and 0 in the plan's, line 8z is 1,500 and Form 1040 line 24 is 13,638. With 8,000 in both they are 3,500 and 14,278. California is 2,000 of income and 50 of additional tax short too. Nothing is pending. The same scholarship lowers the costs in one place and not in the other, which is the class that the job set out to close. Tuition works the same way in the other direction: 10,000 in the credit's answers and 0 in the plan's taxes 4,500 instead of 2,000.
   **Success:** when the plan's answers show less aid, or less tuition, than the same student's credit answers on this return, the return asks about that student and names both amounts. More aid or more tuition than the credit's answers stays allowed, and so does a student with no credit here. Matching answers give the same amounts as now.
