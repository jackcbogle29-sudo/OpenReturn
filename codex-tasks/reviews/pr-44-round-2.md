# Pull request #44, the filled Form 709: round 2

Reviewed at `15de0c047` on `codex-job-40`, which holds `9a814d174` from `codex-job-39`. All ten points of round 1 are fixed, in #43 and in #44. One thing is left, and it came in with the fix of point 4 in #43.

**Close with:** `Review answered: pr-44 round 2`, on #44 only.

**The form says No to splitting without asking, when the other spouse's status is unknown or that spouse died. Silent.** Ivo and Runa are married. Ivo gives 60,000 of his own to Cleo, Runa gives nothing, and `split` is not given.

| Runa's `status` | Before round 1 | Now | Right |
| --- | --- | --- | --- |
| not given, or no `partner` at all | a question, no PDF | a PDF with Part III line 1 "No" | a question, no PDF |
| "died" | a stop, no PDF | the same PDF | a question or a stop by name, no PDF |
| "nonresident noncitizen" | a stop, no PDF | the same PDF | as now: splitting is not open to them |

The same for a couple whose marriage changed in the year (`household: "changed"`). In part 1, `maySplit` is false in the first two rows and nothing says why, so Cade doesn't raise the choice either.

The 2026 instructions for Form 709 let the choice stand after a death: "The executor for a deceased spouse or the guardian for a legally incompetent spouse may indicate the consent." The survivor must not have remarried before the end of the year.

**Success**
- The first two rows come out as in "Right", for a full year of marriage and for a changed one. `split: false` still prints the No.
- The answer in part 1 says that splitting may be open, or asks for the status, in the same two rows.
- What round 1 asked for stays: whether Runa must file is still "no", with nothing asked for that. Ivo's own "must file" stays known. Example 4 and a couple with small gifts are still not asked.
- A test on each side that fails first.

**Where:** the condition sits in `considerSplitting` in `engine/src/giftTax/filing.ts`. If you change it there, push it to `codex-job-39`, merge that into `codex-job-40`, and move `codex-base-40` forward with an ordinary push, as in round 1. Nothing else in either pull request needs a change.
