# Pull request #46, "Read and cite Texas family and constitutional law by section": round 1

Reviewed at `0038c8b1a`, branch `codex-job-42`. Push the fix to that branch.

**Close with:** `Review answered: pr-46 round 1`

The law comes out right. Every number of the 90 Family Code sections, read again on the live pages, lands under its own subsection, `(a-1)` and `(b-1)` too. Section counts, history notes, history dates and the 2025 changes match the description. 57 ways to write a citation: none opens another law or another section. With federal and California on, 278 decision keys, the prompts, the publisher filter and the sources are the same as on main. Changed pages stop the sync before it touches `tx.db`. What is left is small.

1. **The app's contents list shows an internal name.** `readLawToc("texas", "ch3-subchapter-b")` gives `number: "fam-3.102"`, and the reader prints "§ " and that number. So every Texas section in the list reads "§ fam-3.102 MANAGING COMMUNITY PROPERTY", and the constitution "§ const-16.15". `lawSection.ts` promises the number "as printed". It opens the right section. The desktop commit `67ead0b4a` is dropped when this goes on top of job 43, so a fix there would be lost, and job 43's reader prints the same.
   **Success:** with job 43's reader, unchanged, the list reads "§ 3.102" and "§ 15". The full citation still opens the section, and a printed citation still parses back to itself. One test in Canon holds it.

2. **A number the parser does not know is swallowed in silence.** `(1) one;` then `(1-a) inserted one;` then `(2) two.` under (a): `(1-a)` becomes part of block `a-1`, is cited as `(a)(1)`, and `unplaced` stays 0. Texas numbers inserted subdivisions this way. The four pinned pages have none, so nothing is wrong today. But the count is what the maintainer will look at when he moves to a new edition.
   **Success:** `(1-a)` either has its own place and citation, or it counts as unplaced.

3. **The way out when the site has changed is incomplete.** `law sync` says "Restore the pinned file", but not from where. After the release, somebody with no `tx.db` can get the pinned text with `law fetch --jurisdiction TX`: California's message says so, this one does not. And the description says that no public archive was found. The Legislature's own site has "Search Statutes By Date" (statutes.capitol.texas.gov/statutesbydate): Family Code sections as of any day from 2004. The Constitution is not in its list. It is no byte copy, but it shows the old words, and the law as of December 31, 2025.
   **Success:** the message names `law fetch --jurisdiction TX`. The description names that page and says what it does not cover.

**Joining with job 43.** On main 4079b3d58 with job 43 in, and without `67ead0b4a`, only `AGENTS.md` conflicts. Main split that guide: keep main's `AGENTS.md`, and put the Texas facts in `canon/AGENTS.md`. The desktop then compiles and shows Texas with no edit. Bring main into this branch in this round. Leave the join with job 43 until 43 is merged.

**The Texas lines for `canon/AGENTS.md`,** in place of this pull request's change to the root `AGENTS.md`. Check them against your code, since point 1 may change a name:
- "The law library", first line: `federal.db`, `ca.db`, `tx.db`.
- At the end of the bullet on documents: "; Texas Constitution art. XVI, § 15 and Family Code chapters 2–4 (`tx-law-2025`, `parseTexas.ts`, four pinned pages) under `sources/2025/law/state/tx/statutes/`."
- A new bullet after California's: "**Texas specifics:** Law only, no instructions in `corpus.db`, so leaving `TX` off changes no instruction search or prompt (`hasInstructions` in `jurisdiction.ts`). Named by `"TX 3.102(a)"`, `"Tex. Const. art. XVI, § 15"`, `source: "texas"` or `jurisdictions: ["TX"]`; a bare `3.102` is a regulation. The title's date is the UTC download date; the heading gives each section's latest history note."
- "Jurisdiction filtering": statutes are "(IRC / CA RTC / Texas law)".

**The base:** the branch still stands on `main` at `454d830da`. Merge the maintainer's current `main`, and move `codex-base-42` forward to that same `main`, so that the pull request shows only its own changes. His new `CONTRIBUTING.md` and the two review skills come with it.

**Before the marker line goes in:** the self-review and the description in the maintainer's new form, as "The pull request" in [QUEUE.md](../QUEUE.md) says.
