# Job 66: Cade says that the federal deduction for blindness isn't supported, and it is

**Branch:** `codex-job-66`, from the maintainer's current `main` (`00f9d9271` when this was written), with `codex-base-66` as its base on this fork. **Marker line:** `Queue job: 66`. **Files:** `cade/src/agents/cade.instructions.ts`, one sentence, and one test file in `cade/tests/`. No engine code. It needs no app: leave the open window of job 64, its checkout and its dev server alone.

## Goal

A blind person who asks Cade hears the truth. On `main` the "Visual impairment" bullet (line 133) ends: "The federal additional standard deduction for blindness is not supported yet: say so." The engine gives that deduction on Form 1040 line 12d. The return is right and only his words are wrong, so a person may think that money is missing, or finish the return somewhere else.

## Success

- Cade says that blindness raises the federal standard deduction. Say it without an amount, since the amount depends on the filing status. Don't promise a bigger refund: a person who itemizes, or who owes no tax, may get none.
- The question, the two keys, the category and the sentence on California Form 540 line 8 stay word for word.
- A test that fails on `main`: the bullet no longer says that the deduction isn't supported. A second one ties the words to the engine: a recorded `identity.blind` raises the federal standard deduction. If a test on `main` already does that, name it instead of writing another.

| Return, run on `main` | Standard deduction, line 12e | Federal refund |
| --- | --- | --- |
| `alex`, single | $15,750 | $585 |
| `alex` with `identity.blind` | **$17,750** | **$1,025** |
| `tcb-us-003`, joint | $33,100 | $446 |
| The same, the filer blind | $34,700 | $638 |
| The same, both blind | $36,300 | $827 |

`tcb-us-003` still has open questions, none about this. Work out the deductions from the Form 1040 instructions too.

## The trap: the neighbor line in #58

This change joins #56 (`6ebd02076`) without conflict. With #58 (`e6bef2968`) git reports a **conflict**, because #58 changes the next bullet, "Federal payments". No wording of this sentence avoids that. The answer is to keep both: this bullet from here, the payments bullet from #58.

- **Try it in a local merge with each,** and run the `cade` tests of both on the result. Don't push the merges, and don't touch the branches of #56 and #58.
- Write under `## Fork only` what conflicted and how it was solved, so that whoever joins them later does the same.

## Not for this job

The Texas skill of #56 says "Override the explanation". Once both are in, those words have nothing left to override, and they do no harm. Leave them, and name it under `## Fork only`.
