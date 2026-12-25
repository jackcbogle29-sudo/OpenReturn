# Job 04: sales that the return leaves out

**Marker line:** `Queue job: 04`. **Branch:** `codex-job-04`. **Waits for:** nothing.

**Owns:** `engine/src/federal/schedule-d/resolveInfo.ts`, `federal/8949/resolveInfo.ts`; `desktop/src/core/documentAnalysis.ts`, `documentShelf.ts` and `oneToolCall.ts`, for the 1099-B only.

## Goal

A sale that a person gave the app is on the return, or the return says that it isn't. Two ways to lose one, both silent:

1. **An old "Schedule D does not file" beats a sale added later.** `resolveMustFile` in `engine/src/resolverInputs.ts` lets the recorded decision win over every sign that the form is needed. On a sample return a 29,000 gain left it ready to file with the refund unchanged.
2. **Sales past the 20th.** The Documents page reads a 1099-B with one call of `ingest-1099-b`. Its text allows at most 20 sales a call and says to call again for more; the page never does.

## Success

- With a recorded "no" and a sale that arrives later, the sale counts, or the return waits for a person to settle it. It never reads as ready with the sale left out. Form 8949 too.
- The same recorded "no" with no sale works as today. Say in the pull request which other forms have the same weakness, and don't change them.
- A 1099-B with 21, 45 and 200 sales, one account and two: every sale is recorded once, or the document says how many it could not read and the return waits. No sale twice when the file is read again.
- A reading cut off by the model's output limit is seen as cut off, not as complete.

## Start and limits

Start from `keep-every-sale` (`33a73f1a`, waiting with the maintainer) with his current `main` merged in; that merge is `codex-base-04`. It rewrote how sales are recorded and names point 1 as a known limit.

Exception to "hands off": pull request #5 adds four small guards to `documentAnalysis.ts` (`stopIfReadHere`). Keep your change there small and away from them, or put it in `oneToolCall.ts` or a new file. #4 changes `documentShelf.ts`: the same.

## Known

**Confirmed by reading:** the order in `resolveMustFile`; the page's prompt says "Call ... once"; the call's output limit is 8,192 tokens, and the code's own comment puts 20 sales at about 4,300. **Seen in the app:** point 1. **Not run:** point 2, so show it first with a made-up statement and a stand-in for the model. If it is wrong, say so and leave it.
