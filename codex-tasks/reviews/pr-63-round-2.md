# Pull request #63, a partner's self-employment tax and QBI: round 2

Reviewed at `a9e170ae8`, branch `codex-job-68`. Push the fix to that branch.

**Close with:** `Review answered: pr-63 round 2`

Round 1's points 1 and 2 are closed. The `qbi-3` row, the code comment and the dollars are right: nothing to change there. Point 3 is closed for a K-1 that prints one zero. One case is left, and it is new: `main` finishes it, and `6000dd7a8` did for a single K-1.

1. **A K-1 that prints 0 for both code B and code C now stops the whole return.** `grossOf` in `schedule-se/partnerships.ts` calls it "mixed". Schedule SE, line 13a and the tax go blank, and the return asks whether Schedule SE must be filed. All single, $60,000 of wages:

   | K-1s | `main` tax | `a9e170ae8` | Right: line 13a, tax |
   | --- | --- | --- | --- |
   | A $50,000, B 0, C 0 | $19,739 | blank | $9,293, $19,893 (what `6000dd7a8` gave) |
   | A loss $4,000, B 0, C 0 | $4,595 | blank | $0, $4,595 |
   | A $50,000, C $90,000, and a second with A loss $4,000, B 0, C 0 | $18,536 | blank | $8,550, $18,679 |

   Line 3 is the sum of lines 1a and 2, so the side changes no tax here. `schedule-se/QUESTIONS.md` item 11 says so ("line 3 is the same"). The K-1 prints no farming income, so `main`'s line 2 stands.

   **Success:** two printed zeros give the nonfarm side with a gross income of 0, and the three rows above come out as shown. The "mixed" gap stays for a K-1 with amounts on both sides. A lone B of 0 stays on line 1a. The test "keeps the mixed-income gap when B and C both print 0" asserts the finished return instead, and the comment above `grossOf` no longer says that two zeros can't be split. In a trial, replacing the two `farmZero` lines with `if (farmZero && !nonfarmZero) return { side: "farm", grossIncome: 0 };` did this. Only that test failed in the `schedule-se` and `qbi` suites.

2. **The pull request's last line under the table is off.** "Two partnerships missing B/C trigger an allocation gap." One K-1 without them is enough: A $50,000 with C $90,000, beside A $50,000 with neither, is blank too.
   **Success:** it says that with two or more businesses on Schedule SE, a K-1 without box 14 code B or C leaves line 13a and the tax blank, with the reason.

**Not for this round:** a printed code A of 0 with the nonfarm optional method elected. It is the same on `main`, so it goes on the backlog.

**Before the marker line goes in:** bring the self-review and its receipt up to date, as "The pull request" in [QUEUE.md](../QUEUE.md) says.
