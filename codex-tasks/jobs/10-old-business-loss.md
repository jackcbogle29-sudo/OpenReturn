# Job 10: people who still have an old business loss

**Marker line:** `Queue job: 10`. **Branch:** `codex-job-10`. **Waits for:** nothing.

**Owns:** `engine/src/federal/schedule-1/nolDeduction.ts`, `federal/172`, `engine/src/requiredAttachments.ts`.

## Goal

A net operating loss from 2018 or later may take off at most 80% of taxable income figured without it. The engine can't figure that when the return itemizes, has taxed Social Security, or has another item that depends on income, so the return stops with no total. Those are ordinary returns. Finish them.

## Success

- By hand first, with a 20,000 loss from 2022: a return that itemizes with medical costs; one with taxed Social Security; one with the 2025 deduction for seniors; one with an IRA deduction. Each gets the right line 8a, tax, and amount carried to next year.
- The 80% base is figured with the income-dependent items worked out again without the loss, and nothing else on the return changes by it. Losses from before 2018 stay at 100% and are used first.
- Where a second pass can't be right yet, the stop stays and names the item.
- The loss stated as one amount with no year is asked about, not swallowed.
- The return names what must be attached: Form 172 for each loss, and the statement on the 80% limit.
- California has its own rules and its own form. Say what the return does there. Don't build it.
- A return without a loss carried from an earlier year is the same to the dollar.

## Where to look

`AGI_ITEMS_GAP` in `nolDeduction.ts`; `federal/172/QUESTIONS.md` item 15 and its "Pattern change"; `172/resolveInfo.ts` for the single amount. Texts: Form 172 instructions, line 10; section 172(a)(2).

## Limits

This may need a second pass over the return, which is a change of pattern in the engine. If the smallest right way touches how every form is figured, stop there: write the design and its cost at the top of the pull request, add `Waiting for an answer: yes`, and deliver the attachments and the single amount as finished code.

## Known

**Confirmed by reading:** the gap and the list of items that cause it. **Said by testers:** the totals are blank from Form 1040 line 8 on. That the app can still say "ready" over blank lines is known, and its fix waits with the maintainer (`not-ready-while-blank`).
