# Pull request #54, a nonresident is asked about California income: round 1

Reviewed at `d2b9cb414`, branch `codex-job-60`. Push the fix to that branch.

**Close with:** `Review answered: pr-54 round 1`

The rule holds. Every row of the job's table is right. All 362 samples are as before, also as residents, part-year residents and with no residency. The two functions need no change, and job 61 doesn't have to wait for this round. What is left is words and one list.

1. **The gap that stays is not named where the maintainer reads.** With Form 540 answered no and the new answer missing, a nonresident with a California rental, K-1, sale, business, estimated payment or Form 593 is ready with no question (`falendre` with a rental in Fresno). `main` does the same. It is not only "older returns" (`QUESTIONS.md`, item 3): Cade's table tells him to record that no for everyone who is not a full-year Californian (`cade.instructions.ts`, line 201), so it is the ordinary path until job 61. The description names it only under "Fork only", and its second sentence reads as if such a Texan is now always asked. The old item 3 said so; that sentence is gone. The same no also ends the new question: `haviar` corrected to nonresident shows both questions, and answering 540 no first makes the other disappear.
   **Success:** the part above "Fork only" and item 3 both say it: a Form 540 no on file still settles the return, a California rental, K-1 or sale included, until Cade records the new answer (next pull request) and the engine reads those records (#1235).

2. **"Regulation: None" is not right.** 18 CCR 17951-1 to 17951-5 say what counts as income from sources in California. `docs/california-law-sources.md` line 49 lists them. 17951-2: "Income from sources within this State includes income from real or tangible personal property located in this State".
   **Success:** the Regulation line names the section that carries the rule.

3. **The filed-return check says that the engine does not read the new answer.** `checkSupport` (`engine/scripts/compareFiled/support.ts`, the list at line 202) on `falendre`: `unknown_decision decisions.scope.has_ca_source_income`, "The engine does not read this decision."
   **Success:** no such line for the new key.

4. **Added later: two sentences that #56 makes false.** Item 3 of `540nr/QUESTIONS.md` at `a7c34521e` says "Cade currently records that no for nonresidents" and "Cade needs to record the source answer separately in the next change". #56 does that, so both are out of date on the day it is in.
   **Success:** item 3 is true before and after #56. For example: whoever records a Form 540 no has to record the source answer on its own, because the no alone hides the question. Leave out what Cade does today. The gap itself stays in the item, with #1235. The description of #54 may still name "the next pull request".

**While you are there, one sentence:** the comment on the new key says that a no covers the spouse's income. Say too that `non_resident` on a joint return means that both lived outside California all year. A Californian is taxed on all income, so for a mixed couple a no would settle nothing.

**For whoever joins this with fork #49 (job 45), not for this branch:** `taxExemptInterest.test.ts`, "neither an old allocation nor a removed form supplies California-source income", gives only the residency and expects false. With this rule it needs `decisions.scope.has_ca_source_income` = false in its decisions. With that line all 46 tests of the file pass. #49 goes first, so this pull request takes the line when it is brought up to the maintainer's `main`.

**Before the marker line goes in:** bring the self-review and its receipt up to date, as "The pull request" in [QUEUE.md](../QUEUE.md) says. Don't merge this round into `codex-job-61`: #56 is handed in, and it takes these words when it is brought up to the maintainer's `main`.
