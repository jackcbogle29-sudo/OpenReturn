# Pull request #4, Schedule K-1: round 1

Reviewed at `0e36245e9`, branch `codex-finish-schedule-k1`. Push the fix to that branch.

**Close with:** `Review answered: pr-4 round 1`

E1 to E5, E10 to E13 and E19 to E22 were run again with the task file's inputs, by probes that aren't yours. Each ends in the right amount, a question that the return waits for, or a stop with a true reason. The amounts of the four ordinary households are right to the dollar, federal and California, worked again by hand.

Three things are left. The first is a wrong amount.

1. **A California section 1231 amount of an investor escapes the passive limit.** The base is `bethamin` without its K-1s (wages 330,000). An investor's partnership has 200 of interest in box 5, `materiallyParticipated: false`, and basis 500,000.
   - **A loss:** `californiaSection1231Gain: -5000`. California AGI is 325,200, nothing is pending, and FTB 3801 doesn't file. The loss is passive and there is no passive income, so it is 330,200, or a named stop. At `916bcada6` this was a named stop, so it is new. The same comes out for an S corporation, and with box 10 printed as 0. With anything in box 1, it stops as it should. For an owner who works there, it stops too.
   - **A gain:** `californiaSection1231Gain: 5000`, and a second investor K-1 with -5,000 in box 1. California AGI is 335,200. The gain is passive income that frees the other loss, so it is 330,200, or a named stop. This one was there before.

   The cause of both: `californiaAmountsOf` in `californiaView.ts` decides `passive` from the federal items and column (c), before California's own gains are added.
   **Success:** both cases end in 330,200 or in a stop that names the K-1 and the amount. The owner who works there, and E13, stay as they are. One test goes through each California-only amount (section 1231 and capital, gain and loss, partnership and S corporation, investor and working owner), so that no other one skips the limit.

2. **In the desktop app, deleting a row brings an old answer back.** `filingStore.ts` compares only the K-1s before and after a delete.
   - One K-1 is on file and Form 592-B is answered as 5,250. A second K-1 is read, which takes the answer back, as it should. The second K-1 is corrected in the ledger, and then its document is removed. The corrected K-1 stays on the return, and 5,250 counts again.
   - An amended K-1 takes back a credit of 8,000. The emptied row is deleted by hand in the ledger, and the 8,000 counts again.

   **Success:** an answer that a changed K-1 took back stays taken back, whichever row is deleted, until it is answered again.

3. **E11 stops where the total is known.** A limited partner has box 1 of 3,000, box 2 of 500, and a California carried loss of 5,000. Everything is passive, so the split can't change the total, and California AGI is 330,000. Now it is a named stop.
   **Success:** 330,000 when every part of the K-1 is passive. It still stops when a part isn't, or when FTB 3801 has to show the split.

**From the queue: keeping `filingStore.ts` apart from #20 and #5.** #20 now has the same method, `removeFacts`, on `codex-job-16`. Somebody will join the two into one method with two rules, so make that easy:

- Keep the method's name, its three ways to be called, and the calls to it from `DocumentShelf` and `deleteFact` as they are.
- Put what point 2 needs in `takeBackK1Answers` or in `engine/src/k1Questions`, not in the body of `removeFacts`. The joined method then calls each rule once with the same `before` and `after`. If your rule needs more than those two lists, pass it in as one more argument.
- #20 goes through every tax year of the deleted rows. Here a return keeps one year only. Take #20's loop over the years.
- #5 changes other parts of the file: the list of returns, the owner's address and the prior-year runs. Leave those alone.
- Don't merge either branch in, and don't push to them.
