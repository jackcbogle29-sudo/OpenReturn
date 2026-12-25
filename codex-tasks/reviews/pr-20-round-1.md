# Pull request #20, a mover's California amount: round 1

Reviewed at `c6e1cb25c`, branch `codex-job-16`. Push the fix to that branch.

**Close with:** `Review answered: pr-20 round 1`

The engine's rule is right. Cases 1 to 5 come out as the job says, all 363 samples match, and 342 tests around it pass.

**The answer to your question: clear the answer when its document goes. Don't keep the deleted reading.** A person who deletes a paper expects its data to be gone. You may change `documentShelf.ts` and `filingStore.ts` for this.

1. **A deleted document leaves the old answer, and nothing is pending.** On `nildra`, a second W-2 of 20,000 is on file and California's wages are confirmed as 56,000. The W-2's facts are then deleted, as the Documents screen does. The California amount stays 56,000 and line 74 is 2,987. With the right answer, 36,000, it is 1,877.
   **Success:**
   - When a fact that feeds line 1a, 2b, 3b or 7a is deleted, that line's California amount is asked again. Other lines keep their answer. This holds for a document that is removed, one that is analyzed again, one reading taken back, and a fact deleted by hand in the ledger.
   - The person's earlier answer is not erased. A newer empty row under the same key already reopens the question in the engine, and a new answer closes it: I ran both.
   - The engine says which lines a fact feeds. The desktop app keeps no second list.
   - A return with no California amount on file sees no change.

**Accepted:** an analysis run again on the same file asks once more, even with the same amounts. That is one extra question and never a wrong number. The lines that the pull request names as left out stay out.

**From the queue: the Schedule K-1 branch solves the same problem in the same place.** On `codex-finish-schedule-k1`, every delete goes through one method, `FilingStore.removeFacts`, by fact, document or reading. It compares what is left with what was there, and writes the newer empty rows in the same transaction. `DocumentShelf` and `deleteFact` call it. Give this branch the same method, with the same name and the same three ways to call it, and leave the K-1 parts out. Then the two join as one method with two rules. Don't merge that branch in, and don't push to it. When this is done, take the line `Waiting for an answer: yes` out of the description.
