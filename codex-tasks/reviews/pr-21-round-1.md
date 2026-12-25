# Pull request #21, three small finds: round 1

Reviewed at `563d1ce4c`, branch `codex-job-14`. Push the fix to that branch.

**Close with:** `Review answered: pr-21 round 1`

Points 2 and 3 are done as they stand: the wait is right, and the 2EZ note's numbers check ($1,040, $1,193, $1,175). All 636 Cade tests pass. Point 1 is left. The return is a couple, Rowan and Riley Sample.

1. **A middle initial switches the check off.** Form SSA-1099 often prints one. "RILEY Q SAMPLE" matches nobody.
   - With no `owner`, Cade asks. That is safe, but the name settles it.
   - With a wrong `owner: "taxpayer"`, the call goes through. If both spouses have 20,000, the second form then counts as the first one read again, and 20,000 is lost.
   - The skill still tells Cade to set `owner` from the beneficiary's name, which is the guess that the tool's own text now forbids.

   **Success:** a name that has one spouse's whole first and last name, with or without a middle name or initial, settles the owner, and a different `owner` is refused. When it fits both or neither, Cade asks as now. A bare initial or last name still settles nothing. The skill says the same as the tool.

2. **Before the filing status is on file, the printed name is dropped.** "Rowan Sample" with 20,000 and "Riley Sample" with 20,000 are kept as one form, and the later answer "married filing jointly" doesn't bring the second back. With 18,000 on one of them, Cade asks, so only equal amounts are at risk. This was so before the pull request.
   **Success:** two forms with two different printed names are never taken for one paper, whatever the status. A single person who reads one form twice still sees no change.
