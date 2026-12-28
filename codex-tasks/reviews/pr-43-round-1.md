# Pull request #43, "must I file" for Form 709: round 1

Reviewed at `019fce7a9`, branch `codex-job-39`. Push the fix to that branch. Then merge it into `codex-job-40` and answer the note for #44 there.

**Close with:** `Review answered: pr-43 round 1`

All 33 example and trap rows are right. 4,000 made-up households agree with an oracle written from the law, and 18,776 facts taken away one at a time never ended in silence. What is left is around the facts, not in the arithmetic. Unless a row says otherwise: 2026, `history: []` and `prior529: []` for both.

1. **Splitting is not offered where it is open. Silent.** `maySplit` is false, with no question and no stop, for a married couple where Ivo gives 60,000 of his own to Cleo and
   - 100 of joint money goes to a church, or 70,000 of community money goes to Ben, or
   - they married during the year (`household: "changed"`).

   Without the 100 it is true. Part III also covers couples who married or parted in the year, and a shared gift beside it does not close the choice. What we can't do is fill the split return.
   **Success:** `maySplit` is true whenever one spouse's own money put a person above the yearly limit and both givers are "US". A yes still stops by name, as now. A couple with only shared gifts to that person (example 4) is still not asked.

2. **One person under two labels gets two exclusions. Silent.** Each of these says that nobody files:
   - 15,000 to "Ben" and 15,000 to "Benjamin", or to "Ben Smith" with one space and with two, or to "José" typed in the two Unicode forms.
   - 150,000 to "Pat" and 150,000 to "my wife", both kind `spouse`, not a citizen.

   **Success:** labels that differ only in spaces, case or Unicode form are one person. Gifts of kind `spouse` made while married are one total whatever the label. No code can know that Ben is Benjamin, so the answer gives the total for each person counted, also when nobody files, and Cade reads that list back before it says no.

3. **A gift to a spouse, a divorce, then another gift to the same person in that year. Silent, and rare.** 100,000 in January while married, 15,000 in September after the divorce: nobody files. Section 2503(b)(1) excludes the first 19,000 given to a person in the year, and the January gift used it. That is a reading of the statute, with no official example.
   **Success:** a stop by name when a gift outside the marriage follows a gift of kind `spouse` to the same person in one year. The other order (a gift to a fiancé, then the wedding) stays as it is.

4. **A spouse who gave nothing holds everything back.** Ivo gives 60,000 of his own. Runa gave nothing and shares nothing. If she is a nonresident noncitizen, or died, or her status is not given, her answer is open and part 2 prints nothing for Ivo.
   **Success:** a giver with no gift and no running 529 choice is "no", with no question and no stop. Her status is needed only for splitting.

5. **Cade's text leads to three wrong entries.**
   - **Cash in a Trump account.** Rev. Proc. 2026-25, section 4.02(2), counts "cash, check, money order, or electronic funds transfer". The question says only "cash". A truthful "no, a bank transfer" stops the check.
   - **Joint bank account.** "Use joint only for jointly owned property" does not say what to ask. As `joint`, 38,000 to Ben from "our joint account" means nobody files. If Ivo put the money in, he must. Ask who put it in, and whether it is community property.
   - **Husband or wife.** Nothing says to use kind `spouse`. As `cash`, 50,000 to a wife says "must file".

   **Success:** the question and the skill say so.
