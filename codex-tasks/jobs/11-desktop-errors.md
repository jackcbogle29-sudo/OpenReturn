# Job 11: error messages in the desktop app

**Marker line:** `Queue job: 11`. **Branch:** `codex-job-11`. **Waits for:** nothing.

**Owns:** `desktop/src/ui/AskAnswer.tsx`, `AskView.tsx`, `AnalyzeView.tsx`, `desktop/src/ui/format.ts`, `desktop/src-tauri/src/llm_proxy.rs`.

## Goal

When the model's server fails, the person reads what happened and what to do, and the app doesn't crash.

1. **A crash.** `llm_proxy.rs`, in `llm_stream_request`, cuts the server's error text at byte 400: `&err_body[..err_body.len().min(400)]`. When a letter of more than one byte sits across that place, Rust panics.
2. **Raw error text.** A failed question in Ask prints the stored error as it is (`AskAnswer.tsx`). A return that Analyze could not read shows the stored error too.

## Success

- A test in Rust fails on the old cut with a two-byte and a four-byte letter at the limit, and passes after. The text is still short. Look for other cuts by bytes in `src-tauri`.
- Ask and Analyze say the same plain words as the chat for a wrong key, no credit, a busy or unreachable server, and a file that is too big. Nothing in them shows JSON, a key, or part of a person's document.
- An error saved before this change reads well too.
- The detail that helps with a bug stays where the app keeps its log.

## Start and limits

The plain words exist: `modelErrorText` on `fix-chat-error-message` (`07672093`, waiting with the maintainer). Start from it with his current `main` merged in; that is `codex-base-11`. Use its helper and don't write a second one. Leave the chat and the Documents page alone, for #5 changes them.

## Known

**Confirmed by reading:** point 1, and Ask in point 2. **Said, not run:** Analyze. The app's window tests need `xvfb-run` on Linux.
