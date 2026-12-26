# Job 24: try #1225 in the desktop app, the California renter's credit

**Marker line:** `Queue job: 24`. **Branch:** `codex-job-24`. **Waits for:** nothing. Job 17 ran the app on the Windows computer: take this one there.

**Tries:** the maintainer's pull request #1225. The same branch is on this fork: `ask-about-the-renters-credit` at `fc2235b13`.

**Read first:** [try-in-the-app.md](try-in-the-app.md). It holds the rules, and where the result goes.

## The return

The app's own sample, `alex`, with wages of $50,000, federal and California.

## What the window should show

Only the assistant, Cade, asks this question. The engine's list of what is still needed does not show it, on either side.

| | Before, on `main` | After, on the branch |
| --- | --- | --- |
| The return as it stands | Form 540 line 64 is 1,040, ready | The same |
| What Cade reads about the case (its tool `get-case-state`) | Nothing on rent | A note to ask whether they paid rent for half the year |
| The answer is yes, recorded | Line 46 is 60, line 64 is 980 | The same, and the note is gone |

`cade/tests/integration/rentersCredit.test.ts` holds the answer's shape. The window tests can call Cade's tools inside the running app without a model (`desktop/e2e/specs/cadeTools.e2e.ts`).

**What this can't show without a real model:** whether Cade puts the question well, and at the right moment. If a model runs on the computer already, ask it "Is my return finished?" in the chat, and quote what it said. If not, say in the result that this was not seen. Don't count a scripted answer as Cade asking.


**Confirmed:** the engine gives these amounts at both commits, run on Dec 26. **Not run:** the app.
