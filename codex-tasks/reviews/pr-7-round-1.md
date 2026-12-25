# Pull request #7, community income: round 1

Reviewed at `c99750d6`, branch `codex-verify-community-income`. Push the fix to that branch.

**Close with:** `Review answered: pr-7 round 1`

`engine/src/federal/1040/communityProperty.ts`, function `unstated`. Both confirmed by running the code.

1. **An unrelated item still hides the filer's own income. Silent.** You closed this for interest and dividends only. Take the `careane` sample in Texas with a yes, both people's pay stated, and her bookkeeping business of 30,000 with no item for it. Line 8 stops, as it should. Add one separate item: 200 of the spouse's own business income, or 500 of the spouse's under "other", or 100 of her own state refund. Line 8 is then 30,000 and the tax 12,919, with nothing asked and no reason given. The same happens with a pension (line 5b), a capital gain (line 7a), and any other line in `NEEDS_ITEM`.
   **Success:** a line passes only when the filer's own items account for the filer's own documents on that line. Line 8 holds several sources, so one stated source must not clear another, and an "other" item must not clear line 8 or line 12e by itself. A test goes through every line in `NEEDS_ITEM`, not only these examples.
2. **The check for interest and dividends stops right answers over rounding.** Two separate accounts of 100.50 each, both stated to the cent, give 201 from the documents and 202 from the rounded items, so line 2b goes to a CPA. It happened in 6 of 30 tries, and in none before your change. Compare the sums in cents before rounding, here and in the check from point 1.
