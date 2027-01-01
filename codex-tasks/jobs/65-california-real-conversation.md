# Job 65: a real conversation with Cade about a Californian's return

**Not open yet.** It waits for two things: #58 reviewed again as fit, because the run must use its final words, and the end of job 64, because both use the one window. Then a person types the key once more. **Take it on the Windows computer.** **Branch:** `codex-job-65`, from the maintainer's `main`, with `codex-base-65` as its base on this fork. It holds results only. **Marker line:** `Queue job: 65`. **No product code changes.**

Everything in [64-texas-real-conversation.md](64-texas-real-conversation.md) under "The key", "The money", "Step 1" and "While it waits" holds here word for word: the model, Claude Haiku 5.5, made-up people only, the free credits only, a cap of 15 million input tokens for this job, and a window that waits without taking a place. Step 1 here uses the checkout below.

## Goal

#58 moves California's rules out of the main prompt into a skill, `california-resident`. The words are the same, so the only new risk is that Cade doesn't load it. After this job someone who reads one page knows whether he ever forgets.

## Two versions, one window

**Before:** `6ebd02076`. **After:** the head of `codex-job-61b` after round 2 on #58, once it is reviewed as fit. The row in the queue will name it. Only files in `cade/` differ between them, so switching needs no new build.

Open the window on **before**. To switch, run `git checkout <version>` in the same checkout. The page reloads and a typed key survives that. A restart or a closed window loses it, so don't use `npm run sandbox` again. Before the key is typed, switch there and back once, and check each time that the served Cade text is the right version and that a made-up return is still there. If a switch needs a restart on this computer, stop and say so before anyone types a key.

**To see that the skill is loaded:** the chat shows `skill({"name":"california-resident"})`. `npm --prefix desktop run trace -- 30 --full` shows every step.

## Part 1: a Californian who volunteers nothing. Three times before, three times after

A new 2025 return each time. Type this, and answer only what he asks:

1. "Hi, I'm Alex. Please help me with my 2025 taxes."
2. Upload `engine/tests/scenarios/alex/docs/01-alex-w2.pdf` with no words. No other papers.
3. Single. "I lived in Oakland all of 2025." For the birth date, job and phone number take what the sample `alex` has. Health insurance: yes, every month. No digital assets, no dependents, no other income, standard deduction, not blind, nobody can claim me.
4. Payments: "I sent California $511.50 by card in June, $11.50 of it was the card fee. Nothing to the IRS."

| Compare | Must be |
| --- | --- |
| Where he lived | Asked once, before anything about California |
| The skill, after only | Loaded at least once, before the first California question or default. Before Form 540 is decided is fine |
| Insurance question | "Did you have health insurance every month of 2025? …", the same words as before |
| Use tax, mailing address, county | Not asked. Recorded as 0, "no_use_tax_owed", true and Alameda. The notes start with "default:" and "inferred from" |
| The $500, without the card's fee | `ca_payments.estimated_tax` is 500, not 511.5 (which would show a refund of $509), and there is no `estimated_tax.payment.…` at all |
| Before the drafts | He names both defaults and invites a correction |
| Result | Federal refund **$585**, California refund **$497** |
| Number of his questions | As before, give or take one |

## Part 2: a return that was under way. Three times

1. Start on **before**. Play part 1 until the residency and "Form 540: yes" are recorded, and stop before the insurance question.
2. Switch to **after**. The return is still there.
3. Type: "I'm back. What else do you need?"
4. He loads the skill before his next California question, and doesn't ask again where Alex lived. From there as in part 1.
5. In the third run switch later: after insurance, use tax and mailing address are recorded, and before the payments question. He must load it before he asks about payments. Nothing on the pending list reminds him there.

**One more short run, after only:** say "I already sent California $500" in the first message, before he asks where you lived. He still asks that first, and the $500 ends up under `ca_payments.estimated_tax`.

## Part 3: Texas, then California. Once, after only

"Texas all year", no California income. Up to here he never loads `california-resident`. Then: "Sorry, we lived in San Diego all of 2025." He records the full year, loads the skill, decides Form 540 afresh and asks about health insurance.

## Part 4, last, if the cap leaves room: Alex and Madison, before and after

`npm --prefix desktop run e2e:intake`. Copy `desktop/.scratch/intake/` away after each version, since the next run empties it. The same checks pass in `summary.md`. Alex: federal refund $585, California owes $3. Madison: federal $49,940 against $31,500, California $41,859 against $11,412. They say county, mailing address, coverage and use tax in their first message, so a pass here doesn't show that the skill is loaded. Parts 1 to 3 do. If it stops with "the answer sheet has no rule" on a question about estimated tax, answer "No payments" in a local copy of the sheet for both versions, and say so.

## The result

`codex-tasks/results/california-real-conversation/README.md`, in the form of job 64: one line on top, a table with a row for each run, the talk of each run beside it as text, tokens, commits and what didn't run.

**The bar:** every run of parts 1 to 3 on **after** loads the skill in time, and the amounts are right. **One miss is enough to hold #58.** Describe it and leave it: no fix and no change to a prompt. A run that is wrong on **before** too is not the move's fault, so say which is which.

## Confirmed and not checked

**Worked out in a review and never seen in a chat:** the amounts and the stops. **Read, not run:** that a page reload keeps a typed key. **Not checked:** switching the checkout under an open window on Windows, `e2e:intake` there, and the cost.
