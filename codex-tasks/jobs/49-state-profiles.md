# Job 49: each state hands its forms to the engine through one profile

**Where it stands:** new. **Branch:** `codex-job-49`. **Base:** `codex-base-49`, the maintainer's current `main` with the branch `codex-job-48` merged in (written against `454d830da`). **Marker line:** `Queue job: 49`. **Waits for:** job 48, until its pull request is no longer a draft. This job shortens the list in that job's test, and the test guards the move.

This is step 2 of the plan in `docs/state-split.md` (pull request #1236, which the maintainer approved as it is).

## Goal

Today the engine's filing module names California. Adding a state means a change in three shared places. After this job one file, `engine/src/state/index.ts`, knows which states there are, and every state gives it the same thing: its forms. Texas is the second state, with no forms. Nobody's return, question or screen changes. This is the ground that the later steps stand on.

## Success

1. `engine/src/filingInfo.ts` names no state. It reads the joined list from `state/index.ts`, types only.
2. `engine/src/registry.ts` reads both lists from `state/index.ts`, as today.
3. The list in `engine/tests/unit/boundary.test.ts` loses `filingInfo.ts` → `state/ca/index.ts` and gains `filingInfo.ts` → `state/index.ts`. Then nothing else under `src/` imports a state's `index.ts`.
4. The same before and after:

| What | Expected | How checked |
|---|---|---|
| `FORMS` | 259 entries: 197 federal, then California's 62 in today's order, then nothing | Run |
| Catalogs, and the hash of the joined catalog | The same 62 state catalogs in the same order | Run |
| `RESOLVERS` | The same names in the same order | Run |
| All 362 sample returns: every field result, filing info, attachments, deductions comparison, pending questions, ready or not | The same hash for each | Run: 381,373 field results |
| `FilingInfo` | The same type, no `any` | Run: an equality check between the old and the new type compiles |
| Typecheck work | About the same | Run: 606,113 types become 606,174, 896,498 instantiations become 896,618 |
| `docs/form-graph.md`, `desktop/src/data/form-graph.json` | The same, made before and after | Run |
| `npm run decisions -- --check` | Up to date | Run |

"Run" means on a prototype of the shape below, in the engine alone.

5. One small test pins the order: `FORMS` is `FEDERAL_FORMS` and then `CA_SPECS`, entry for entry, and nothing more. That also says that Texas has none.

## Structure

- **A profile is one object for each state** with its form specs and its catalogs, exported from `state/ca/index.ts` and `state/tx/index.ts`. `state/index.ts` holds the states in a fixed tuple, builds the two lists from it, and gives out the type of one state's spec. `filingInfo.ts` puts that type in its join.
- **Leave the lists in `state/ca/index.ts` as they are** (`CA_CATALOGS`, `CA_SPECS`) and point the profile at them. Forms are still being added there, and a test reads `CA_SPECS`. `CA_FORMS` has one reader, `state/index.ts`, so it can go.
- **Nothing else in a profile.** No name, no code, no tax status, no community property. Nothing reads them yet.
- **The words that describe the old way:** the comment on top of `state/index.ts`, and `engine/README.md` (the tree near line 97 and "Adding a state" near line 178). A new state is then its folder, one import and one entry.

**Texas belongs in now.** The maintainer refused stub profiles for "7" states we don't support. That is the nine community property states less California and Texas. A stub says "not done yet". This one is complete: Texas taxes no personal income, so a Texan has no state income tax form, and the list is empty for good. The plan he approved names the folder and "zero Texas forms". It also earns its few lines: an empty list goes through the joined type and both lists before anything depends on it, and job 48's rule between two states has two states. Keep it to the two empty lists and one comment that says why they are empty. The source is the Texas Constitution, article VIII, section 24-a: the legislature "may not impose a tax on the net incomes of individuals", as quoted in `docs/texas.md` (pull request #1234).

## Traps

- **An annotation that widens the type.** `FilingInfo` is the join of every resolver's own return type. Each of these breaks it (run):

| Written as | Result |
|---|---|
| Texas specs typed `FormSpec[]` | "`FilingInfo` circularly references itself", 7 errors |
| The tuple annotated as a list of a general profile type | The same 7 errors |
| California left out of the tuple | Only 3 errors, all in `deductions/evaluate.ts`. Few, so the order test is needed too |
| An empty list, with or without `as const` | Right: it adds nothing to the join |

  So let the compiler infer the tuple, and widen to `FormSpec[]` only for the list that runs.
- **`state/index.ts` loads every state form,** and those load federal code and the facts. If a file they load imports it at run time, that is a circle, and `importCycles.test.ts` fails (run, with `facts/index.ts`). `filingInfo.ts` must keep `import type`. Put one line about it in the comment.
- **The committed form graph is out of date on `main` already.** Making it again changes it with or without this job: it says 389 scenarios and now counts 390. Compare two fresh runs, and commit neither. The reports have a pull request of their own.
- **`docs/coverage.md` may move by a few lines of code** in the "code that no form owns" count, because `state/index.ts` and `state/tx/index.ts` are such code. No form and no field count moves. Don't make it again here.
- **Typecheck seconds are noise.** The unchanged code took between 34 and 52 seconds of checking. Compare the counts from `tsc --extendedDiagnostics`.
- **An empty Texas profile is no support for Texas.** No screen, no instruction and no document may say so because of it.

## What the next steps need, so this shape stays

| Step | Needs from this shape |
|---|---|
| 3. Move the four federal readers of California answers (Forms 8889 and 8958, Schedule A, the cannabis rule on Schedule C) | Nothing. They read saved keys from `engine/src/facts`, not from a state's folder. If one needs something that differs by state, `resolveFilingInfo` can hand it to the resolvers: it already loads the registry and is the only caller of `makeResolverInputs`. A federal file can never import it from `state/index.ts`, because of the circle |
| 4. Community property | Nothing. The maintainer chose one sourced table of nine states in federal code |
| 5. Cade asks by state | One more field in each profile, read through `engine/src/index.ts`, which may load the forms |

One object for each state takes a new field with no other change. Two bare lists for each state would not. That is the reason for the object, and the whole of it. Build none of this now.

## Confirmed

- **Run:** the table under Success, and `importCycles`, `boundary`, `filingInfoSlots`, `fieldIdLiterals`, `schedule-rdp/otherForms`, `mustFile` and the tests of the three reports on the prototype.
- **Run:** the engine reads states in three places: `registry.ts:11`, `filingInfo.ts:16` and `deductions/evaluate.ts:19-23`. The third takes two California functions directly and stays as it is.
- **Read:** nothing walks the folders under `engine/src/state` and expects forms there. The reports start from `FORMS`. The commit hook names `state/ca/` itself and needs no Texas line, since Texas has no form test.

**Not checked:** TypeScript 5.9.3, the repository's version (6.0.3 was used). The types of the tests, Cade, the builder and the desktop app. Lint. The PDFs.

## Owns, overlaps, leaves out

- **Owns:** `engine/src/state/index.ts`, `engine/src/state/tx/index.ts`, the last lines of `engine/src/state/ca/index.ts`, the import and the type in `engine/src/filingInfo.ts` (lines 16 and 20), the order test, the state parts of `engine/README.md`, and one pair in job 48's list. `engine/src/registry.ts` needs no change.
- **Overlaps:** none with jobs 42 to 47. Pull request #1204 changes other parts of `engine/README.md`. Pull requests #1200 and #1219 change none of these files.
- **Leave out:** moving a rule, a key or a question. `deductions/evaluate.ts`. Screens and Cade. Any other state.

## Check

- **What fails first:** change the pair in job 48's list. The test fails until the code follows.
- **The cheap proof is two parts.** First print the form ids, the catalog ids and the resolver names before and after: with these the same, and the same objects behind them, nothing later in the engine can tell the difference. Then evaluate every sample return on both trees with a throwaway script and compare a hash for each return. It takes about four minutes a tree. Don't commit the script, and give the counts in the pull request.
- For the type: a throwaway equality check between `FilingInfo` and the old join of `FEDERAL_SPECS` and `CA_SPECS`. Show that it fails when California is taken out.
- Then `npm test`, the engine's unit tests, `typecheck` (all packages and the desktop app), `lint`, `format:check` and `decisions -- --check`. `test:inputs` and `test:pdf` can stay with GitHub, if the pull request says so.
