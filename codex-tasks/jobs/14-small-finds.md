# Job 14: three small finds

**Marker line:** `Queue job: 14`. **Branch:** `codex-job-14`. **Waits for:** nothing. The last job: only if there is plenty of limit left.

**Owns:** Cade's `ingestSsa1099.ts` and `cade/src/mastra/deductions`.

Three separate commits, each a lead from testing. Show it first. If it isn't there, drop it with a word in the pull request: that counts as done.

1. **A couple's two Forms SSA-1099.** The tool takes an `owner`, and its text says to set it from the name on the form. It has no field for that name, so nothing checks a wrong guess. Done when: the printed name goes in, it settles the owner when it matches exactly one spouse, a mismatch is refused with a reason, and with no match Cade asks as today. A single person sees no change. Two spouses with the same first initial and last name must not be settled by the last name.
2. **"I can't recommend a deduction yet."** A tester saw it list every open answer of the return. Done when: it lists only what the comparison waits for, and still names each of those. The comparison lives in `engine/src/deductions`, so ask it what it waits for. Don't keep a second list in Cade.
3. **California's Form 540 2EZ** is never compared when Cade weighs the deductions. Done when: you know from the form's instructions whether it can ever change the choice. The form gives the standard deduction only, so it probably can't. If it can't, write that down in `engine/src/state/ca/540-2ez/QUESTIONS.md` and change nothing.

**Enough:** the three, or a word on why not.

**Trap:** pull request #5 changes `cadeDeductions.instructions.ts`, `cadeDeductions.ts` and `deductionsTools.ts`. If point 2 can't be right without them, write down what has to change there and leave it.

## Start

The **document base**.

## Known

**Confirmed by reading:** the tool in point 1 has no name field, and nothing in Cade's deductions code names the 2EZ. **Said by a tester, not confirmed:** what the person sees in points 1 and 2.
