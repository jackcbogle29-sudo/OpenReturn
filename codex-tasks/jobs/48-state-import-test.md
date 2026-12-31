# Job 48: a test stops new imports of one state's code by federal code or another state

**Where it stands:** new. **Branch:** `codex-job-48`. **Base:** `codex-base-48`, the maintainer's current `main` (written against `454d830da`). **Marker line:** `Queue job: 48`. **Waits for:** nothing. Job 49 waits for this one.

This is step 1 of the plan in `docs/state-split.md` (pull request #1236, which the maintainer approved as it is).

## Goal

California is the only state today. Texas is next. Federal rules must not come to depend on one state's code, and one state must not depend on another. At the moment only a comment asks for that. After this job a test fails on the line that breaks the rule, before the state folders start to move. No return changes.

## Success

1. The test passes on today's `main` and fails for each planted import below.
2. A failure names the file, what it imports, and what to do instead. One wrong line gives one message, not hundreds.
3. The test file still runs in seconds.
4. No code under `src/` changes. One comment does (see Structure).

| Planted import (paths from `engine/src/`) | Expected | How checked |
|---|---|---|
| `federal/1040/deductions.ts` imports `state/ca/540/taxableIncome.js`: a value, `import type`, `import { type X }`, for its side effect only | Fails | Run on a prototype |
| The same with `export { x } from`, `export * from`, `export * as ca from`, `export type { X } from` | Fails | Run |
| The same with `import("…")`, also with a template string or `with: { … }`, and as a type: `import("…").X` | Fails | Run |
| The same through the folder (`../../state/ca`), and a state's `catalog.json` | Fails | Run |
| Federal code imports `state/index.js`, or only a type from `registry.js` or `index.js`, which lead there | Fails, names the chain | Run |
| `state/tx/index.ts` imports from `state/ca/`, and the reverse | Fails | Run |
| `facts/index.ts` passes on `state/index.js` with `export *` | Fails once, at `facts/index.ts` | Run |
| A shared file that no federal file reads imports from `state/ca/` | Fails | Run |
| A shared file on the list of exceptions imports a third California file | Fails | Run |
| An exception on the list is no longer in the code | Fails, says to take it off the list | Run |
| California imports `federal/…` or `money.js` | Passes | Run |
| Federal code has `import type { FilingInfo } from "../../filingInfo.js"` | Passes | Run |
| A comment or a string holds the text of an import from `state/ca` | Passes | Run |
| `federal/schedule-a/stateIncomeTax.js` | Passes, it is no state folder | Run |

## Structure

**Home: `engine/tests/unit/boundary.test.ts`.** It already reads every import in `engine/src`. A lint rule is the wrong place. It sees the text of one import and not the file it leads to, so it can't follow a chain, tell `../ca/540` in Texas from `../ca/540` in California, or keep a list that must stay true.

**Two rules, one short list.**

- **Rule 1: who may import from a state's folder.** The state's own files, and `state/index.ts`, which takes only each state's `index.ts`. Every other file is refused, shared files too, except the exact pairs on the list. `state/index.ts` itself may be imported only by a pair on the list.
- **Rule 2: no way round.** No federal file and no state file reaches a file on the list through any chain of imports, types included. `filingInfo.ts` is the one place where the chain is cut. Its type joins the answers of every form, and that is its job: 222 federal files and 114 California files read it.

| Pair on the list today | Kind | Goes when |
|---|---|---|
| `registry.ts` → `state/index.ts` | runs | Stays: this is where the forms join |
| `filingInfo.ts` → `state/ca/index.ts` | type only | Job 49 |
| `deductions/evaluate.ts` → `state/ca/schedule-ca/standardDeduction.ts` | runs | The deductions comparison is split by state (step 6) |
| `deductions/evaluate.ts` → `state/ca/schedule-ca-540nr/fromScheduleCa.ts` | runs | The same |

**Shared files are covered now.** The plan said "federal code or another state". Three days after it was measured, `main` gained the last two pairs above (#1201). A rule about federal code alone would have let them in without a word. No federal file reaches `deductions/evaluate.ts`, so they are not wrong today. They are named, so the next one is a choice.

**Not covered now: Cade and the desktop app.** Neither imports a state file. Cade can't: the engine's `package.json` exports four entries and nothing under `src/state`. The desktop app imports one engine file by its path, `facts/rows`, in eight places, and only types. What names California there is text and keys, not imports. That is steps 5 and 6. Tests and scripts may import what they test.

**One function over file texts.** Let the check take a map of path to text and return the messages. The real tree and the planted cases then run the same code, and a planted case is a map of three or four small files.

**The comment in `engine/src/state/index.ts`** says that review enforces the second rule. Say that the boundary test enforces both. It is the only line outside the test.

## Traps

- **How imports are read.** Compare the three ways on the planted cases before you pick one:

| Way | Catches | Time for 3,126 files |
|---|---|---|
| The patterns in the test today | Misses `import()` with a template string or with `with: { … }`. Reads imports inside comments and strings | 0.1 s |
| `ts.preProcessFile` | Reads no comment or string. **Misses `export * as x from`** | 0.4 s |
| A full parse, as in `importCycles.test.ts` | All, if you also visit `import()` and import types inside statements | 1.7 s |

  On today's tree the first two find the same imports in every file. TypeScript is already a dev dependency and `importCycles.test.ts` uses it.
- **`importCycles.test.ts` does not do this job.** It skips type-only imports and dynamic ones. It does help: a federal file that imports a value from `filingInfo.ts` makes a circle and fails there (run), so cutting the chain at that file is safe.
- **Hundreds of messages.** With `resolverInputs.ts` importing `registry.ts`, 808 files reach the list. Print the shortest chain once, and the count.
- **One test for the whole tree,** not one more for each of the 3,126 files.
- **Work with paths, not with what exists.** `catalog.json` is no module in the map, and a planted Texas file is not on disk.
- **A list with a pattern in it** (`deductions/**`) lets the next import in. Keep exact pairs, and fail when one is stale.
- **What this test can't see.** Federal code can still name a California answer through the joined type (`info.form540Answers`), a saved key (`ca_payments…`) or a field id in a string. That is the later test for state names. Say so in the test's comment, so that nobody reads a green run as "federal code knows no state".

## Confirmed

- **Run:** a prototype of both rules on `454d830da` finds no violation outside the list, in about a second. All planted cases above behave as the table says.
- **Run:** 2,087 federal files have 10,064 imports, none into `state/`. 384 imports go from California to federal files. These match the plan, which counted 383.
- **Run:** the rules pass on the branches of pull requests #1219 to #1223, #1200, #1204 and #1207, once their older `deductions/evaluate.ts` is counted as `main` has it.
- **Run:** today `boundary.test.ts` has 3,127 tests and takes about 1 second, `importCycles.test.ts` about 3.
- **Read:** `engine/src/filingInfo.ts:16`, `engine/src/registry.ts:11`, `engine/src/state/index.ts:10`, `engine/src/deductions/evaluate.ts:19-23`.

**Not checked:** TypeScript 5.9.3, the repository's version. The table of three ways comes from 6.0.3, so run the `export * as` case yourself.

## Owns, overlaps, leaves out

- **Owns:** `engine/tests/unit/boundary.test.ts`, and the comment at the top of `engine/src/state/index.ts`.
- **Overlaps:** none with jobs 42 to 47. Job 49 rewrites `state/index.ts` and takes one pair off the list.
- **Leave out:** moving any rule, key or import. The test for state names. A lint rule. Cade, the desktop app, `importCycles.test.ts`.

## Check

- The planted cases are the proof that the test can fail. Write them first.
- Then once on the real tree: put an `import type` from `state/ca` into a real federal file and a Texas file that imports California, run the test, copy both messages into the pull request, and take the lines out again.
- Run `boundary.test.ts` and `importCycles.test.ts`, then `typecheck`, `lint` and `format:check`. Say how long the test file took before and after.
- No sample return can change, because no code under `src/` does. `npm test` once is enough.
