# Job 20: try #1221 in the desktop app, California tax on other states' bond interest

**Marker line:** `Queue job: 20`. **Branch:** `codex-job-20`. **Waits for:** nothing. Job 17 ran the app on the Windows computer: take this one there.

**Tries:** the maintainer's pull request #1221. The same branch is on this fork: `ca-tax-exempt-interest-asked` at `3c69c5d99`.

**Read first:** [try-in-the-app.md](try-in-the-app.md). It holds the rules, and where the result goes.

## The return

The California couple `tcb-ca-006` with one W-2 of $450,000 and a Form 1099-INT with $20,000 in box 8, and with the decision that Schedule CA is filed set to yes. The sample's own decision says no, and with that nothing is asked. `engine/tests/unit/state/ca/schedule-ca/taxExemptInterest.test.ts` builds this return.

## What the window should show

| | Before, on `main` | After, on the branch |
| --- | --- | --- |
| The return as it stands | No question about the bonds. Form 540 line 17 is 450,000, line 64 is 33,360 | It asks how much comes from other states' bonds (`ca_540.schedule_ca.addition.2b`), and lines 17 and 64 are blank |
| All $20,000 from other states | | Schedule CA line 2b, column C 20,000. Line 17 is 470,000, line 64 is 35,220 |
| None of it | | Line 17 is 450,000, line 64 is 33,360 |

The return also waits for two occupations and a phone number, on both sides. That is not part of the change.

The branch takes the answer with the total it was given for: `{ amount, taxExemptInterest }`. Cade's own tool for recording facts adds the total. A plain amount typed into the ledger's **Add Fact** has none, and the engine goes on asking. Try that too, and write down what a person sees: this is the likeliest place for the app to leave someone stuck.


**Confirmed:** the engine gives these amounts at both commits, run on Dec 26. **Not run:** the app.
