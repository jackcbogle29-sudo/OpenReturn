# Pull request #51, care costs and employer benefits: round 1

Reviewed at `c35872a8c`, branch `care-costs-and-employer-benefits`. Push the fix to that branch.

**Close with:** `Review answered: pr-51 round 1`

The tax is right and no code changes. The maintainer's points hold: $500.50 stated as $501 passes, and the question names the carryover, the forfeited amount, the cost and each child. Of 278,656 true returns with randomly rounded amounts, none is held.

1. **The engine's guide is now wrong.** This branch adds a fourth result for a line, `askAgain` in `engine/src/types.ts`. `engine/AGENTS.md`, "What a binding returns", still says "one of three results" and does not name it. The bullet that explained it, line 254 of `AGENTS.md` at `ed5d48555`, was lost when main split the guide. The maintainer's `review-pr` checklist compares guides with code.
   **Success:** `engine/AGENTS.md` says four, and holds that bullet, shortened to fit its list.

2. **The description gives the wrong "before".** It says that $1,501 and $501 "blocked the credit". That was this branch's last round. On main that case gives $300. What main gets wrong: $5,000 of care entered in full, with $2,200 of benefits, gives a credit of $760 without a word. This branch asks, and the corrected answer gives $560 (California $258, then $190).
   **Success:** before and after compare with main, with that case.

**Before the marker line goes in:** the self-review and the description in the maintainer's new form, as "The pull request" in [QUEUE.md](../QUEUE.md) says.
