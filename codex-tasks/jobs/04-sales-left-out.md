# Job 04: sales that the return leaves out

**Marker line:** `Queue job: 04`. **Branch:** `codex-job-04`. **Waits for:** nothing.

**Owns:** `engine/src/resolverInputs.ts` (`resolveMustFile`), `federal/schedule-d/resolveInfo.ts` and `federal/8949/resolveInfo.ts` in `engine/src`; `desktop/src/core/documentAnalysis.ts` and `oneToolCall.ts`, for the 1099-B only.

## Goal

A sale that a person gave the app is on the return, or the app says that it isn't. Two silent ways to lose one are open. A recorded "Schedule D does not file" beats a sale that comes in later. And the Documents page can stop after the first 20 sales of a long 1099-B. The return looks finished, and the IRS has the same 1099-B.

## Success

**A. An old "no"** (`decisions.scope.must_file_schedule_d` or `decisions.scope.must_file_8949` is false)

| # | Case | Right result |
| --- | --- | --- |
| 1 | "No" on Schedule D, on Form 8949, or on both. Then a sale: proceeds 30,000, basis 1,000 | Line 7a of Form 1040 is 29,000, both forms file, and the tax is that of a return with nothing recorded. Or the return waits for a person to settle it |
| 2 | "No" on Schedule D, then a Schedule K-1 with a capital gain, or a capital loss carried from last year | The same: what is on the return counts |
| 3 | "No" and nothing to report | As today |
| 4 | A recorded "yes" | As today |

**B. A long statement on the Documents page** (scripted model, no network)

| # | Case | Right result |
| --- | --- | --- |
| 5 | A 1099-B with 1, 20, 21, 45 and 200 sales, one account and two | Every sale is on the return once. The total proceeds equal the statement's |
| 6 | Two sales alike in every box, on two rows, in one part and across two parts | Two sales |
| 7 | The same file read and used twice | No sale twice |
| 8 | The model stops early, repeats a part, or is cut off | The reading fails with words that say how many sales it found, and nothing of it is recorded |

Enough: 1 to 8. The chat keeps its own way: one call for each 20 sales.

## How it fits together

`resolveMustFile` in `engine/src/resolverInputs.ts` returns the recorded decision before it looks at any sign of the form (the `fallbacks`). About 250 files call it. Schedule D and Form 8949 pass `reportableSalesFallbacks`, which sees the sales.

The page sorts a file into forms, reads each with one model call (`readOneForm` in `documentAnalysis.ts`, then `callOneTool`), and keeps the arguments. When the person uses the reading, `recordReadingsInFiling` runs Cade's `ingest-1099-b` with them. That tool's text says "at most 20 sales per call" and "For more, call again". The page's prompt says to call it once.

## Direction, not a plan

**A.** A decision about a form is a view of the return on the day it was made. So a recorded "no" holds only while no fact on the return calls for the form. Put that rule into `resolveMustFile` as something a form asks for, and let only these two ask for it now. Rejected: a new order for all forms (some may rely on a "no", and nobody has checked), and deleting the old decision when a sale is recorded (each way to add a sale would need it). In the pull request, list the forms with the same weakness, California's Schedules CA, D and D-1 first.

**B.** Read a long statement in parts, join the parts into one input, and record once. The tool takes more than 20 in one call (20 is for the model's sake), and its rules for equal lots then work as they are. Tell rows apart by their place in the statement, never by their content. Before the reading counts as good, check it against what the statement prints: its totals of proceeds and basis, or else a count of rows asked for on its own. All or nothing: half a statement on a return is the fault that this job removes. Rejected: one record call for each part. Two equal lots in two calls look like a repeat.

## Start and limits

Start from `keep-every-sale` (`33a73f1a`, waiting with the maintainer) with his current `main` merged in. That merge is `codex-base-04`. With `d8d60ed3` it has no conflict.

Exception to "hands off": pull request #5 adds an import and `stopIfReadHere` guards to `documentAnalysis.ts`. Keep your change there to one call, and put the rest in `oneToolCall.ts` or a new file. Leave `llm.ts` and `documentShelf.ts` alone. The document base holds a later form of the same Cade files (`ingest1099B.ts`, `ingestTrades.ts`, `recordedSales.ts`), so don't touch them here.

## Traps

- The sample returns `alex`, `carter`, `marcus`, `tcb-ca-003`, `tcb-ca-006` and `tcb-ca-010` record "no" and have no sale. They must not move. `alex` is also the app's demo return, so whoever tries the app with it meets fault A.
- With "no" on Form 8949 alone the tax is right and the form is missing. Test the form, not only the tax.
- By the code's own estimate, the limit of 8,192 output tokens holds about 38 sales. Between 21 and 38 a model may return all, or stop at 20 as the tool tells it to. Only the second is silent.
- A cut-off answer from one provider is dropped as bad JSON and asked for again. The other provider's path throws. Test both.

## Known

**Confirmed by running, on `main` at `d8d60ed3` and on `33a73f1a`:** the sample `annoura` with one sale at 30,000 and basis 1,000. Nothing recorded: line 7a 29,000, line 24 18,329. "No" on Schedule D: line 7a blank, line 24 11,723, ready to file, nothing pending. California's income leaves the gain out too. "No" on Form 8949 only: 18,329, and no Form 8949 on the return. `has_reportable_sales` = false does no harm. On `main` only: a couple with a 5,000 loss carried from last year pays 14,248, and with an old "no" 14,908, ready to file. With `must_file_schedule_d_ca` = false, a gain that is 3,000 higher in California is left out there. The six samples under "Traps" give the same line 24 without their "no".

**Confirmed by reading:** the page's prompt, the token limit, and that a reading that is cut off twice fails with words and records nothing. Nothing in Cade records a "no" for these forms by itself, but its tool for decisions takes any key.

**Not run:** part B. Show it first with a scripted model that returns 20 of 45 sales. If the app already catches it, say so and leave B.
