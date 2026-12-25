# Job 11: error messages in the desktop app

**Marker line:** `Queue job: 11`. **Branch:** `codex-job-11`. **Waits for:** nothing.

**Owns:** `AskAnswer.tsx`, `AskView.tsx`, `AnalyzeView.tsx` and `format.ts` in `desktop/src/ui`; `desktop/src-tauri/src/llm_proxy.rs`.

## Goal

When the model's server fails, the person reads what happened and what to do, and the app doesn't crash. Two faults are left. A long error in Chinese, Greek or with an emoji can end the Rust side in a panic. And an error that was saved earlier still shows as the server's raw text, JSON included.

## Success

| # | Case | Right result |
| --- | --- | --- |
| 1 | An error body where a letter of 2, 3 or 4 bytes lies across byte 400 | No panic. The text is cut before that letter, and stays short |
| 2 | An error body of 0, 399, 400 and 401 plain bytes; one that is not valid text | As today |
| 3 | A failed question in Ask, saved before this change | Plain words when it is opened again |
| 4 | A return that Analyze could not read, saved before this change | The same |
| 5 | A wrong key, no credit, a busy server, an unreachable one, a file that is too big: live and saved, in Ask, Analyze and the chat | The same words for the same fault |
| 6 | An error of the app itself, such as a file that it can't open | As it is |

Nothing on the screen shows JSON, a key, or words of a person's document. The raw text stays in the app's log, for a bug report.

**Enough:** 1 to 6. New wording for faults that the helper does not know is not part of it.

## How it fits together

`llm_stream_request` in Rust sends "Provider returned HTTP <status>: <body>". `modelErrorText` in `format.ts`, on the start branch, turns that into words. The chat, the Documents page and the live errors in Ask and Analyze use it there already. Two places print a stored error as it is: `turn.error` in `AskAnswer.tsx` and `state.problem` in `AnalyzeView.tsx`.

## Direction, not a plan

Turn the text into words where it is **shown**, not where it is saved. Then errors from before this change read well too, and the raw text stays for a bug. In Rust, cut on a letter's edge in one small function with its own test. Rejected: a second helper, or rewriting what is stored.

## Start and limits

Start from `fix-chat-error-message` (`07672093`, waiting with the maintainer) with his current `main` merged in. That merge is `codex-base-11`. Leave the chat (`ChatWorkspace.tsx`) and the Documents page alone.

## Traps

- The helper reads words of the server's JSON with patterns, and it knows that the body may be cut. Keep the cut near 400, or check those patterns again.
- A server's own sentence can quote the conversation. The helper prints it after "It said:". Check that it can't carry a value from a document in cases 3 and 4.

## Known

**Confirmed by reading, at `d8d60ed3`:** `&err_body[..err_body.len().min(400)]` in `llm_proxy.rs`, line 143. A Rust text slice that does not end on a letter's edge panics. It is the only such cut in `src-tauri/src`. The two places that print a stored error are unchanged on the start branch.

**Not run:** any of it. The app's window tests need `xvfb-run` on Linux.
