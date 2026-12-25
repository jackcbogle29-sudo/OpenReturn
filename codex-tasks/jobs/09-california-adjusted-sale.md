# Job 09: California returns that stop at an adjusted sale

**Marker line:** `Queue job: 09`. **Branch:** `codex-job-09`. **Waits for:** 08, which changes the same files.

**Owns:** `engine/src/state/ca/schedule-d-ca` and `schedule-d-540nr`, for sales of stock.

## Goal

A person who moved to California and sold stock with a wash sale, or stock from an employer with a corrected basis, gets a finished California return. Today one wash sale of 123 empties 119 lines of it.

## Success

- A sale whose federal Form 8949 column (g) holds an adjustment enters Schedule D (540 and 540NR) with California's own basis and gain. Work out from the text how each adjustment enters column (c), and record the choice in a `DECISIONS.md` if two texts differ.
- By hand: a wash sale for a part-year resident; one for a full-year resident whose California basis of another sale differs; a corrected basis (code B).
- An adjustment you can't place from the text keeps its named stop, and the reason names the kind.
- A California return without an adjusted sale does not change.

## Where to look

`schedule-d-ca/lines.ts` (`ADJUSTED_SALE_GAP`) and `mustFile.ts`; `federal/schedule-d/QUESTIONS.md` item 12. Texts: the Schedule D (540) and (540NR) instructions, line 1; FTB Publication 1001 on capital gains; R&TC 18031.

## Start and limits

Start from the maintainer's current `main`. A sold home is job 08's: leave it out, and say how the two fit together. Don't start if 08 is still a draft.

## Known

**Confirmed by reading:** on `main` every sale with a column (g) amount is a gap. **Said by a tester:** the 119 lines.
