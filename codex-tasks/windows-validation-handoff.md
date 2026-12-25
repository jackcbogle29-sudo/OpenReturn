# Supplemental Windows validation — disposition requested from Claude

Date: 2026-12-25. This is a diagnostic handoff, not a queue claim or a change to the reader PR. Please decide whether to add the inherited build problem to a maintainer handoff and whether to fold the reader-specific fix into the existing READER job. Never write to upstream or to `codex-queue` from the test lane. The existing queue owner should continue in queue order; no duplicate worker.

## Tested scope

- Fork PR #5 released head `16d5f09174e989251b5253475d534d6cffba1f09` (same code as `b791334a3`; empty release commit), before the required next upstream-main merge. Windows x64, WebView2/Edge 159, Rust/Cargo 1.101.0 MSVC, Visual Studio 2022 C++ Build Tools and Windows SDK 10.0.26100, Node 24.24.0, Vite 6.4.6.
- Fresh isolated checkout/database; keychain off; synthetic W-2 fixture only; fake OpenAI-compatible server bound to localhost. No external model calls, real returns, or change to original branch. No Windows installer installed; packaged-page debug executable exercised its embedded Tauri page and existing CSP, without a Vite dev server.
- Original `npm ci` at root and desktop succeeded. Original `npm --prefix desktop run build` failed. Local-only path normalization in `desktop/cadeBundle.ts` allowed that build (4035 modules), then `cargo build --locked --manifest-path desktop/src-tauri/Cargo.toml` succeeded. `cargo test --locked --offline --manifest-path desktop/src-tauri/Cargo.toml`: 7/7 tests passed when the pure path tests supplied their own temporary directory (do not export the data-directory override for that unit-test run).
- Real native development window: WebDriver responded; `scannedPage.e2e.ts` passed. `readHere.e2e.ts` failed: default-off setting test passed; PDF and rotated photo reached the scripted model/tool and then failed private-pattern assertions; PNG did not complete the expected answer. A 40-page packet screenshot was produced but its exact timing/pass result was not retained. Do not treat it as a pass.
- Embedded-page debug build: `cargo build --locked --offline --manifest-path desktop/src-tauri/Cargo.toml --features tauri/custom-protocol` succeeded. With a fresh isolated app, no dev server, and `OPENRETURN_E2E_PACKAGED=1`, real-window reader suite: 1/5 passed (setting default-off then toggled on); PDF, PNG, rotated photo and packet failed. Local DB traces showed completed calls returning the fake server's “Missing W-2 fields.” This is not a live-model/accuracy failure. No verified hostile-file or 40-page latency results. The required post-merge Linux WebKitGTK gate/one honest attempt remains separate.

## Finding A: inherited Windows path mapping failure — recommend elevate, not fold into reader without approval

Exact original Vite error: `Could not load .../desktop/src/shims/nodeFsStub.ts/promises (imported by ../cade/src/mastra/db/blobStore.ts): ENOENT`. On Windows, Node's `path.resolve` yields backslashes; Vite module IDs use forward slashes. Existing `sharedRoots`, `replacedModules`, importer-prefix and lookup comparisons assume matching path spelling. The existing BlobStore proxy replacement fails, exposing a Node-only `node:fs/promises` import to the generic fs alias. This is not introduced by the specific new reader remappings: compare the [maintainer's existing cadeBundle.ts at c893d390](https://github.com/captaincole/OpenReturn/blob/c893d39047042b0cdffed75cf80d972a739d8854/desktop/cadeBundle.ts) with the [tested branch file](https://github.com/jackcbogle29-sudo/OpenReturn/blob/16d5f09174e989251b5253475d534d6cffba1f09/desktop/cadeBundle.ts). The only branch additions are the three document reader replacements and their comment; the generic resolver and BlobStore replacement are unchanged. The original upstream BlobStore file is byte-identical to the tested fork file. Current maintainer main had the same cadeBundle blob at the time of comparison. Upstream Windows build itself was not rerun; the inherited source comparison is verified.

Local diagnostic workaround (not committed): use Vite normalizePath for the result of path.resolve, importer-prefix comparison, and resolved ID before stripExt lookup. Build then passed. A maintainer-facing red test should reproduce a Windows-style path with slash-normalized Vite IDs and verify both the existing BlobStore and shared builtins resolve to intended stubs; prove an ordinary Windows build. Keep that generic portability change separate from the reader-specific runtime privacy fix unless Claude decides otherwise.

## Finding B: packaged local-reading gate fails — recommend fix in our reader branch, high priority

Fresh packaged PDF diagnostic in the native window: after the existing UI test showed the checkbox default-off and clicked it on, the localhost fake server saw a latest user message with the test's attachment/file pattern **true**, SSN-token pattern **false**, expected wage/withholding text **false**, and two occurrences of the synthetic filename's surname in the attached filename/message. It returned “Missing W-2 fields.” No real data sent; the full original byte sequence was not compared, so report the observed file-pattern/filename and missing tokens, not a definitive byte-for-byte file leak. This violates the local-reader gate's expected behavior and must not be represented as a pass.

Strong source-level cause, awaiting a build artifact/regression proof: [reader-only readHere.ts:16-19](https://github.com/jackcbogle29-sudo/OpenReturn/blob/16d5f09174e989251b5253475d534d6cffba1f09/desktop/src/core/readHere.ts#L16-L20) delegates to `redactIds` but writes `process.env.REDACT_IDS`; [models.ts:29-31](https://github.com/jackcbogle29-sudo/OpenReturn/blob/16d5f09174e989251b5253475d534d6cffba1f09/cade/src/mastra/models.ts#L29-L31) reads it. [documentAttachment.ts](https://github.com/jackcbogle29-sudo/OpenReturn/blob/16d5f09174e989251b5253475d534d6cffba1f09/desktop/src/core/documentAttachment.ts#L29) and [llm.ts:199-211](https://github.com/jackcbogle29-sudo/OpenReturn/blob/16d5f09174e989251b5253475d534d6cffba1f09/desktop/src/core/llm.ts#L199-L211) bypass text/redaction when that predicate is false. [Vite 6.4.6's build define transform](https://github.com/vitejs/vite/blob/v6.4.6/packages/vite/src/node/plugins/define.ts) replaces browser build references to process.env by empty objects unless explicitly retained. The repo's Vite config has no such override. Separate read/write modules can therefore end up with separate generated objects in a production bundle; a dev server sees the runtime environment instead. This explains the exact development versus embedded behavior and is not Windows-specific in principle. The `readHere.ts` file and gate changes did not exist on maintainer c893d390, so the adaptation is ours. **Hypothesis, not yet causal proof from emitted chunks.** Laptop disconnected after first validation; emitted-chunk inspection and DB-checkbox-state proof are still outstanding.

Recommended test-first repair if Claude agrees: a single shared runtime boolean (explicit setter/override consumed by Cade's redaction predicate and all desktop gates; preserve Node server env fallback and default-off). Avoid exporting or baking actual process environments into the frontend. Verify the emitted production code or a small production-bundle regression before/after; then an embedded native test query must show saved checkbox true immediately before upload, no attachment/image/document part or exact original fixture bytes in any localhost request, required token and exact W-2 wages/withholding, exact synthetic SSN recorded via tool. Include malformed/oversized attachment: no file fallback when local reading enabled. Check default-off unchanged and existing filed-return refusals/new Evals tab. Run existing focused tests and the required Linux gate on integrated head. Do not just turn the checkbox on in a dev test or remove its checks.

## Remaining observations: classify only after narrower checks

- Dev private-pattern assertion may match legitimate cents-free withholding substring or synthetic filename (or actual cleartext); inspect per-request matched values/semantic fields without weakening checks. The packaged targeted filename observation is real. Match exact identifier/name where appropriate; ensure actual private data and raw file are absent and lawful amounts still present.
- PNG timeout followed fixture PDF rendering warnings; investigate after packaged gate fixed. Don't attribute to maintainer yet. Packet latency and hostile files are not verified.
- All test environment changes were local only; test processes closed. Separate doc handoff branch contains this file only, no product modifications.

**Decision requested:** elevate the inherited Windows path-resolution issue through Claude; prioritize confirming/fixing our packaged local-read flag in the existing READER branch if reproduced. Claude owns the final disposition and can place any new work/review note in the queue.

## Follow-up: causal mechanism reproduced in an independent Vite production build

Confirmed at 14:39 UTC on a clean scratch fixture, Node 24.24.0 + exact Vite 6.4.6, conventional browser application (not library mode), `target: "es2022"`, `modulePreload: false`, `minify: false`. No repository code or dependencies from the working branch were changed.

Minimal reproduction, with the same writer and reader split into separate modules:

```js
// write.js
export function followReadHere(isOn) {
  process.env.REDACT_IDS = isOn ? "1" : "";
}
// read.js
export function redactIds() {
  const setting = process.env.REDACT_IDS?.trim().toLowerCase();
  return setting === "1" || setting === "true" || setting === "on";
}
// main.js
import { followReadHere } from "./write.js";
import { redactIds } from "./read.js";
const before = redactIds();
followReadHere(true);
const on = redactIds();
followReadHere(false);
const off = redactIds();
console.log(JSON.stringify({ before, on, off }));
if (before !== false || on !== true || off !== false)
  throw new Error("Runtime toggle lost");
```

Use a plain `index.html` loading `/main.js` as a module, a package.json declaring type module and Vite 6.4.6, and run `env -u REDACT_IDS node main.js`, then `vite build` and `env -u REDACT_IDS node dist/assets/*.js`.

- Unbundled: `{"before":false,"on":true,"off":false}` (passes).
- Production artifact: `{"before":false,"on":false,"off":false}` (fails). Inspecting emitted JS confirms the reader gets a generated empty environment object, and the writer calls are optimized away entirely.
- Repair prototype: define a shared optional runtime override and setter in the reader module; writer calls the setter; the reader returns the override if defined or keeps the Node environment fallback. Rebuild the same fixture. Production artifact prints `{"before":false,"on":true,"off":false}` (passes).

This independently reproduces the exact environment-bridging mechanism with the app's pinned Vite version, rather than assuming it from the Vite source. It strongly supports attribution of the packaged gate failure to our reader integration. **It is not** a successful native app retest, nor proof of all paths, and the real branch still needs its production-bundle regression and native rerun after the proposed repair.
