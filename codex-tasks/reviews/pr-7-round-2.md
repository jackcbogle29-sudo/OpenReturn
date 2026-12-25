# Pull request #7, community income: round 2

Reviewed at `2c1218b38`, branch `codex-verify-community-income`. Push the fix to that branch.

**Close with:** `Review answered: pr-7 round 2`

Both round 1 points are fixed. The new comparison in `engine/src/federal/1040/communityProperty.ts` (`unstated`, `unmatched`, `scheduleOneGap`, `documentTotal`) brings point 1. Point 2 is older, in the same place. Both confirmed by running the code on the `careane` sample, Texas, with a yes and both people's pay stated.

1. **Right amounts now stop.** None of these stopped at `c99750d6`.
   - Business and rent or royalty income told to the cent. The check reads the rounded Schedule 1 line. A net profit of 30,000.40 told as 30,000.40 sends line 8 to a CPA, and so does a royalty of 3,000.40. It happened in 12 of 12 random amounts for each.
   - Interest, pension and capital gain told in whole dollars. Interest of 1,200.40 told as 1,200 sends line 2b to a CPA. It happened in 12, 11 and 12 of 12 tries.
   - A gain of 5,000 told as 5,000 when the filer also has a long-term loss carryover of 2,000 from last year. Line 7a stops. The carryover is not a 2025 sale.

   **Success:** an amount passes on every line whether it is told to the cent or in whole dollars, and a carryover does not count against the year's sales. An amount told in whole dollars may differ from its paper by up to 50 cents. An amount with cents gets no allowance against papers with cents. Every stop you added in round 1 still stops, a missing cent between amounts with cents included. A test tells the same income both ways on every line in `NEEDS_ITEM` and on each Schedule 1 source.
2. **The filer's own income with no paper is left out. Silent.** Tell 5,000 of the filer's own separate interest and give no Form 1099-INT. Line 2b is blank, the tax is 4,595 instead of 5,195, and nothing is asked. The same happens when each spouse has 5,000 of community interest, with dividends, a gain, a pension or a business, and with a royalty of 3,000 beside a business that matches. `unmatched` returns early when the amount is 0.
   **Success:** when an item says the filer has income and no paper of that kind is on file, the line stops and names what is missing. A source that has its paper and is not taxable, such as a refund or a suspended rental loss, does not stop.

Leave as is: unemployment and itemized deductions stop, because an "other" item has no kind.
