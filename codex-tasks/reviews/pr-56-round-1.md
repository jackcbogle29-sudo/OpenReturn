# Pull request #56, Cade guides a full-year Texan: round 1

Reviewed at `76710ce39`, branch `codex-job-61`. Push the fix to that branch.

**Close with:** `Review answered: pr-56 round 1`

What holds: both prompts are as before except your listed edits. A yes, a no, a rental after a no and the corrections give the right state in the app's store, also with job 62. The deductions change is right. Points 1 to 5 are words, almost all in `texasResident.ts`.

1. **"Not sure" can leave the return ready.** The skill records nothing, so the return stays open only when nothing older is on file. Ready, with totals, documents and "Ready for review" on Home, in three cases:
   - `falendre` with an old Form 540 no;
   - an earlier California "no" that they now doubt;
   - `haviar` (540 yes) corrected to Texas. The skill's last sentence records 540 `false`, and that closes the return with the California question unanswered.

   **Success:** after "not sure", `get-case-state` says not ready in all three and on a fresh return, tested in the store. Both work in the engine today: 540 left open until the California answer is recorded, and `true` "for review", as for a record that contradicts a no.

2. **A married head of household in Texas. Silent, new for these people.** W-2 $60,000, withheld $6,000: ready, tax $4,025, refund $1,975. With a spouse's $120,000 and $15,000, half is $90,000 and $10,500: tax $7,778, refund $2,722. 26 CFR 1.66-1(a) covers married people who don't file jointly, not only separate filers. The stop names only separate filers. So do the months before a 2025 divorce (Pub. 555).
   **Success:** until job 63 asks in the engine, a head of household who was married in 2025, and a single filer whose marriage ended in 2025, stop like a separate filer.

3. **A blind Texan.** The question names Form 540 as its use and says that the federal deduction "is not supported yet". The skill says to skip Form 540 questions. `identity.blind` is never on the pending list. Single, $60,000: tax $5,075, right is $4,835.
   **Success:** a Texan is asked, and hears that it counts on the federal return. A Californian's words stay. The text above "Fork only" names the false sentence, and says that separate filers stop.

4. **A K-1.** California taxes a nonresident's share of partnership, S corporation and trust income from there (FTB Pub. 1100, section L). Neither the question nor the list of records names it. `ingest-schedule-k1` keeps no address, so a no is never contradicted.
   **Success:** the one question and the list name it.

5. **Needless stops.** "A California tax payment" also fits 2024 tax paid in April 2025 by someone who moved in 2024. Interest, dividends and stock sales are not California income for a nonresident (R&TC 17952), and the "don't count" list leaves them out.
   **Success:** only payments for 2025 count, and the list names them.

6. **Small.** In `lifeQuestionsFor` the `form-540` half of `filesCa` can never be true for a nonresident.

**Before the marker line goes in:** bring the self-review and its receipt up to date, as "The pull request" in [QUEUE.md](../QUEUE.md) says. This branch stays on job 60 at `d2b9cb414`: the round on #54 changes words and one list, so don't merge it in here.
