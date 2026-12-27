# Job 36: what has to move so that federal code names no state (findings only)

**Marker line:** `Queue job: 36`. **Branch:** `codex-job-36`. **Waits for:** nothing.

**Owns:** one new file, `docs/state-split.md`. **No code moves in this job.**

**Read first:** [issue #1227](https://github.com/captaincole/OpenReturn/issues/1227), "Split by state". It is the maintainer's plan, and it is background here, not a list of orders: this job does only what stands below.

## Goal

The maintainer wants the code split by state before anything for Texas is built: a folder for each state (`engine/src/state/tx/` next to `state/ca/`), a skill for each state for Cade, a profile of the state that is read through one registry, and tests that fail when federal code, Cade's main instructions or a screen names a state. Before a rule moves, he asks for a list of the federal files that depend on `state/ca/` and what each reads, and for how far the first pass goes. Write that document, so that he can say yes or no to a first pass in five minutes.

## What success looks like

1. **The real dependencies, file by file.** For each: what it reads from California, why, by which way (an import, a fact, a form's line, a decision, a text), and which sample returns and tests hold the result in place. Say what would break if it moved.
2. **His count, settled.** He speaks of 22 federal files that import from `state/ca/`. See "Known": 22 files name that path, and none of them seems to import it. Say plainly what the 22 are, and which files are the real work. If you find an import that a path search misses, show it.
3. **The other direction,** in a few lines: what California's folder takes from federal code, since a second state will want the same.
4. **Every place that names a state** in federal code, in Cade's main instructions and in the desktop's screens. Group them: a rule, a list of all states that federal law itself needs (Form 8958's community property states, Schedule H's credit reduction states), a text that a person reads, a comment. Only some of them are faults. Say which a test should refuse, and how such a test tells them apart.
5. **What the profile must hold,** taken from the cases found and nothing more. Show California and Texas side by side, with the source of each Texas entry from [docs/texas.md](https://github.com/jackcbogle29-sudo/openreturn/blob/texas-findings/docs/texas.md).
6. **A first pass:** what moves, what stays, in what order, as small pull requests of one idea each. For each one: the files, what must come out unchanged, and which of the maintainer's open pull requests change the same files. Name the smallest first step that is worth having alone.
7. **Questions for the maintainer,** each with a recommendation. One is his already: where new folders go under `cade/src/mastra/`, which is being renamed in separate work. Propose no path there.

Mark each claim as `docs/texas.md` does: read, run or inferred. Give file and line. Keep it short enough to read: the long list goes in a table at the end.

**Enough:** the seven points. Texas only: no plan for Florida, Nevada or Washington. No question about income from two states: that is issue #1235, which the maintainer has taken himself.

## Start

The maintainer's `main` at `4563002f2`. Tests to run: only what shows which samples hold a rule. A trial change in a local copy is fine for that. Don't push it.

## Known

**Confirmed by searching** `4563002f2`:

- 22 files under `engine/src/federal` contain the text `state/ca`: 14 are notes (`QUESTIONS.md` and the like), 8 are code, and in all 8 it stands in a comment. No federal file has an `import` with that path.
- What joins the two sides is `engine/src/state/index.ts`, which `registry.ts` reads, and a type import in `engine/src/filingInfo.ts`.
- Three federal files read California facts by name, through `engine/src/facts`: `8889/resolveInfo.ts`, `8958/resolveInfo.ts` and `schedule-a/stateIncomeTax.ts`.
- 42 federal code files contain "California", "CA" or `must_file_ca`. That count is a plain text search and includes comments and lists of states.

**A guess:** that these three, with the shared facts folder, are most of the real work in the engine. A read by form id or by decision key may have been missed.
