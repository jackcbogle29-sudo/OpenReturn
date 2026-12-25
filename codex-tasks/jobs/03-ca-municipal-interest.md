# Job 03: California tax on other states' bond interest

**Marker line:** `Queue job: 03`. **Branch:** `codex-job-03`. **Waits for:** nothing.

**Owns:** `engine/src/state/ca/schedule-ca` and `schedule-ca-540nr`; Cade's `ingestShared.ts` and `ingest1099Forms.ts`; in the brokerage skill, only the text on tax-exempt interest.

## Goal

California taxes interest from other states' bonds, and tax-exempt dividends from a fund that holds less than half its assets in California and U.S. bonds. No form says how much that is, and on the maintainer's `main` nothing asks, so California tax can be too low with no warning. A fix is written on the branch `ca-other-states-municipal-interest` (`1b38e5a5`). Find out whether it is right, finish it, and make it ready for the maintainer.

## Success

- A California return with tax-exempt interest on Form 1040 line 2a waits for one answer: how much of it California taxes. 0 is an answer. Full-year residents, part-year residents and nonresidents alike.
- When a form that changes this interest arrives, changes or leaves, the old answer goes back and is asked again. An unchanged form read twice keeps it.
- Cade's question can be answered by a person who has only the statement in hand, with the 50% rule for funds.
- Nobody outside California, and nobody without tax-exempt interest, sees a new question.
- By hand: a full-year couple with 450,000 of wages and 20,000 in Form 1099-INT box 8, all from New York bonds. The author's figure is 1,860 more California tax than `main` gives. Work it out yourself.

## Where to look

`engine/src/state/ca/schedule-ca/statedAdjustments.ts` and the forms that read it; Cade's `ingestShared.ts`, `ingest1099Forms.ts` and the brokerage skill. Texts: Schedule CA instructions, line 2; FTB Publication 1001; R&TC 17133 and 17145.

## Start and limits

Start `codex-job-03` from `ca-other-states-municipal-interest`, bring in the maintainer's current `main`, and use that merge, before your own changes, as `codex-base-03`. The author's branch itself stays as it is.

Exception to "hands off": the branch already changes `engine/src/index.ts`, `state/ca/3526/income.ts` and `state/ca/540-2ez/qualification.ts`, which pull request #4 changes too. Keep what is there. Change them further only where the job fails without it, and name each such change in the pull request.

## Known

**Confirmed:** the branch merges with `main` at `d8d60ed3` without a conflict. It has 5 commits and touches 26 files.

**Said by the author:** 361 of 361 sample returns pass; no expected value moved; only the made-up `annoura` needed the new answer. Not run: filled PDFs, the full engine suites, a real model.

**Left out on purpose, as notes and not work:** a fund's ordinary dividends from U.S. Treasury bonds, which California does not tax, are not asked about. A child's interest on FTB 3803 without an answer still reads as 0.
**Guess:** a form removed in the desktop app after the answer may leave the answer standing.
