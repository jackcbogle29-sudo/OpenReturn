# Pull request #18, a second Form 1098: round 1

Reviewed at `f0b3b5e70`, branch `codex-job-12`. Push the fix to that branch.

**Close with:** `Review answered: pr-18 round 1`

Cases 1 to 4 come out right on Schedule A and Schedule CA. With one Form 1098, 72 returns with other balances, dates and points have the same lines and open questions as before. Two things around the form are left. Both work on the base. The numbers are from the sample `kari` with its mortgage taken off.

1. **A later answer about the interest is ignored without a word.** One Form 1098 is on file with 9,000. Then the person says that the interest was 9,500, and Cade records `mortgage.interest_form_1098` with `record-tax-facts`. Before, line 8a became 9,500. Now it stays 9,000 and nothing is pending. A recorded 0 is ignored the same way. So is a corrected balance: 700,000 after a box 2 of 900,000.
   **Success:** with one form on file, such an answer counts as it did before, or the tool refuses it and names the form's key to correct. With two forms the one number can't say which form it means, so it is refused or asked about. The numbers that the form tool itself writes under the old keys still count nothing twice.

2. **The comparison of itemized and standard loses the loan, and calls an open question one for the CPA.** `deductions/evaluate.ts` still reads the three old keys only.
   - One form, box 1 of 9,000, box 2 of 900,000, from 2020. Before: itemized 117,440 against 15,750. Now there is no comparison, because the balance in the form is not set to 0 for it.
   - One form with a blank box 2: the item no longer names the balance as missing. The old key is on file with an empty value.
   - Two forms, 9,000 and 7,000, both with 700,000, "same debt" not answered yet: no comparison, the item says "for the CPA" and names no question, and its "most it can be" is 9,000. The most is 16,000. Before the person has chosen to itemize, no other screen asks the question either.

   **Success:** with one form, the item and the comparison are as before. With two, the comparison counts the interest of both, and the item names what is still open: the balance, the points or the "same debt" answer. "For the CPA" stays for a loan that is over the limit for sure.
