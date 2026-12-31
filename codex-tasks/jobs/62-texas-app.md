# Job 62: a return with no California form says nothing about California

**Where it stands:** new. It replaces job 35 and fork pull request #37. **Branch:** `codex-job-62`. **Base:** `codex-base-62`, the head of `codex-job-49` (written against `83985b948`). **Marker line:** `Queue job: 62`. **Waits for:** nothing. It changes `desktop/` only, and that folder is the same on the maintainer's `main` `4079b3d58`. **Take it on the Windows computer,** for the last step.

**Why it may go to the maintainer.** `CONTRIBUTING.md` sends desktop screens to issues or forks. This one rests on issue #1227, step 6 of `docs/state-split.md`, which he approved: "Show filed forms on return screens". It mends words that are false for that person. It restyles nothing. Say that in the headline.

## Goal

A person whose return has no California form sees nothing on that return's screens that says California. A Californian's screens stay the same to the pixel. While the engine can't tell, everything stays as today.

**The rule, in one place.** California goes from the screens when the engine has decided that no California form files. "Can't tell yet" is not "no". The address never counts.

## Success

The expected column follows from the rule. "Today" was run: the app's own view models and views, drawn to text over a real database, for each case.

| Return | Expected | Today |
| --- | --- | --- |
| `falendre`, a Texan, Form 540 answered no | No California word, dash or amount. Home: "Tax year 2025 · Federal", income $168,000, federal refund $2,139 (withheld 27,500 less tax 25,361). The gap closes on Home, on the Summary's top strip and in its deductions box | California in eight places on five screens |
| `alex`, Form 540 | The same as before, to the pixel, with California owed $3 | Shown |
| `malenarin`, Form 540NR, and `adelorna`, Form 540 2EZ | As today | The California label with dashes: the window reads the amounts from Form 540 only |
| `porter`, a nonresident with Form 540 answered no and Form 540NR still open | As today | Label and dashes |
| Nothing decided: a new return, a Texan's W-2 alone, or `falendre` without both California decisions | As today, also with a Texas address | Label and dashes. The W-2's wages and federal tax withheld show at once |
| The first moment, before the engine has an answer | As today | "Calculating…", with the label |
| `falendre` with a yes for Schedule CA left over, so that it files with no return above it | As today: a California form does file, and the Summary lists it | Label and dashes |
| `falendre`, whose return last year was a California one | This year's screens say nothing of it. Home's picture of last year and the Ledger's prior-year tab keep California, because it is true | Shown in both |

**After job 60** the same rule needs no change. **Run** on its prototype: California statement missing or true, California stays. Statement false, or Form 540NR answered no, it goes.

## Structure

- **The decision: one yes or no in the engine worker's summary,** beside `money` in `desktop/src/engine/engine.worker.ts` (type at 77 to 96, made at 207 to 237). It comes from the forms that are in the summary already: every form of jurisdiction `state-ca` has `notFiling`. Give it the sense of `notFiling` (line 52): true only when the engine decided, false while it can't tell. Then a view needs no default for "not computed yet". Every screen but the chat gets this summary already, and reads `readyToFile` from it the same way.
- **No list of states and no profile field.** The window has amounts and labels for one state only. A second state with a return will bring its own, and then this becomes a list. Texas has nothing to show.
- **The views that only leave something out:** `ui/HomeView.tsx:57,72-75`, `ui/overview/MoneyStrip.tsx:27,55-68`, `ui/overview/DeductionsComparison.tsx:26-30`, `ui/inspector/ReturnInspector.tsx:45-57`.
- **Two texts:** `ui/chat/ConversationStart.tsx:9`, a starting question that a tap sends to Cade: without "and CA 540". `ui/overview/LastYearReturn.tsx:114`: "Add last year's return to Documents, as a PDF."
- **What moves into a view model:** the chat screens don't get the summary. `viewModels/chatScreen.ts` (state at 14, `shownState` at 60) takes the yes or no from it, and `ui/ChatWorkspace.tsx:33,40` hands it to `DeductionsStrip` (line 54) and `ConversationStart`.

**From the old branch** `codex-job-35`: its edits to the four views still apply without conflict, and its five kinds of return are the right test cases. **Drop:**
- the React context `ShowCaliforniaInChat` and the change to `ui/app/ReturnScreens.tsx`. That file no longer has the summary, and the view model does the job;
- its test, whose view props are gone;
- "last year's **federal** return" for a Texan. Someone who moved here from California may have a California overpayment on last year's return that counts on this year's Schedule A line 5a. The neutral words lose nothing.

About 40 lines in ten files, and a test.

## Traps

- **An empty California amount doesn't mean "no California".** 12 samples file Form 540NR or 540 2EZ and have no amount. 8 full-year Californians, `alex` among them, have no California side in the engine's deductions comparison. Only the forms decide.
- **Look at all California forms, not the three returns.** Schedule CA, Schedule X or FTB 3840 can file with no return above them. The label then stays beside a form that the Summary lists.
- **To the pixel:** keep a Californian's sentence in the same pieces of text as today. The old branch found that a sentence split in two is drawn a little differently.
- **Column classes** such as `grid-cols-3` must stand in the code as whole words, or Tailwind doesn't make them.
- `MoneyStrip` comes near the lint cap of 100 lines for one function.

## Confirmed and not checked

**Run,** on a prototype of this shape, with a small stand-in for React:
- All 362 samples, eleven screens each. The 118 with a California form or an open one: every screen the same text and classes as before. The other 244: California is gone from all five screens.
- On those 244 no other screen names California as a state of the return: not the forms that open, not the attachments, not the open questions. Left are the library's own line on Home and, for two people, the "CA" of their address on Form 1040. So these eight places are all there are.
- The prototype merges without conflict with every branch under Overlaps.

**Read:** the layer rules in `desktop/AGENTS.md` and `eslint.config.mjs`. The switch keeps them.
**Not checked:** the real window, real React, `typecheck` and `lint`.

## Owns, overlaps, leave out

**Owns:** the ten files under Structure and one new test. No engine or Cade file.

**Overlaps, by file:**

| Branch | Files that both change |
| --- | --- |
| Fork #47 (`codex-job-43`) and #46 (`codex-job-42`) | None. They change the library, Ask, Settings and the status bar |
| `not-ready-while-blank` | `engine.worker.ts`, `HomeView.tsx`, `MoneyStrip.tsx`, `ReturnInspector.tsx`, at other lines |
| `redact-uploads-on-main` | `ChatWorkspace.tsx`, `chatScreen.ts`, at other lines |
| Jobs 60, 61, 63 | None |

**Leave out, and name in the pull request:**
- **The amounts of Form 540NR and Form 540 2EZ.** They stay dashes. The engine has the lines, so it looks cheap, but it isn't small: the list of lines is Cade's too (`cade/src/tools/core/refundOrOwed.ts:55`, `caseState.ts:55`), and Cade's totals would change with it. It is a job of its own, and Form 540NR belongs to issue #1235.
- **The short moment before the engine's first answer.** Leaving California out there would make every Californian's screen jump.

**Leave out as taste. Don't build it:** new labels for a return with one refund, a line that says "Texas has no return", another design for the wider box, hiding California's forms under "Show all" or in Quick Jump. Those two list every form the engine knows, and "Required" is what opens.

**Stays, because it isn't about this return:** Ask, the Reference Library with its form graph, "California law" in the status bar, and Analyze a Return, whose sample files come from candidates for governor of California. **Stays, because it is the person's record:** decision keys in the Ledger and under "Still Needed". The question about a car registered in California, in the Deductions conversation, comes from Cade's list. Job 61 changes it.

## Check

- **Fails first:** one test that draws the real views with `renderToStaticMarkup` over `openTestApp()`, as `tests/unit/ui/startup.test.ts` draws the app. `falendre`: no "California", "CA 540" or "state-ca" on the Summary, the side panel, both chats and Home's card.
- **Must pass before and after:** `alex`, `malenarin`, `adelorna`, `porter` and `falendre` with nothing decided keep California on all five.
- **Once, not committed:** draw all samples on the base and on the branch and compare the text of the 118. Give the count in the pull request.
- **Run** `npm --prefix desktop test`, its `typecheck`, `lint`, `format:check` and `npm --prefix desktop run e2e`. No engine tests: nothing there changes. The guides' pictures show a Californian, so they stay.

**Then in the real window on Windows,** by the rules in `codex-tasks/jobs/try-in-the-app.md`. Its section on Windows is out of date: `main` has built there since #1230, so no local fix is needed. Build the Rust side once for both.
1. In a new sandbox put `falendre`, `alex` and `falendre` with nothing decided, on the base and then on the branch.
2. Look at Home, and for each return at the Summary with its side panel, the start of the chat and the Deductions strip. Keep the window's size the same.
3. Compare `alex` and the undecided return pixel by pixel. Only the timer in the status bar may differ.
4. Put the pictures and a short README in `codex-tasks/results/job-62/` on a branch `codex-job-62-window`. **None goes into the pull request's files.** Link them by commit.

If that computer's desktop is not connected, hand the job in without this step and write it under Not run.
