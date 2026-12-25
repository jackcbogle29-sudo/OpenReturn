# Job 16: a mover's California amount that a later document makes wrong

**Marker line:** `Queue job: 16`. **Branch:** `codex-job-16`. **Waits for:** 08, which is reviewed and fit. It is the last job in line.

**Owns:** `engine/src/state/ca/schedule-ca-540nr/resolveInfo.ts` and what it needs beside it. Job 03 changed the same file for line 2b, and job 06 changed it too: keep your change there easy to merge.

## Goal

On Form 540NR the person says how much of each kind of income is California's. A document that comes in later isn't in that amount, and nothing asks again. The return says ready with too little tax.

## Success

| # | Case (2025), on the sample `nildra` | Right result |
| --- | --- | --- |
| 1 | California's wages are stated as 36,000. A second W-2 of 20,000, earned in California, comes in after that | The wages question is asked again. Today Form 540NR line 74 is 2,067. With the right answer, 56,000, it is 3,291 |
| 2 | One stock sale with a gain of 9,000, stated as 9,000. A second sale with a gain of 20,000 comes in after that | Line 7a is asked again. On a return with wages and these sales only, line 74 is 2,851 today and 4,118 with the right answer, 29,000 |
| 3 | A document is corrected or taken back after the answer | Asked again when its amount for that line changed |
| 4 | The same document is read again with the same amounts, or a box changes that the line doesn't use | Nothing is asked |
| 5 | The answer comes after the last document | As today |
| 6 | A property sale after the answer | As job 08 leaves it |

**Enough:** wages, interest, dividends and capital gains. For any other line, either the same rule or a sentence in the pull request that names it.

## Direction, not a plan

One rule for all lines: an answer counts when nothing that feeds its line has changed since. Job 08 has this for property sales only (`saleAfterAllocation`). Widen that one, and don't add a second. Facts arrive newest first, with earlier values of the same key behind them, so the engine can compare what the line held when the answer came with what it holds now.

## Start and limits

Start from the head of `codex-job-08` (`b7ff7651a`), because `saleAfterAllocation` is only there. Push that commit as `codex-base-16`. `540nr/bindings.ts` is on the hands-off list, so leave it.

## Traps

- The Documents screen writes a form's row again when it reads the same paper twice. A newer date alone is not a change.
- Every sample return states these amounts, and their rows can share one date. None may ask again.

## Known

**Confirmed by running, on `main` at `d8d60ed3`:** both amounts in cases 1 and 2, with nothing pending. Case 2 is the same on all twelve finished pull requests joined. **Not run:** interest and dividends that were stated before. A first Form 1099-INT after the answers is asked about, because its line had no answer.
