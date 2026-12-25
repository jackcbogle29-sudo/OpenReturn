# Pull request #17, error messages in the desktop app: round 1

Reviewed at `c241b2a01`, branch `codex-job-11`. Push the fix to that branch.

**Close with:** `Review answered: pr-17 round 1`

The cut in Rust is right, and every refusal reads the same live and saved. One case still shows JSON. Confirmed by running Ask and Analyze with a scripted model, on Ollama and on Anthropic.

1. **An answer that doesn't fit is shown as code.** The server says 200, and the model's answer has the wrong shape or isn't JSON. Small local models do this most. `askStructured.ts` then throws the parser's own message, and both screens print it:
   - Ask, wrong shape: `The answer failed: [ { "expected": "array", "code": "invalid_type", "path": [ "queries" ], …`
   - Analyze, wrong shape: the same list, with `"path": [ "pages" ]`.
   - Both, not JSON: `Unexpected token 'M', "Maria Lope"... is not valid JSON`. That quotes the first letters of the model's words, which can come from the document.

   **Success:** these read as one plain sentence that says the model's answer could not be read, and to try again or pick another model. It holds live and for errors saved before this change, in Ask and Analyze. The raw text stays stored. An error of the app itself stays as it is.
