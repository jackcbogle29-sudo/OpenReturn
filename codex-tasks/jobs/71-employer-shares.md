# Job 71: shares from an employer are taxed twice when the broker prints a $0 basis

**Branch:** build on `codex-job-71` from `codex-base-71` (= `ba9e822a8`). **Marker line:** `Queue job: 71`. **Risk:** high, a silent wrong number. **Issue:** #1177. **Owns:** `lines.ts`, `partitionTrades.ts`, `DECISIONS.md` and `QUESTIONS.md` in `engine/src/federal/8949/`, `cade/src/skills/brokerage1099.ts`, tests, and the sample `merise`.

## Goal

The value of vested RSUs is in the W-2. The broker may not add it to box 1e, prints $0, and the same pay is taxed again as a gain. Nothing asks. A stock sale with a printed $0 must wait for the taxpayer's basis, as a blank box 1e does today.

## The shape

The engine asks, Cade explains. The question exists: `<trade key>.reported_basis`. Let a printed $0 raise it too, and let the answer fill Form 8949. The prototype is about 60 engine lines and one skill bullet: no new tool, key or table row.

The closed #1187 held the return with a 0 in the assumptions table. The doubled tax stayed on screen as a rough amount, sales already on file were never asked about, and an answer couldn't be taken back. Drop its tool and hold. Keep its wording, its two document generators and `merise`.

## What is right

Single, Texas, W-2 $262,000, shares sold for $21,000, $20,000 of it in the W-2. Line 24:

| Form 1099-B, $0 in box 1e | Right | `main` |
| --- | --- | --- |
| No answer yet | waits, no total | **ready, $64,441** |
| RSUs, box A: 20,000 stated | (e) 0, (f) B, (g) (20,000), **$56,779** | **$64,441**, answer ignored |
| The same, box B | (e) 20,000, (f) B, (g) 0, $56,779 | **$64,441** |
| Long term, box D or E | the same columns, $56,609 | **$60,369** |
| $0 is right, 0 stated | no code, $64,441 | the same |
| Two lots, one answered | waits | **ready** |
| Answer taken back (`null`), text, negative | waits | **ready** |
| A corrected form prints 20,000 | that basis, no code, $56,779 | the same, must stay |
| Bond or option, 1099-DA, code B printed | no question | the same, must stay |
| Another code (E, W) and a basis above 0 | stops, with the reason in (f) and (g) | **wrong in silence** |

The issue's $59,965 and $52,325 don't come out of these inputs or any sample. The error is about the same size ($7,662 against $7,640).

**Law:** `irs-1099b-inst-2025::sec::box-1e-cost-or-other-basis::b09` ("You cannot increase initial basis for income recognized upon ... the vesting"), `irs-8949-inst-2025::sec::part-ii::b31` and `b42` (code B), `b23` (options), section 83(a) and (f), Reg. 1.83-4. The same box 1e section says "Enter -0- in box 1e only if the securities sold actually had a basis of zero". They conflict: add decision 8949-4.

## Success

- The table, as tests that fail first, and one Cade test with the real tools: 1099-B in, not ready; basis recorded, ready. Also 25 sales in two calls, a statement read twice, the W-2 before and after.
- The skill asks **once for each company**: did you or your spouse get these shares from an employer? RSUs: each sale's adjusted cost basis from the broker's supplement, else the vesting record. Never an estimate. Options or a purchase plan: record nothing, a CPA must find it. Not sure: record nothing. A blank box 1e gets the same question.
- All samples keep every line and question.

## One pull request

The fix and its sample go together: the issue asks for the sample, and the maintainer's own example of a good pull request (#1199) has engine, Cade and sample in one. Engine format of `CONTRIBUTING.md`.

- **`merise`:** two lots that vest and sell in 2025, the sales as printed, plus the two stated amounts. Its PDFs come from its own `generate-docs.ts`.
- **One row in `desktop/evals/ingest/cases.ts`:** a person has to check it, so name it in the description. That eval scores only that $0 is read as 0, not that Cade asks.
- **Say in the description why the engine asks.** The issue says "The engine is not wrong", so the maintainer expects a change in Cade only. The reason: with a hold in Cade alone, the doubled tax stays on screen and sales already on file are never asked about.

## Traps

- `partitionTrades.test.ts` expects no question for "$0 included". That changes: say why.
- A printed basis above $0 still wins over a stated one.
- While it waits, the Summary shows no total, but Form 1040 line 24 prints an amount without the sale ($56,421). A blank box 1e does the same today: leave it.
- `test:inputs` skips keys that start with `account.`, so it can't prove the wait.

## Not for this job

- Plan shares whose printed basis is only the price paid: 17,000 in place of 20,000 costs $1,074 in silence. Employer names and sale names often differ, so matching them isn't reliable. Follow-up after fork #12.
- A stated basis that makes a loss isn't tested for a wash sale, as with a blank box today.
- Two equal lots sold the same day, sent in two calls, overwrite each other.

## Overlaps

Fork #12 (Form 3922) changes the same engine files and asks for `.correct_basis` when a stated basis differs from a printed one. Whoever joins second exempts a printed $0.

## For the maintainer

Build with these defaults, and name them under `## Fork only`: the engine asks, not Cade alone; digital assets at $0 aren't asked; a printed basis that is only the price paid is a follow-up, though the issue names it.

## Confirmed and not checked

**Ran twice:** the table through Cade's tools on `main` and a prototype, all 362 samples (no change), a California return, the Form 8949 unit tests (only the one above fails). **Ran once:** `merise` (60 lines match), 3,573 unit tests. **Read at irs.gov:** the 1099-B sentences and code B. **Not run:** lint, goldens, integration, desktop. **Needs a real model:** that Cade asks once and puts the right amount on the right sale.
