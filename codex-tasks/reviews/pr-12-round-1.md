# Pull request #12, employee stock purchase shares: round 1

Reviewed at `7afbd2cba`, branch `codex-job-06`. Push the fix to that branch.

**Close with:** `Review answered: pr-12 round 1`

Cases 1 to 6 and 8 come out right, and so did 177 random returns. Case 7 has one gap. Confirmed by running the code on `leilwin`.

1. **A corrected W-2 goes unnoticed when the names don't match. Silent.** `wagesOf` in `engine/src/espp/w2Answer.ts` finds the W-2 by its key, then by employer number, and by name only when a number is missing. When nothing matches, the answer is tied to no W-2 at all. That is common: the parent company signs Form 3922 and a subsidiary or a payroll company signs the W-2.
   - The W-2 has another number and another key. Box 1 is 185,800 and the answer is 5,800. A corrected W-2 then takes the 5,800 out: box 1 is 180,000. Nothing is asked, line 8k stays 2,250, and Form 1040 line 24 is 33,802 instead of 35,194.
   - The same happens when the W-2 has another number but the same name, when it has no number and prints the name in capitals, and when the W-2 comes in after the answer.
   - With two W-2s from the employer, only the one whose key matches counts. A correction of the other one goes unnoticed.

   **Success:** the answer is asked again when any W-2 that could hold this income is corrected, added or taken back. When none matches the employer on Form 3922, that is every W-2 on the return. All that match count, not only the one with the same key. The same W-2 read again, or a change in a box that the answer doesn't use, still asks nothing.
