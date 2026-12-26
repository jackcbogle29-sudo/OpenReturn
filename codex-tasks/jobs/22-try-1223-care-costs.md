# Job 22: try #1223 in the desktop app, child care costs when the employer paid a part

**Marker line:** `Queue job: 22`. **Branch:** `codex-job-22`. **Waits for:** nothing. Job 17 ran the app on the Windows computer: take this one there.

**Tries:** the maintainer's pull request #1223. The same branch is on this fork: `care-costs-and-employer-benefits` at `dd3dbe4fd`.

**Read first:** [try-in-the-app.md](try-in-the-app.md). It holds the rules, and where the result goes.

## The return

The sample `ottilie`: two children, Mateo and Ines, and an employer who paid a part of the care. `engine/tests/integration/careCosts.test.ts` sets the costs.

## What the window should show

| | Before, on `main` | After, on the branch |
| --- | --- | --- |
| As the sample is | Credit 760, California credit 258, refund 4,014 | The same |
| 3,000 and 2,000 for the children, 5,000 in all: the employer's part is counted twice | Ready, credit 760 | Not ready: it asks again for both children's costs and the whole cost, and both credits are blank |
| 2,300 and 500 for the children, 5,000 in all | Credit 560, California credit 190, refund 3,814 | The same |

In the second case, write down whether the window tells a person what is wrong with the amounts, or only that three facts are missing which they have given already. That is the point most worth seeing here.


**Confirmed:** the engine gives these amounts at both commits, run on Dec 26. **Not run:** the app.
