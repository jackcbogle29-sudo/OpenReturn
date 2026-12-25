# Job 15: two forms from one company, cut for the maintainer

**Marker line:** `Queue job: 15`. **Branch:** `codex-job-15`. **Waits for:** nothing. It stands on pull request #10, which is reviewed and fit.

**Owns:** `recordDocument.ts`, `compareForms.ts`, `w2c.ts` and the tools that call them, in `cade/src/mastra/tools/ingest`; `engine/src/facts/kinds/section1256.ts` for point 4; `record1099B.ts`, `documentAnalysis.ts` and `documentShelf.ts` in `desktop/src/core`, and `desktop/src/ui/DocumentsView.tsx`. Two of those tools belong to other jobs: leave `ingest1098.ts` (job 12) and `ingestSsa1099.ts` (job 14) exactly as the document base has them.

## Goal

The document base goes to the maintainer as one pull request that stands behind the sales fixes. Today its branch, `docs-pr-base`, also holds the 1099-B sales work, 1,600 lines that are already in the maintainer's pull request #1202 and in fork pull request #10. Without them it is about 1,600 lines of code and 1,850 of tests.

## Success

1. The pull request shows the base's own changes and none of the sales work. The one exception: what the base adds to the sales files so that they can ask a question (`IngestQuestion`).
2. **An answer about repeated sales works.** A person presses "They are other sales in that account" or "It is another account" on the Documents screen: the sales are added. An `additionalLots` that an earlier version saved on the shelf still counts for nothing.
3. **A file with several accounts, one of them already on the return:** nothing of the file is added before the person answers.
4. **One futures statement read twice counts once.** Box 11 is 4,000. The second reading spells the broker's name another way and has the same payer number: 4,000, not 8,000.
5. The tests of pull request #10 and of the base both pass, and every sample return keeps its amounts.
6. The known limits in the description are complete (see "Known").

**Enough:** 1 to 6. Cut nothing else. The W-2c part stays: without it, a W-2c read as a whole W-2 would empty the boxes that it leaves blank.

## Start and limits

Start `codex-job-15` from the head of `codex-job-04` (`75dafc331`), not from the maintainer's `main`. It holds #1202, pull request #10 and his `main` at `d8d60ed3`. Push that same commit as `codex-base-15` and use it as the base of the pull request. Then merge `e854334aa` into `codex-job-15`: it is the document base, `docs-pr-base` with the same `main`.

**Exception to "hands off":** four files that this merge brings in are listed in `hands-off.txt`. In `documentAnalysis.ts` and `documentShelf.ts` you may change what this job needs, and only that. Keep the changes small, because pull requests #4 and #5 change them too. In `AGENTS.md` and `recordK1Holding.ts`, take the document base's version as it is and add nothing. No other listed file may change.

## Direction

Six code files conflict in the merge. In five of them the base's side is right: `brokerage1099.ts`, `ingest1099B.ts`, `ingestTrades.ts`, `recordedSales.ts` and its test. The sixth is `desktop/src/core/documentAnalysis.ts`: it needs both sides, and `record1099B.ts` needs the base's new arguments. For point 4, let the fact keep the payer's number, as every other payer's form does.

## Traps

- **`additionalLots` has two meanings.** Pull request #10 drops it from every reading. The base puts the person's answer in it. Drop it where a reading comes off the shelf (`readingsToUse`), and keep it when it is an answer.
- **Take a reading back first.** `withdraw` has to run before the accounts of a file are compared with the return. Else a reading that is asked about again meets its own sales.
- **Leave `docs-pr-base` and `e854334aa` as they are.** Pull requests #11 to #14 stand on them.

## Known

**Confirmed by running, on `e854334aa` alone:** 361 of 361 samples, 737 engine tests in the parts it changes, 628 of Cade, 134 of the desktop app. In 23 kinds of repeated forms on 27 document tools, none came out worse than on `main`. A second form with other amounts disappeared without a word on all 27 tools on `main`. Here it is asked about on all 27.

**Confirmed by running:** in point 4 two statements are on file today, each with 4,000. The cut described here was tried once, with point 4 fixed: type checks, 361 samples and 169 desktop tests pass, and 625 of 628 Cade tests. The other three are in `ingest1099BFutures.test.ts` and expect the futures fact without the payer's number.

**Limits that stay and belong in the description.** One form read twice still counts twice without a word:
- when the second reading has another id, another first amount and no account number. The present text names five forms, but this holds for every tool that takes an id, such as Forms 1099-INT, 1099-DIV, 1099-SA and 1098-T, and Schedule K-1;
- when both the payer's name and number differ;
- when one reading says that it is the taxpayer's and the other the spouse's, on a form that prints no person's number (SSA-1099, 1098-E, 1099-SA).

All three are the same on `main`.
