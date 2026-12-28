# Pull request #44, the filled Form 709: round 1

Reviewed at `b73247b46`, branch `codex-job-40`. Answer the note for #43 first and merge that branch in. Push the fix to `codex-job-40`.

**Close with:** `Review answered: pr-44 round 1`

Examples 2, 3, 4, 10, 13a and 13b come out right, line by line, from the saved PDFs, and 14c stops with 40,000 due and no paper. The boxes and checkmarks are in the right places on the pages looked at.

1. **The form says No to splitting without asking.** Ivo gives 60,000 of his own to Cleo and 100 of joint money goes to a church, `split` not given: a PDF comes out with Part III line 1 "No". The same for a couple who married during the year (`married: true`). Taxable gifts are 41,000 for Ivo alone, and 11,000 for each if they split. After April 15 the first return filed can settle that choice.
   **Success:** with point 1 of the #43 note in, both ask before any paper. Add both as tests on this side too. `split: false` prints the No.

2. **The same person twice.** 25,000 to "Ben" and 25,000 to "Benjamin", with the same name and address in the details: line 17 is 2, Part 4 line 2 is 38,000 and line 11 is 12,000. Right is 1, 19,000 and 31,000.
   **Success:** two labels with the same name and address stop by name. Two people at one address with different names still work.

3. **Names and addresses on Schedule A are too small to read.** Column (b) is one line that shrinks: 48 characters print at 7.6 points, 70 at 4.8 and 91 at 3.8. "Daughter-in-law" in column (c) prints at 5.2. Nothing warns.
   **Success:** the name and the address use the height of the row, and nothing on the form prints below 6 points. What still doesn't fit stops by name. Look at the printed page.

4. **Letters the font lacks print as "?".** "Nguyễn" prints as "Nguy?n". It comes from the shared PDF filler, so don't change that here.
   **Success:** `prepareGiftReturns` stops by name when a detail holds a letter that the form can't print.

5. **Cents.** 25,005.50 prints as "25005.5", and half of an odd cent as "250000.0825".
   **Success:** whole dollars stay as they are, other amounts print with two decimals and the thousands comma, and the printed lines still add up.

**Not for this round:** a grandchild's small gift beside a Trump account stops everything. Section 6 of Rev. Proc. 2026-25 says to report "all" gifts of the year, so the stop is right until part 5.
