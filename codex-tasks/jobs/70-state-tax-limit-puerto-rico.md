# Job 70: the 2025 limit on state and local taxes leaves out excluded Puerto Rico income

**Branch:** `codex-job-70`, from the maintainer's `main` (`0884612d2` when this was written), with `codex-base-70` as its base on this fork. **Marker line:** `Queue job: 70`. **Risk:** high, a deduction shown too high. **Issue:** #1254. **Owns:** `bindings.ts`, `resolveInfo.ts`, `filingInfo.ts` and `QUESTIONS.md` in `engine/src/federal/schedule-a/`, tests, `formal/dafny/irs/irc-164/sweep.ts` and its entry in `formal/dafny/irs/REPORT.md`.

## Goal

Schedule A line 5e limits state and local taxes by income. That income must include what a resident of Puerto Rico excludes under section 933. Today the line uses AGI alone.

Say in the pull request what the issue doesn't: Form 1040 line 12e already stops for an itemizer with excluded income, so a finished federal return is wrong only if the fact states a net amount and $0 before costs (tax $123,547, not $126,697). Schedule A lines 5e, 7 and 17 and the itemized or standard comparison are, with no warning.

## What is right

$45,000 of taxes, unless stated. Worked by hand: $40,000 less 30% of the income over $500,000, never under $10,000, and half of the result for a separate return (over $250,000).

| Return | Right line 5e | `main` |
| --- | --- | --- |
| Single, AGI $480,000, $50,000 excluded (the issue) | **$31,000** | $40,000 |
| Single, $450,000 and $50,000: $500,000 exactly | $40,000 | the same |
| Single, $480,000 and $120,000 | **$10,000** | $40,000 |
| Separate, $240,000 and $60,000, taxes $25,000 | **$12,500** | $20,000 |
| Separate, $240,000 and $200,000, taxes $25,000 | **$5,000** | $20,000 |
| Single, taxes $8,000, $250,000 excluded | $8,000 | the same |
| Single, AGI $520,000, a $20,000 Puerto Rico loss | $34,000, not $40,000 | $34,000 |
| The excluded amount is missing | waits and asks for `puerto_rico.residence` | $40,000, asks nothing |

**Law:** `usc-26-2025::sec::s164::b-7-B-iv` (AGI "increased by any amount excluded from gross income under section 911, 931, or 933"), worksheet line 3a ("Enter any income from Puerto Rico that you excluded"; `irs-1040sa-inst-2025::sec::interest-you-paid::b02`, `::line-5e::b01`), `usc-26-2025::sec::s933::1`.

## Success

- The table, as tests that fail first. Line 7 and line 17 follow.
- Reuse `puertoRicoExcludedIncome` and `puertoRicoWaits` from `schedule-8812/puertoRico.ts`. They round to whole dollars.
- Returns without the Puerto Rico fact keep every line and question.
- The stops for Forms 2555 and 4563 stay, and come first.

## Traps

- **Leave `saltCap.ts` alone.** California shares it, and its arithmetic is right.
- **Waiting needs care.** `sum` reads a blank as nothing, so lines 7 and 17 must wait with line 5e, or they print without the taxes. Schedule A must list the question itself: Schedule 8812 asks only when it files. Ask nothing when Schedule A files only for the larger standard deduction.
- **A loss never lowers the income.**
- **Two amounts in the fact.** `excludedIncome` is a business's net profit. `excludedGrossIncome` is before its costs. The statute's words point to the amount before costs; the worksheet doesn't say. Every other line that adds this income uses net, also for the same words in section 24(b)(1). Use net here too, note the doubt in `QUESTIONS.md` with the open item `24-B1-DENIED-DEDUCTIONS`, and name it in the pull request as the maintainer's call. Example: net $50,000 from $150,000 gives $31,000; before costs it gives $10,000.

## The formal check

`checkKnownPuertoRicoEngineDefect` turns red with the fix, and so does the required `dafny` job. Make it a normal check: same taxpayer, still require AGI $480,000, line 5d $45,000 and line 5e $31,000, then pass the engine's line 5e to `checkSalt` through `recordCheck`. Rename it, and fix the header, comment and log lines that say known difference. Keep the planted error that rejects $40,000. It stays one check, so the counts in `REPORT.md` stay; delete the #1254 entry there and fix the heading. Keep wages in this case: for a business the check adds the amount before costs and would differ.

## Not for this job

Name these, change nothing:

- **Sharing the deductions.** Pub. 1321: "Enter on Schedule A only the allowable portion of each deduction." The engine doesn't, so line 5d can still be too high: $30,000 of real estate tax should be $27,170 in the issue's case. Line 12e's stop covers it. With Form 4563, lines 5e and 17 stop too; whether Puerto Rico should is the maintainer's call.
- Form 8936 counts a missing excluded amount as $0 and doesn't ask. Form 8839 waits and doesn't ask.

## Overlaps

#61 touches none of these files and merges cleanly. Jobs 68 and 69 edit another sentence of the same section in `REPORT.md`.

## Confirmed and not checked

**Ran,** on `main` and a prototype: the table, all 362 samples (no change), the samples with a Schedule A plus Puerto Rico income, 4,134 unit tests (one Form 4563 test fails on both, in a stand-in test runner), and a type check of the engine source with no new error. **Not run:** the formal checks, `test:inputs`, lint, PDFs, desktop and integration tests.

**All three together** (68, 69 and 70) and #61 joined as prototypes: no conflict, all 362 samples unchanged, 468 nearest unit tests pass.
