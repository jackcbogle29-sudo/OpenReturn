# Job 18: try #1219 in the desktop app, married couples who file apart in a community property state

**Marker line:** `Queue job: 18`. **Branch:** `codex-job-18`. **Waits for:** nothing. Job 17 ran the app on the Windows computer: take this one there.

**Tries:** the maintainer's pull request #1219. The same branch is on this fork: `community-income-of-separate-filers` at `e1968b034`.

**Read first:** [try-in-the-app.md](try-in-the-app.md). It holds the rules, and where the result goes.

## The return

A Texan who files apart from their spouse: the sample `careane`, with only its identity, address and filing facts and its decisions, plus one W-2 of $60,000 with $6,000 withheld. Leave out its `community_property` facts. The spouse earned $120,000, with $15,000 withheld.

## What the window should show

| | Before, on `main` | After, on the branch |
| --- | --- | --- |
| The return as it stands | Ready, nothing asked. Line 1a 60,000, tax 5,075, refund 925 | Not ready: it asks whether the couple splits its income (`community_property.splits_income`) |
| Answer no | No such question | Ready, with the amounts of `main` |
| Answer yes, and the state is Texas | No such question | It asks for each spouse's pay |
| Both spouses' pay given | No such question | Line 1a 90,000, line 25a 10,500, tax 11,255, owed 755 |

`communityProperty.test.ts` in `engine/tests/unit/federal/1040` shows the shape of the pay facts. While a question is open, the summary may still show the old refund of 925. Write down how the window presents it: is it plain that the return is not finished?


**Confirmed:** the engine gives these amounts at both commits, run on Dec 26. **Not run:** the app.
