# Form 4952: open questions

Each item is a place where the form and its instructions do not settle a rule. Each says what the engine does and whether it changes dollars.

## Two texts conflict

1. **What line 4a takes from a K-1's stated investment income (decision passThrough-6).** Only the part above the K-1's own interest, dividend and royalty boxes, which are on line 4a already (`passThrough/investmentIncome.ts`).

## Should we do this now

2. **Which interest line 8 allows first.** Line 3 can hold the interest of a fund that trades, whose allowed part goes "on the schedule where you report other expenses for that trade or business", and other investment interest, which goes on Schedule A line 9 (`irs-4952-form-2025::sec::part-iii-investment-interest-expense::b01`). When line 6 is less than line 3, no text says which of the two is allowed first. Now: with one kind on line 3, or all of line 3 allowed, the split is exact; otherwise Schedule A line 9 and the fund's Schedule E row are a gap (`onScheduleE.ts`). Dollars: a proration and a taxpayer's choice both move AGI, and an owner who does not itemize gets nothing from the Schedule A part.
3. **The kind of last year's disallowed interest (line 2).** Form 4952 line 7 carries one number and "is treated as investment interest paid or accrued" the next year (`usc-26-2025::sec::s163::d-2`). Now: with a trading fund on the return, the engine asks how much of line 2 came from such a fund (`investment_interest.trading_fund_disallowed_carryover`). With no fund interest this year the first trading fund on the return gets the Schedule E row; with several funds, the part goes by this year's interest. Only the rows depend on that, not their total.
4. **An owner who works in a fund that trades.** The K-1 sends the interest to line 1 for every partner; the statute counts a trader's interest as investment interest only when the taxpayer "does not materially participate" (`usc-26-2025::sec::s163::d-5`, (A)(ii)). Now: a gap that names the K-1. Dollars: without the limit all of the interest is deductible.
5. **Form 8815 next to a trading fund's interest.** Form 8815 line 9 needs modified AGI, which reads Schedule E; the fund's Schedule E row reads line 8, whose limit reads the interest after Form 8815. Now: a gap when both file. The engine does not iterate.
