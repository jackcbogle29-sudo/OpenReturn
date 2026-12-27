# Pull request #37, no California labels in the app: round 1

Reviewed at `3a3e48ff8`, branch `codex-job-35`. It is fit as it stands. One line in a test is left. Push it to that branch.

**Close with:** `Review answered: pr-37 round 1`

1. **So that the order of #37 and #38 doesn't matter.** In `desktop/tests/californiaVisibility.test.ts`, the case "undecided despite a Texas address" takes out only `decisions.scope.must_file_ca_540`. Joined with #38, that return is decided, and the test fails. Take out `decisions.scope.ca_residency` there too.
   **Success:** the test passes on this branch, and also with `codex-job-33` merged in, in a local copy that you don't push.

Change nothing else. The app's window doesn't have to run again.
