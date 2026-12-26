# Job 23: try #1226 in the desktop app, whole dollars on Schedule A

**Marker line:** `Queue job: 23`. **Branch:** `codex-job-23`. **Waits for:** nothing. Job 17 ran the app on the Windows computer: take this one there.

**Tries:** the maintainer's pull request #1226. The same branch is on this fork: `schedule-a-whole-dollars-per-line` at `f5c7606aa`.

**Read first:** [try-in-the-app.md](try-in-the-app.md). It holds the rules, and where the result goes.

## The return

The sample `jisao`, with property taxes of $8,400.45 and $120.45, state estimated payments of $100.30 and a balance of $50.30 paid for last year. `engine/tests/unit/federal/schedule-a/wholeDollars.test.ts` holds the facts.

## What the window should show

| | Before, on `main` | After, on the branch |
| --- | --- | --- |
| Schedule A line 5a | 13,966.60 | 13,967 |
| Line 5b | 8,400.45 | 8,400 |
| Line 5c | 120.45 | 120 |
| Line 17 | 45,358.50 | 45,358 |
| Form 1040 line 15 | 127,691.50 | 127,692 |

The summary rounds what it shows, so look at the line values and at the filled PDF of Schedule A. Do its lines add up as a person would add them?


**Confirmed:** the engine gives these amounts at both commits, run on Dec 26. **Not run:** the app.
