# Job 17: try #1224 in the desktop app, health insurance through your own S corporation

**Marker line:** `Queue job: 17`. **Branch:** `codex-job-17`. **Waits for:** nothing.

**Tries:** the maintainer's pull request #1224. The same branch is on this fork: `s-corp-health-plan-and-qbi` at `6d0540a78`.

**Read first:** [try-in-the-app.md](try-in-the-app.md). It holds the rules, and where the result goes.

This one goes first, because it also shows whether the app runs on this computer at all.

## The return

The sample `gareth`, with his W-2 from Kore Springs Stables at $96,000 in box 1 and a $6,000 health plan through that S corporation. `w2()` and `plan()` in `engine/tests/unit/federal/7206/sCorporationQbi.test.ts` hold the exact facts.

## What the window should show

| | Before, on `main` | After, on the branch |
| --- | --- | --- |
| Without the health plan | Tax 9,522, refund 278 | The same |
| Form 1040 line 13a, with the plan | Blank | 5,400 |
| Line 15 | Blank | 84,500 |
| Line 24, total tax | Blank | 9,666 |
| Line 35a, refund | Blank | 134 |

Write down what the summary says on `main` while those lines are blank. The engine calls that return ready there, so the window may too.

## The other jobs wait for this one

Put one of these two lines beside the marker line:

- `The app ran: yes`, once you have seen the real window with a return in it. It counts even if something in this job's table is wrong.
- `The app ran: no`, if it can't run on this computer. Then say exactly what stopped it: the command, the message, the system, what is missing and what a person would have to do. Add `Waiting for an answer: yes`. Jobs 18 to 24 then stay closed.


**Confirmed:** the engine gives these amounts at both commits, run on Dec 26. **Not run:** the app.
