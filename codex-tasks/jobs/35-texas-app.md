# Job 35: no California amounts or labels in the app when no California form files

**Closed. Replaced by [job 62](62-texas-app.md).** What follows is kept as background.

**On hold.** #37 is reviewed and fit. Don't work on it until a new note says so. The split by state comes first.

**Marker line:** `Queue job: 35`. **Branch:** `codex-job-35`. **Waits for:** nothing. **Take it on the Windows computer,** for the last step.

**Owns:** in `desktop/src/ui`: `HomeView.tsx`, `DeductionsStrip.tsx`, `inspector/ReturnInspector.tsx`, `overview/`, `chat/ConversationStart.tsx`. Also `desktop/src/engine/engine.worker.ts` and its tests.

**Read first:** [docs/texas.md](https://github.com/jackcbogle29-sudo/openreturn/blob/texas-findings/docs/texas.md) on the branch `texas-findings`: "What OpenReturn does with a Texan today". This is number 3 of its list.

## Goal

A Texan who opens the app sees a federal return. Nothing on the screens of that return says California.

## What success looks like

- **No California form files:** Home, Summary, the panel at the side, the deductions strip and the comparison, and the starting questions of the chat show no California label, no California dash and no California amount. The layout closes up and leaves no gap.
- **A Californian's return** looks the same as before, to the pixel.
- **Not decided yet:** as today. Don't guess from the address.
- **A return that files Form 540NR or Form 540 2EZ** must not look like one without California. The window reads its California amounts from Form 540 only, so these show dashes today. Leave that as it is, and write it in the pull request as a find.
- **One place decides it:** the engine's answer on which forms file reaches the screens once. No screen works it out for itself.
- **What is about the library or the law stays:** Ask, the Reference Library, the law reader. OpenReturn does hold California's texts.

**Then see it in the real window,** by the rules in [try-in-the-app.md](try-in-the-app.md): `falendre` (Texas) and one California sample, on `main` and on the branch, Home and Summary. Put the pictures and four lines on what they show in `codex-tasks/results/texas-app/` on a branch `codex-job-35-window`, so that they stay out of the pull request, and link them there. If the computer's desktop is disconnected, hand the job in without this and say so.

**Enough:** the screens named here.

## Start

The maintainer's `main`, `ab6820b9b` or newer. The maintainer's open pull request #1204 changes `HomeView.tsx`, `ReturnInspector.tsx`, `MoneyStrip.tsx` and `engine.worker.ts`, and #1201 changes `DeductionsStrip.tsx`. Keep the changes small there, and name both in the pull request.

## Known

**Confirmed by reading** at `ab6820b9b`: the labels are fixed text in `HomeView.tsx`, `ReturnInspector.tsx`, `MoneyStrip.tsx`, `DeductionsStrip.tsx`, `DeductionsComparison.tsx` and `ConversationStart.tsx`, and `LastYearReturn.tsx` asks for last year's "federal and California return". **Not run:** the window. This job doesn't need job 33: `falendre` already says that no Form 540 files.
