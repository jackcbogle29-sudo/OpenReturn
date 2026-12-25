# Pull request #10, sales left out: round 1

Reviewed at `bf9ee9f80`, branch `codex-job-04`. Push the fix to that branch.

**Close with:** `Review answered: pr-10 round 1`

Cases 1 to 8 of the job pass as written, and a loss carried from last year now counts. Four points are left, all confirmed by running the code.

1. **An old "no" still hides a business gain. Silent.** `form4797Fallback` in `engine/src/federal/schedule-d/resolveInfo.ts` lists the keys of business property sales only. When the Form 4797 gain comes from an installment sale or a like-kind exchange, the list is empty, and `factsOverrideNo` lets the "no" win. With "no" on Schedule D, the sample `bain` pays 11,827 instead of 47,289, and `dobraine` 12,135 instead of 13,335. Line 7a is blank and nothing is pending. The other 49 samples that file Schedule D or Form 8949 do not move.
   **Success:** both samples keep their tax. A test records "no" on both forms for every sample that files either one, and no line moves. A signal from a fact can't lose its force because its key list is empty.
2. **Sales already on the return can count twice. Silent.** `desktop/src/core/read1099B.ts` sends `additionalLots: index > 0`, which turns off the check against other accounts for the second account and every later one. Record the second account's 5 sales in the chat first, under `example-broker`. Then read and use a statement with two accounts of 5 sales each. The return has 15 sales and proceeds of 2,545 instead of 1,530, and no reading fails. The first account is checked and refused, as it should be.
   **Success:** sales that were on the return before this file, in any account, never count again without a word. Two accounts of one file with identical sales still both count.
3. **A right statement is refused when a later page prints the account another way.** The check compares the text of the account number and of the payer's TIN. `XXXX-1001` after `TEST-1001`, or `000000002` after `00-0000002`, refuses all 45 sales. Brokers often mask the number on later pages.
   **Success:** both of these pass. Another account or another payer is still refused.
4. **One of the maintainer's tests now fails, so his checks will not go green.** `engine/tests/unit/state/ca/540/lawAuditAmt.test.ts`, "asks nothing for a sale outside both windows, or with no payment this year". It passes on `d8d60ed3` and fails on your branch. The sample `alex` records "no" on Schedule D. With an installment sale the schedule now files, rightly, so `decisions.scope.must_file_8997` is asked.
   **Success:** the test answers that question and keeps what it checks. Run every engine unit test, not a selection, because other tests may start from a sample with an old "no".
