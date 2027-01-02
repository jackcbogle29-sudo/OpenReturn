# Texas and the split by state: paused on January 1, 2027

The maintainer paused this work, issue #1227 included. On January 1, in #1234, came the newer word: hold Texas implementation pull requests for another couple of days, until a Texas corpus is in place. The two findings documents, #1234 and #1236, are merged, and that doesn't lift the hold. **Nothing here is to be worked on, rebased, merged or closed.** All branches and drafts stay. It starts again only when `QUEUE.md` says so.

| Piece | Pull request | Head | Where it stands |
| --- | --- | --- | --- |
| 42 Texas law in the library | #46 | `5bcd54032` | Reviewed, fit. After 43 |
| 43 Choose the states in the Reference Library | #47 | `2aa849aa6` | Reviewed, fit |
| 48 Import test for one state's code | #52 | `60e415cb1` | Reviewed, fit |
| 49 One profile for each state | #53 | `83985b948` | Reviewed, fit. After 48 |
| 60 Engine: one question on California income | #54 | `714da44d0` | Reviewed, fit, and held in the live test |
| 61 Cade guides a full-year Texan | #56 | `45fa852be` | Round 2 is handed in, **not reviewed** |
| 62 App: no California labels | #55 | `491e5bab4` | Reviewed, fit, and held in the live test. After 60 and 61 |
| 61b California's rules in a skill | #58 | `e6bef2968` | Reviewed, fit. Has to take in round 2 of #56, then the live test |
| 63a Three lines that ignore a split | #57 | `9fea707bd` | Reviewed, fit. Goes after #61 (job 67), with the small merge in [job 63](jobs/63-shared-income.md) |
| 63b The question about shared income | #62 | `228af7797` | **Draft, saved, not reviewed.** Its description says what ran and the next three steps |
| 63c, 63d | none | | Designed, not started |
| 64 Live Texas test | #59 | `97934b4c6` | Done and reviewed |
| 65 Live California test, and four Texas rows | none | | Designed, not started. Needs a person to type a key |

**Shared income waits for one thing more:** 63a (#57) and 63b (#62) also wait until #1273, the investment tax fix (#61 here), is merged.

**When it starts again, in this order:**

1. Read what the maintainer's cleanup and the Texas corpus changed, and check each design against the new `main`. Names and places will have moved.
2. Review round 2 of #56 at `45fa852be`.
3. #58 takes it in: [reviews/pr-58-take-in-56.md](reviews/pr-58-take-in-56.md).
4. [Job 65](jobs/65-california-real-conversation.md), the live test, with the heads of then.
5. Finish 63b, then 63c, then 63d.

**Not part of the pause:** job 67 (#61), job 66 (#60) and jobs 44 to 47 (#48 to #51). They are not Texas work.
