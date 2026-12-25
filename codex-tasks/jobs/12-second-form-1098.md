# Job 12: a second Form 1098, after a refinance

**Marker line:** `Queue job: 12`. **Branch:** `codex-job-12`. **Waits for:** nothing.

**Owns:** `engine/src/facts/kinds/mortgage.ts`; `homeMortgageLimit.ts` and the mortgage part of `resolveInfo.ts` in `engine/src/federal/schedule-a`; Cade's `ingest1098.ts` and `form1098.ts`.

## Goal

Someone who refinanced, or whose loan was sold, gets a Form 1098 from each lender. On `main` the second takes the place of the first, so interest is lost with no warning. The document base refuses the second. Count both.

## Success

1. **Refinanced in June:** interest of 9,000 and 7,000, points of 1,200 on the new loan. Line 8a holds 16,000. The points are spread over the loan's life: ask, or stop with a name. Never all of them in silence.
2. **Loan sold in June,** no new debt: 9,000 and 7,000, line 8a 16,000. A balance of 700,000 on both forms is one debt, so the 750,000 limit does not apply.
3. **A first and a second mortgage,** 500,000 and 300,000, both from 2020: two debts, 800,000, and the limit applies as it does today for one.
4. One form read twice counts once. A corrected form replaces its own original. One form alone gives the same return and questions as before. California follows.

**Enough:** 1 to 4. A third lender works the same way or is a named stop.

## Direction

One fact for each form, and one answer for each pair that says "same debt or another". The forms often say it themselves: the origination date in box 3, and the date in box 11 when a loan was bought. Ask only when the answer can change a dollar, which is when the balances together pass the limit. Rejected: adding the second form into today's single facts. A correction could then not find its own form.

## Traps

- Today's facts are three single numbers (`mortgage.interest_form_1098` and two more), and sample returns use them. Old returns must still open.
- The interest and the points are added into one number when the form is read, so the points can't be told apart later.

## Start

The **document base**. Text: Publication 936, "Points" and Table 1. Job 08 changes the real estate tax part of the same `schedule-a/resolveInfo.ts`: stay out of that part.

## Known

**Confirmed by reading:** the single facts, and the tool's refusal ("a second one is not supported yet"). **Not run.** **Guess:** that box 11 is filled in when a loan was sold.
