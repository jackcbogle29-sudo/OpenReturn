# Job 33: no California form and no California question for a person who has nothing to do with California

**Closed. Replaced by [job 60](60-texas-engine.md).** What follows is kept as background.

**On hold.** Don't work on this until a new note says so. The maintainer keeps only the small fix here: a nonresident with **no** California income gets no California form and no California question. Noticing a rental, a K-1 or a sale moves to his issue #1235. The fix comes after the split by state.

**For whoever writes that note:** a nonresident **with** California income must never be finished without a word. The review of #38 showed how that happens: once the general question is gone, every sign that the code doesn't look for ends in "ready". So the small fix may not take a missing sign as proof. Where nobody has said that there is no California income, today's question stays.

**Marker line:** `Queue job: 33`. **Branch:** `codex-job-33`. **Waits for:** nothing.

**Owns:** `engine/src/state/ca/540nr/mustFile.ts`, its tests, and `engine/src/state/ca/540/QUESTIONS.md` if a choice has to be written down.

**Read first:** [docs/texas.md](https://github.com/jackcbogle29-sudo/openreturn/blob/texas-findings/docs/texas.md) on the branch `texas-findings`: "What OpenReturn does with a Texan today" and "California income of a Texan". It holds the rules and the sources. This is number 1 of its list.

**Corrected by** [the review note](../reviews/pr-38-round-1.md). Where the two differ, the note counts: it asks for more signs of California than this file, and it accepts that the sample `becerra` is now asked about Form 540NR.

## Goal

A person who lived outside California all year, with no California income, gets a federal return and nothing about California. It goes by the residency decision (`decisions.scope.ca_residency` = `non_resident`), never by the address. A nonresident who does have California income is still noticed, and in more cases than today.

## What success looks like

| Return, with the residency decision | Today | After |
| --- | --- | --- |
| `falendre` (Texas) with `must_file_ca_540` taken out, and no other California decision | Asks for `must_file_ca_540`, not ready | Ready, no California form, no question. The federal lines don't change |
| The same with a rental in Fresno, CA | Asks for Form 540, the wrong form | Asks one question, `must_file_540nr`. It does not ask for Form 540 too |
| `falendre` as it is, `must_file_ca_540` answered no, with a rental in Fresno | **Ready, and says nothing.** The answer about Form 540 hides the rental | Asks `must_file_540nr` |
| A nonresident with a K-1 or a sale of land that is from California | Not noticed | Asks `must_file_540nr` |
| Residency not decided yet | Asks | As today |
| Full-year and part-year Californians | | Exactly as today: the same forms, lines and questions |

- **When a record doesn't say where.** A rental has an address with a state. A sale of real estate has only a free text, and a K-1 has no field for a place that I found. Never guess the state from free text. If nobody has answered either California decision, ask `must_file_540nr` once for the return. If `must_file_ca_540` is already answered no and the record says nothing about California, leave the return as it is.
- An answer to `must_file_540nr` settles it, either way.
- Every sample return comes out as before. 238 of them carry the decision `non_resident`.

**Enough:** the table. The California share of the income, Form 540NR's own lines and a list of source rules for every kind of income stay out.

## Start

The maintainer's `main`, `ab6820b9b` or newer. The maintainer's open pull request #1221 changes `540nr/mustFile.ts` too. Keep the change small and beside it, and name it in the pull request.

## Known

**Confirmed by running** at `f93a302f3`, whose engine is the same: the "today" of the first three rows. **Confirmed by reading:** `form540MustFile` asks whenever Form 540NR doesn't file, whatever the residency. **A guess:** that no other California form asks a nonresident something of its own. Look for it.
