# Pull requests #48, #52 and #53: the last step before they go to the maintainer

All three are reviewed and fit: #48 (education credit) at `bd0633cdf`, #52 (the import test) at `60e415cb1`, #53 (state profiles) at `83985b948`. **Change no code.** The maintainer's new `CONTRIBUTING.md`, on `main` since December 30, asks for two things that these were handed in without.

**Close each with its own line** under "Fork only": `Ready to send: pr-48`, `Ready to send: pr-52`, `Ready to send: pr-53`. They are three separate rows in the queue.

For each one:

1. **Run the self-review** that "The pull request" in [QUEUE.md](../QUEUE.md) names, on the reviewed commit against its base branch. #48 changes the engine, so it needs both skills. So does #53. #52 changes a test and a comment: `review-pr` is enough. #48 stands on `main` from before the new skills: read them from the maintainer's current `main`.
2. **Write the description in the new form,** at most 250 words above "Fork only". Take the numbers from what ran, not from memory. #48: name the case with before and after as dollars, compared with `main`. #52 and #53: they belong to issue #1227, and #53 comes after #52.

**If the self-review finds something that stands,** don't fix it. Write it as the first line under "Fork only" with the file, the line and the case, add `Waiting for an answer: yes`, and go on. The reviewed commit stays as it is until a new note says so.
