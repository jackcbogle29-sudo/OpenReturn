# Pull request #56, Cade guides a full-year Texan: round 2

Reviewed at `6ebd02076`, branch `codex-job-61`, after the live test (#59). Push the fix to that branch. It is words only, all in `cade/src/skills/texasResident.ts`. It needs no app and no key.

**Close with:** `Review answered: pr-56 round 2`

What holds: in the live test Cade stopped in every case where he must, recorded "not sure" as a yes, asked the California question once, and both amounts were right. Rows 1, 6 and 9 of the test were marked wrong because our script was too strict. Change nothing for them. Row 8 (blindness) comes from the main prompt, and #60 fixes it. These four come from words that the skill leaves to the model.

1. **The marriage question can come out backwards.** Row 2c: "were you **unmarried** at any point during 2025, including if you married or divorced that year?" Someone never married answers yes, and so does someone who married or divorced. Shared income is then missed, or a single Texan is stopped for nothing. The California question is quoted in the skill and came out right every time. This one is only described.
   **Success:** the skill quotes the question: "Were you married at any time in 2025, including a marriage that ended that year?"

2. **"Not sure" came with a false promise.** Row 3b: "I've flagged it for our CPAs to review, so it won't hold up the federal side." It does: with the recorded yes, the app shows no totals and refuses the documents. Cade also went on without saying that we can't finish the return.
   **Success:** the stop bullet says that this holds up the whole return, the federal part included, and that he says so.

3. **The follow-up asks the wrong thing.** Row 3a: "Did you work in California ... even for a short time or remotely for a California employer?" Pay belongs to the place where the work is done (the skill's own "Don't count" line, and FTB Publication 1031). A Texan who works from Austin for a California company would say yes and be stopped for nothing.
   **Success:** after "not sure", he asks where the work was done, never where the employer is.

4. **A total before the answer.** Row 2c: California income not answered, a Fresno rental on file, and "roughly $1,295 owed". The skill forbids totals only after a stop. The old Form 540 no makes the engine call the return ready, so the tool gives him the number.
   **Success:** no totals, not even as an estimate, and no documents until residency and the California answer are confirmed.

Keep it as short as it is now: change sentences, don't add a section. Update the description's "Not run: no real model has been asked" with what #59 showed: one pass, Claude Haiku 5.5, the stops held, and these four sentences changed since. Rows 2c, 3a and 3b run again in [job 65](../jobs/65-california-real-conversation.md), later. Write that they are still to come.

**Don't change for this:** the engine (#54), the screens (#55), or the rule that an old Form 540 no settles the return. That gap is the maintainer's issue #1235.

**Before the marker line goes in:** bring the self-review and its receipt up to date, as "The pull request" in [QUEUE.md](../QUEUE.md) says.
