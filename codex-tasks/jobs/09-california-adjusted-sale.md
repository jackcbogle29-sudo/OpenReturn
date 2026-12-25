# Job 09: California returns that stop at an adjusted sale

**Marker line:** `Queue job: 09`. **Branch:** `codex-job-09`. **Waits for:** 08, which adds the row that this job reuses.

**Owns:** `engine/src/state/ca/schedule-d-ca` and `engine/src/state/ca/schedule-d-540nr`, for sales of stock.

## Goal

Someone who moved to or from California and sold stock with one wash sale, or employer stock with a corrected basis, gets no California total. A full-year Californian meets the same stop when any sale has another California cost. The federal gain is right and California follows it, so finish the return.

## Success

By hand first. Every sale is long-term stock of the made-up kind.

| # | Case (2025) | Right result |
| --- | --- | --- |
| 1 | Full-year resident. Sale A: 15,000, federal cost 6,000, California cost 7,000. Sale B: 5,000, cost 6,000, wash sale of 123 (code W) | California's gain: A 8,000, B a loss of 1,000 - 123 = 877, together **7,123**. Federal: 9,000 - 877 = 8,123. So 1,000 less in California |
| 2 | A part-year resident on Form 540NR with sale B | The return finishes. The loss is 877 on Schedule D (540NR) too |
| 3 | A corrected basis (code B, +100): the broker's 1099-B shows a cost 100 too high | California takes the corrected cost, unless the person gave another California cost |
| 4 | Sale B with a California cost of its own, 6,500 | Work out whether the 123 still holds. If the text does not say, a named stop |
| 5 | A sale with two codes, or a code you can't place | A named stop that names the code |
| 6 | No adjusted sale; a sold home, as job 08 leaves it | No change |

**Enough:** codes W and B, alone, on both schedules. Every other code may keep a stop that names it.

## How it fits together

Form 8949 holds the adjustment as `adjustmentCode` and `adjustmentAmount` on the trade. `schedule-d-ca/mustFile.ts` builds the California sales, and `line1Row` in `schedule-d-ca/lines.ts` turns each into a row. Any adjustment gives `ADJUSTED_SALE_GAP`. Form 540NR reads the same rows.

## Direction, not a plan

Schedule D (540) has a price, a cost, and a loss or gain, and no column for an adjustment. Job 08 answers that for a home with a row that prints the gain alone (`netRow`, decision `schedule-d-ca-1`). For stock you can also put the adjusted cost into column (c), whose text is "the cost or adjusted basis of the asset for California purposes". Choose one, with the text, and record it. My choice is column (c): the row then adds up for a reader (5,000 - 5,877 = -877). Decide by the kind of adjustment, in one table: does California follow it, and where does it go. That closes the class. An `if` for the wash sale alone does not.

## Start and limits

Start from job 08's branch with the maintainer's current `main` merged in, or from `main` once 08 is in it. Don't start while 08 is a draft. Job 06 changes `schedule-d-ca/mustFile.ts` as well, for employer stock: if it is open, keep your change there small and name it.

## Traps

- Schedule D (540) files only when a California amount differs. A wash sale alone must not make a full-year resident file it.
- The amount in column (g) is rounded on its own on Form 8949. Add up what is printed.
- A code B sale can have a stated California cost. The federal correction must not be added to it twice.

## Known

**Confirmed by running, on `main` at `d8d60ed3`:** case 1 leaves 29 California lines blank that had a value, with Form 540 lines 17 and 64 among them, and the return says ready. Sale B alone, with no California cost on A, finishes. On the part-year sample `nildra`, a wash sale of 123 or a code B of 100 leaves 44 lines blank, Form 540NR line 74 among them. The federal line 7a is right each time (8,123 in case 1).

**Confirmed by reading:** the instructions for Schedule D (540) and (540NR) don't mention wash sales or Form 8949's column (g).

**Said by others:** 119 blank lines on another return. The number depends on the return.

**Read in an old print only (2005):** R&TC 18031 takes over the federal rules on gain and loss "except as otherwise provided", and none of the sections after it names wash sales (section 1091). Check today's text first, because the job rests on it.
