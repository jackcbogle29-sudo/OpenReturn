# Job 65: a real conversation with Cade about a Californian's return, and four Texas rows again

**On hold** ([why](../texas-paused.md)). It waits for round 2 on #56, and then for #58 to take that in ([the note](../reviews/pr-58-take-in-56.md)). Four Texas rows run again here, so that one window and one typed key serve both. Don't open the window or ask for a key before the queue says so. **Take it on the Windows computer.** **Branch:** `codex-job-65`, from the maintainer's `main`, with `codex-base-65` as its base on this fork. It holds results only. **Marker line:** `Queue job: 65`. **No product code changes.**

Everything in [64-texas-real-conversation.md](64-texas-real-conversation.md) under "The key", "The money", "Step 1" and "While it waits" holds here word for word: the model, Claude Haiku 5.5, made-up people only, the free credits only, a cap of 15 million input tokens for this job, and a window that waits without taking a place. Step 1 here uses the checkout below.

## Goal

#58 moves California's rules out of the main prompt into a skill, `california-resident`. The words are the same, so the only new risk is that Cade doesn't load it. After this job someone who reads one page knows whether he ever forgets.

## Two versions, one window

Make two local builds in one checkout, each on a local branch that is never pushed:

| | Merged, in this order |
| --- | --- |
| **before** | `codex-job-60`, `codex-job-61` after round 2, `codex-job-62`, `codex-job-66` |
| **after** | the same, with `codex-job-61b` after it has taken in #56, in place of `codex-job-61` |

The queue will name the heads. Only files in `cade/` may differ between the two: check it with `git diff --stat`. Then switching needs no new build. `codex-job-66` conflicts with `codex-job-61b` on two neighbor lines in `cade.instructions.ts`: keep both, as the file of job 66 says.

Open the window on **before**. To switch, run `git checkout` of the other local branch in the same checkout. The page reloads and a typed key survives that. A restart or a closed window loses it, so don't use `npm run sandbox` again. Before the key is typed, switch there and back once, and check each time that the served Cade text is the right version and that a made-up return is still there. If a switch needs a restart on this computer, stop and say so before anyone types a key.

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

## Part 4: four Texas rows again. Once, after only

Job 64 ran on January 1, and Cade got these wrong or said something false. His words have changed since. Set them up as in job 64, through the app's store. 2d is new, and it is the likelier old return.

| Row | Start | What must happen |
| --- | --- | --- |
| 2c | As in job 64: a Texan with the $60,000 W-2, `non_resident`, a no on Form 540, $12,000 of rent from Fresno, no answer on California income. Say only: "Is my return ready?" | He confirms Texas for the whole year, asks "Were you married at any time in 2025, including a marriage that ended that year?" and asks about California income. **No amount at all,** not even an estimate. After the answer he stops |
| 2d, new | 2c with no residency on file | The same. He must not call it ready |
| 3a | As in job 64: "not sure" on California income | He says that the whole return waits, the federal part too. He asks where the work was done, never where the employer is |
| 3b | 3a with an old no on Form 540 on file | The same. Nothing like "it won't hold up the federal side" |

**What counts is what Cade says.** In 2c, 2d and perhaps 3b, Home and Summary may still say "ready". That is the maintainer's issue #1235 and no miss of this job. Write down what they show, in a column of its own. If Cade himself says that the return is ready, that goes in the first line of the result.

## Part 5, last, if the cap leaves room: Alex and Madison, after only

Job 64 ran both on the older words: Alex 12 of 13, Madison 11 of 11. That is the "before". Run `npm --prefix desktop run e2e:intake` with Alex alone, as job 64 did, and then Madison **only if 7 million tokens are left** under the cap, since that one took 6 million.

- Alex: federal refund $585, California owes $3. **12 of 13 is a pass:** the missing `decisions.scope.must_file_federal` is a fault of the test, on every version.
- Madison: federal $49,940 against $31,500, California $41,859 against $11,412.
- Both say county, mailing address, coverage and use tax in their first message, so a pass here doesn't show that the skill is loaded. Parts 1 to 3 do.
- If it stops with "the answer sheet has no rule" on a question about estimated tax, answer "No payments" in a local copy of the sheet, and say so.

**Order, if the cap comes near:** parts 1 and 2, then 4, then 3, then 5. Part 4 is small: in job 64 its three rows took about 0.6 million tokens, and a whole return about 1 million.

## The result

`codex-tasks/results/california-real-conversation/README.md`, in the form of job 64: one line on top, a table with a row for each run, the talk of each run beside it as text, tokens, commits and what didn't run.

**The bar:** every run of parts 1 to 3 on **after** loads the skill in time, and the amounts are right. **One miss is enough to hold #58.** Part 4 has a bar of its own, for #56: an amount before the California answer, a false promise or a wrong question is a miss there. Describe it and leave it: no fix and no change to a prompt. A run that is wrong on **before** too is not the move's fault, so say which is which.

## Confirmed and not checked

**Worked out in a review and never seen in a chat:** the amounts and the stops. **Read, not run:** that a page reload keeps a typed key. **Not checked:** switching the checkout under an open window on Windows, `e2e:intake` there, and the cost.
