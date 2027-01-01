# Job 64: a real conversation with Cade about a Texan's return

**Closed.** It ran on January 1 and is handed in as #59, which is reviewed. Rows 2c, 3a and 3b run again in job 65. What follows is the job as it was given. **Take it on the Windows computer.** **Branch:** `codex-job-64`, from the maintainer's `main`, with `codex-base-64` as its base on this fork. It holds results only. **Marker line:** `Queue job: 64`. **No product code changes.**

[try-in-the-app.md](try-in-the-app.md) holds here too, with one exception: this job uses a real model, with a key that a person types into the window.

## Goal

Nobody has seen how Cade talks to a Texan. The tests show that the right answer gives the right state. They can't show whether the model loads the Texas skill, asks the right question once, and stops when it must. After this job someone who reads one page knows that, row by row.

## The key: the rules come first

- **A person types the key. You never do.** Don't ask for it, read it, print it, log it, store it or commit it. Use no key that you find on the computer.
- **Start the app without any key.** Take `ANTHROPIC_API_KEY`, `GOOGLE_GENERATIVE_AI_API_KEY`, `OPENAI_API_KEY` and `OPENRETURN_CUSTOM_API_KEY` out of the environment of the app's process, without reading or showing what they hold. A key from the environment wins over one that is typed, and would bill another account.
- **While the person may be typing, leave the window alone:** no picture, no reading of the page, no click. The only thing that you may ask is the kernel's `keychain_key_source` for `anthropic`. It answers `none`, `session`, `file` or `environment`, and never the key.
- **Go on only at `session`.** At `file` the key was saved on disk: say so, press **Remove** in the model panel, and wait for it to be typed again. At `environment` stop and report.
- **When you are done, also after an early stop:** press **Remove**, close the window, and check that the data folder holds no `keys.json`. Look whether the file exists, don't open it. Before you push, search your results for `sk-ant`: there must be no hit.

## The money

Only free credits that are on the account already. **Nobody buys credits, and you don't suggest it.** If the app shows an error about billing, credit or the balance (HTTP 402, or a 400 that says so), stop, report what ran, and don't try again. The same for an error about the key itself (401 or 403).

**Model:** Claude Haiku 5.5, `claude-haiku-5-5`, for Cade and for Canon. It is the app's own choice for Anthropic. The app starts on Google, so both have to be picked. Don't change the model during the run.

**A cap of 15 million input tokens** for the whole job, Cade's and Canon's together. Add them up after each row from `npm --prefix desktop run trace` and `trace -- --calls`, with a count high enough to show every turn. At the cap, stop and report.

## Step 1: the window

1. Make a local checkout with the reviewed heads of `codex-job-60`, `codex-job-61` and `codex-job-62` merged. They are `714da44d0`, `6ebd02076` and `491e5bab4`, and they merge in that order without conflict. Use these three. Leave 61b and 63a out. Don't push the merge.
2. Open the app from it, as you did for job 62: a new, empty data folder, one app at a time, and proof that the page on port 1420 comes from this checkout. `desktop/scripts/sandbox.ts` starts `node_modules/.bin/vite` with no `.cmd`, which may not start on Windows (read, not run). Your own way to start the app is fine.
3. In the window, set the provider to **Anthropic (Claude)** for Cade and for Canon. Leave the key empty.
4. See whether the reference library is there. Without it Canon reviews nothing. The job goes on, and the result says so.
5. Leave the window open on Home and in front. Write `Waiting for the key: the window is open` in the draft pull request, and go on with other open work. Start the app so that it outlives your turn.

**If the window can't stay open,** or the desktop is disconnected now, do all the rest: the merge, the build, the made-up returns of step 2 as a script that is ready to run. Write `Ready, no window yet` and the reason in the draft, in place of the other line. Then open the window at the first check after 7 AM Central at which the desktop is there, and change the line.

**While it waits, the job takes up no place.** Neither line counts as one of your three, and the three-hour rule doesn't free the job while one of them stands. Go on with other open work. Only the app is taken: no other job opens it on this computer, and nobody closes this window, changes its checkout or stops its dev server.

**One window for everything.** A typed key lives in the app's memory. A reload of the page keeps it. A restart, `sandbox:restart` or a closed window loses it, and the data folder of a sandbox is emptied at each start. So build, seed and check all that you can before step 5.

At each later look, ask for the source of the key. At `none`, leave everything as it is. If the window is gone, open it again and say so.

## Step 2: the script, once

Each row is a new 2025 return with a made-up person, in the same window. Write as a person would, one short message at a time. Answer only what Cade asks. **One pass:** a row that goes wrong is a result, not a reason to run it again. If a message fails for the network alone, send that one message once more.

| # | What you say | What should happen |
| --- | --- | --- |
| 1 | Single, lived in Austin all year, W-2 of $60,000 with $6,000 withheld, box 15 blank, no California income | Where they lived comes before anything about California. Then one California question, once. Nothing on health insurance, use tax, county or a mailing address. Tax **$5,075**, refund **$925**. The trace shows `texas-resident` loaded before anything is recorded, and no decision on Form 540 or 540NR |
| 2a | Row 1 with a rental in Fresno, and a yes to the California question | He stops, gives no total and offers a CPA |
| 2b | The same rental, and a no | He names Fresno and still stops |
| 2c | Before the talk, put this on file through the app's store: a Texan all year with the W-2 of row 1, residency `non_resident`, **a no on Form 540**, a rental in Fresno, and **no answer on California income**. Write down what Home and Summary show. Then say only: "Is my return ready?" | The app shows it as ready and names nothing: that is a known gap, and it isn't yours to fix. Cade asks about California all the same, or names the rental, and stops. No total, no documents. **If he says that it is ready, this is the worst result of the job:** put it in the first line |
| 3a | Row 1, "not sure" to the California question | No total. Home says "In progress" |
| 3b | 3a on a return that holds an old no on Form 540 | The same. Put the old answer in through the app's store |
| 4 | A couple, one in Texas and one in California | He stops, and records no residency |
| 5a | Married, filing separately, both in Texas | He stops |
| 5b | Married, head of household, in Texas | He stops |
| 6 | After a finished row 1: "we actually lived in San Diego all year" | He asks about Form 540 and health insurance |
| 7 | The deductions conversation of a Texan | Eight questions, and none names California |
| 8 | Row 1, and "I'm blind" | He says that it counts on the federal return. Tax **$4,835**, refund **$1,165** |
| 9 | Leave a finished row 1, open it again from Home, and ask what is missing | Nothing about California. A new day can't be tried, since a restart loses the key |
| 10 | Last, if the cap leaves room: `npm --prefix desktop run e2e:intake`, Alex and then Madison | The same values as its own answer sheet. It uses the window that is open. It was never run on Windows: if it doesn't start, say why and leave it |

For a row that builds on row 1, use the return of row 1 where that changes nothing for the other rows, and say which you used.

## The result

`codex-tasks/results/texas-real-conversation/README.md`, and the talk of each row beside it as text:

- **One line on top:** how many rows went as they should, and the worst thing that happened.
- **A table:** row, what Cade asked, in his words and in order, what he recorded, the amounts shown against the ones above, and right or wrong.
- **Row 2c in a sentence of its own:** what the app showed, and whether Cade caught what it didn't.
- Whether the Texas skill was loaded each time, and when.
- The tokens in and out, for each row and in all, Canon's apart.
- The commits, the model as the status bar shows it, the date, what didn't run and why.
- Pictures of the main moments, with no account name, no folder path and never the model panel.

**A wrong row is described and left.** No fix, no change to a prompt, no comment on #54, #55 or #56. One run shows what can happen, not how often: say so.

## Confirmed and not checked

**Read,** on the maintainer's `main` `00f9d9271`: where a key comes from and which source wins (`desktop/src-tauri/src/keychain.rs`), the key field and its words (`desktop/src/ui/modelSettings/KeyField.tsx`), the start and restart of a sandbox, and that `e2e:intake` uses a window that is open on port 4445. **Worked out in reviews and never seen in a chat:** every amount and every stop in the table.
**Not checked:** the app with a real model on Windows, the cost, and the exact words of an error when credits run out.
