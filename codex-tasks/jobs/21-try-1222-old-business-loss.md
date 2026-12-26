# Job 21: try #1222 in the desktop app, a loss carried from an old business

**Marker line:** `Queue job: 21`. **Branch:** `codex-job-21`. **Waits for:** nothing. Job 17 ran the app on the Windows computer: take this one there.

**Tries:** the maintainer's pull request #1222. The same branch is on this fork: `old-business-loss-limit` at `ab8511bc0`.

**Read first:** [try-in-the-app.md](try-in-the-app.md). It holds the rules, and where the result goes.

## The return

A married couple over 65 from the sample `wren`, with wages of $40,000, $24,000 of Social Security and a $20,000 loss carried from 2022. The case is in `engine/tests/unit/federal/172/limitOnReturn.test.ts`. Then the same with wages of $200,000 and a loss of $200,000.

## What the window should show

| | Before, on `main` | After, on the branch |
| --- | --- | --- |
| Wages of 40,000 | Blank from Schedule 1 line 8a on, and so is the tax | Line 8a a deduction of 17,040, Form 1040 line 6b 1,480, line 11a 24,440, tax 0 |
| Wages of 200,000 | The same blanks | Line 8a a deduction of 151,120, line 11a 69,228, and a question about the loss for the alternative minimum tax (`amt.atnol_carryover`) |
| That answered with 200,000 | | Tax 4,050 |

On the branch the return also waits for two attachments about the loss, and that is right: a person has to add them. Write down how the window asks for them. Write down what `main` says about a return that is blank from line 8a on: the engine calls it ready.


**Confirmed:** the engine gives these amounts at both commits, run on Dec 26. **Not run:** the app.
